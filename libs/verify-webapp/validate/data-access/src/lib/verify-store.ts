import {
  patchState,
  signalStore,
  withComputed,
  withMethods,
  withState,
} from '@ngrx/signals';
import { computed, inject, LOCALE_ID } from '@angular/core';
import {
  Action,
  ActionAssertion,
  Manifest,
  ManifestStore,
  MetadataAssertion,
  MetadataNamespace,
  ThumbnailAssertion,
  ThumbnailType,
  ValidationError,
  ValidationResult,
} from '@dawn-technology/c2pa-ts/manifest';
import { ValidationFactory } from '@dawn-technology/c2pa-ts/factory';
import {
  CawgTrustConfiguration,
  CawgValidationOptions,
} from '@dawn-technology/c2pa-ts/cawg';
import { Asset } from '@dawn-technology/c2pa-ts/asset';
import { formatDate } from '@angular/common';
import {
  AiInvolvement,
  getAiDeclarationOfAction,
  getFileAiDeclarationSource,
  getFileAiInvolvement,
  getStepAiDeclaration,
  getStepAiInvolvement,
} from './ai-involvement';
import {
  ActiveManifestIdentityCard,
  getManifestValidationState,
  isImageMimeType,
  ManifestValidationState,
  issuerForIdentity,
  linkedIdentityClaimsForAssertion,
  readableReferencedAssertion,
  shortIssuer,
  statusForIdentity,
  toDisplayValue,
  toHexSnippet,
} from '@c2pa-mcnl/shared/utils/helpers';
import {
  formatFileDateForLocale,
  getOrderedIngredients,
  resolveIngredientPreviewDataUrl,
} from '@c2pa-mcnl/verify-webapp/shared/utils/helpers';
import {
  identitySortOrder,
  readableIdentityRoleMap,
  readableVerificationMethodMap,
} from '@c2pa-mcnl/shared/utils/constants';
import { environment } from '@c2pa-mcnl/verify-webapp/shared/environments';

export type VerifiedManifestStore = ManifestStore & {
  manifests: VerifiedManifest[];
};

export type VerifiedManifest = Manifest & {
  validationResult?: ValidationResult;
};

/**
 * Validation state of a manifest. c2pa-ts' `ValidationFactory` sets
 * `validationResult` on every manifest it validates (the same result as in
 * `manifestValidationResults`); all per-version states are read from here.
 */
const validationStateOf = (manifest: Manifest): ManifestValidationState =>
  getManifestValidationState((manifest as VerifiedManifest).validationResult);

type VerifyStoreState = {
  isLoading: boolean;

  file: File | null;
  fileDataUrl: string | null;

  asset: Asset | null;
  manifestStore: VerifiedManifestStore | null;
  manifestStoreReadValidationError?: ValidationError;
  manifestThumbnailUrls: Map<string, string> | null; // label → blob URL
  manifestValidationResults: Map<string, ValidationResult> | null;
  activeManifest: VerifiedManifest | null;

  error?: unknown;
};

/** One recorded action of a manifest, with the details shown in the UI. */
export type ManifestActionItem = {
  action: string;
  digitalSourceType?: string;
  /** `parameters.description` (or the legacy top-level `description`). */
  description?: string;
  softwareAgent?: string;
  /** Set when the action is a signer's AI declaration. */
  aiDeclaration: Exclude<AiInvolvement, 'involved'> | null;
};

/**
 * Prefix of the fixed English description the signing webapp adds to an AI
 * declaration (see `createAiDeclarationAction`). The UI already states the
 * declaration in Dutch, so this text is hidden; a custom description from
 * another signer is still shown.
 */
const STANDARD_AI_DECLARATION_DESCRIPTION = 'Declared by the signer:';

export const toManifestActionItem = (action: Action): ManifestActionItem => {
  // The first description that is text: a non-string `parameters.description`
  // must not hide a valid legacy top-level `description`.
  const rawDescription = [
    action.parameters?.description,
    action.description,
  ].find((candidate) => typeof candidate === 'string');
  const aiDeclaration = getAiDeclarationOfAction(action);
  const description =
    typeof rawDescription === 'string' &&
    !(
      aiDeclaration &&
      rawDescription.startsWith(STANDARD_AI_DECLARATION_DESCRIPTION)
    )
      ? rawDescription
      : undefined;
  const agent = action.softwareAgent;
  return {
    action: action.action,
    digitalSourceType: action.digitalSourceType,
    description,
    softwareAgent: agent
      ? [agent.name, agent.version].filter(Boolean).join(' ')
      : undefined,
    aiDeclaration,
  };
};

/** A signer's AI declaration, with who made it and how far it can be trusted. */
export type AiDeclarationInfo = {
  /** `involved`: declared in a version that is not linked to this file. */
  involvement: AiInvolvement;
  /** Organisation (or common name) from the signing certificate. */
  signer: string;
  validationState: ManifestValidationState;
};

const AI_DECLARATION_VALIDATION_NOTES: Record<ManifestValidationState, string> =
  {
    valid: '',
    untrusted: ' (handtekening niet vertrouwd)',
    invalid: ' (handtekening ongeldig)',
  };

/** Suffix for the signer's name, warning when the declaration is not trusted. */
export const aiDeclarationValidationNote = (
  state: ManifestValidationState,
): string => AI_DECLARATION_VALIDATION_NOTES[state];

const signerOfManifest = (manifest: Manifest): string => {
  const subject = manifest.signature?.signatureData.certificate?.subjectName;
  return (
    subject?.getField('O').join(', ') ||
    subject?.getField('CN').join(', ') ||
    'een onbekende ondertekenaar'
  );
};

export type ManifestsValidationSummary = {
  /** Worst state across all versions: invalid > untrusted > valid. */
  state: ManifestValidationState;
  total: number;
  valid: number;
  untrusted: number;
  invalid: number;
};

type VerifyIngredientCard = {
  id: string;
  fileName: string;
  mimeType: string | null;
  fileUrl: string | null;
  subText: string;
};

const initialState: VerifyStoreState = {
  isLoading: false,
  file: null,
  fileDataUrl: null,
  asset: null,
  manifestStore: null,
  manifestThumbnailUrls: null,
  manifestValidationResults: null,
  activeManifest: null,
};

export const VerifyStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withComputed(
    (
      { file, manifestStore, activeManifest, manifestValidationResults },
      localeId = inject(LOCALE_ID),
    ) => ({
      hasFile: computed(() => !!file()),
      hasManifests: computed(() => manifestStore()?.manifests.length),
      activeManifestDisplayTitle: computed(() => {
        const manifest = activeManifest();
        const manifests = manifestStore()?.manifests ?? [];
        const latestManifest = manifests[manifests.length - 1] ?? null;
        const isLatestManifest =
          !!manifest && !!latestManifest && manifest === latestManifest;

        if (isLatestManifest) {
          return file()?.name || '—';
        }

        const ingredients = getOrderedIngredients(manifest);

        const preferredTitle = ingredients.find((ingredient) =>
          ingredient.title?.trim(),
        )?.title;

        return preferredTitle?.trim() || file()?.name || '—';
      }),
      fileDate: computed(() => {
        return formatFileDateForLocale(file(), localeId);
      }),
      activeManifestIngredientCards: computed<VerifyIngredientCard[]>(() => {
        const manifest = activeManifest();
        if (!manifest) {
          return [];
        }

        const ingredients = getOrderedIngredients(manifest);
        const uploadedFile = file();
        const fileDateText = formatFileDateForLocale(
          uploadedFile,
          localeId,
          '',
        );

        return ingredients.map((ingredient, index) => {
          const fileName =
            ingredient.title?.trim() ||
            ingredient.instanceID?.trim() ||
            ingredient.label ||
            uploadedFile?.name ||
            '—';

          return {
            id: `${
              ingredient.instanceID?.trim() ||
              ingredient.fullLabel ||
              ingredient.relationship ||
              'ingredient'
            }-${index}`,
            fileName,
            mimeType: ingredient.format ?? null,
            fileUrl: resolveIngredientPreviewDataUrl(manifest, ingredient),
            subText: fileDateText,
          };
        });
      }),
      manifestsValidationSummary: computed<ManifestsValidationSummary | null>(
        () => {
          const manifests = manifestStore()?.manifests ?? [];
          if (!manifests.length) {
            return null;
          }

          const counts: Record<ManifestValidationState, number> = {
            valid: 0,
            untrusted: 0,
            invalid: 0,
          };
          for (const manifest of manifests) {
            counts[validationStateOf(manifest)]++;
          }

          const state: ManifestValidationState = counts.invalid
            ? 'invalid'
            : counts.untrusted
              ? 'untrusted'
              : 'valid';

          return { state, total: manifests.length, ...counts };
        },
      ),
      manifestsReversed: computed(() =>
        [...(manifestStore()?.manifests ?? [])].reverse(),
      ),
      /**
       * AI use per version (by label) for the version history, computed once
       * per file instead of on every change detection.
       */
      manifestAiInvolvementByLabel: computed(
        () =>
          new Map(
            (manifestStore()?.manifests ?? []).map((manifest) => [
              manifest.label ?? '',
              getStepAiInvolvement(manifest),
            ]),
          ),
      ),
      activeManifestValidationResult: computed(() => {
        const label = activeManifest()?.label;
        if (!label) {
          return null;
        }

        return manifestValidationResults()?.get(label) ?? null;
      }),

      /** All actions of the selected version, flattened, with their details. */
      activeManifestActionItems: computed<ManifestActionItem[]>(() =>
        (activeManifest()?.assertions?.getActionAssertions() ?? [])
          .flatMap((assertion) => assertion.actions ?? [])
          .filter((action) => !!action?.action)
          .map(toManifestActionItem),
      ),
      activeManifestSubjectOrganization: computed(() => {
        return (
          activeManifest()
            ?.signature?.signatureData.certificate?.subjectName.getField('O')
            .join(',') ?? '—'
        );
      }),
      activeManifestIdentityCards: computed<ActiveManifestIdentityCard[]>(
        () => {
          const identities =
            activeManifest()?.assertions?.getIdentityAssertions() ?? [];

          const activeManifestLabel = activeManifest()?.label;
          const validationResult = activeManifestLabel
            ? (manifestValidationResults()?.get(activeManifestLabel) ?? null)
            : null;

          const cards = identities.map((assertion, index) => {
            const issuer = issuerForIdentity(assertion);

            return {
              id: `${assertion.fullLabel ?? assertion.label ?? 'identity'}-${index}`,
              assertionLabel:
                assertion.fullLabel ?? assertion.label ?? 'cawg.identity',
              issuer,
              shortIssuer: shortIssuer(issuer),
              verificationMethod:
                readableVerificationMethodMap[
                  assertion.signerPayload.sig_type
                ] ?? assertion.signerPayload.sig_type,
              roles: (assertion.signerPayload.role ?? []).map(
                (role) => readableIdentityRoleMap[String(role)] ?? String(role),
              ),
              status: statusForIdentity(assertion, validationResult),
              linkedAssertions:
                assertion.signerPayload.referenced_assertions.map(
                  (reference) => ({
                    url: reference.url,
                    label: readableReferencedAssertion(reference.url),
                    hash: toHexSnippet(reference.hash),
                  }),
                ),
              linkedIdentityClaims:
                [] as ActiveManifestIdentityCard['linkedIdentityClaims'],
            };
          });

          for (const card of cards) {
            const assertion = identities.find(
              (identityAssertion, index) =>
                `${identityAssertion.fullLabel ?? identityAssertion.label ?? 'identity'}-${index}` ===
                card.id,
            );

            if (!assertion) {
              continue;
            }

            card.linkedIdentityClaims = linkedIdentityClaimsForAssertion(
              assertion,
              card.status.state,
            );
          }

          return cards.sort(
            (a, b) =>
              identitySortOrder[a.status.state] -
              identitySortOrder[b.status.state],
          );
        },
      ),
      /** AI use in the step of the selected version itself. */
      activeManifestAiInvolvement: computed(() =>
        getStepAiInvolvement(activeManifest()),
      ),
      /** AI involvement of the file, including the full chain. */
      fileAiInvolvement: computed(() => getFileAiInvolvement(manifestStore())),
      /** The signer's declaration that determined the file's AI label, if any. */
      fileAiDeclaration: computed<AiDeclarationInfo | null>(() => {
        const source = getFileAiDeclarationSource(manifestStore());
        if (!source) {
          return null;
        }
        return {
          involvement: source.involvement,
          signer: signerOfManifest(source.manifest),
          validationState: validationStateOf(source.manifest),
        };
      }),
      /**
       * AI declaration made in the selected version itself, only when it
       * determines that version's label (`activeManifestAiInvolvement`).
       */
      activeManifestAiDeclaration: computed<AiDeclarationInfo | null>(() => {
        const manifest = activeManifest();
        const involvement = getStepAiDeclaration(manifest);
        if (!manifest || !involvement) {
          return null;
        }
        return {
          involvement,
          signer: signerOfManifest(manifest),
          validationState: validationStateOf(manifest),
        };
      }),
      activeManifestIssuer: computed(() => {
        const claim = activeManifest()?.claim;
        if (!claim?.claimGeneratorName) {
          return '—';
        }

        return claim.claimGeneratorName;
      }),
      activeManifestIssuedOn: computed(() => {
        const timestamp = activeManifest()?.signature?.signatureData?.timestamp;

        if (!timestamp) {
          return '—';
        }

        return formatDate(timestamp, 'dd MMMM yyyy HH:mm', localeId);
      }),
      activeManifestSoftwareAgent: computed(() => {
        const assertions =
          activeManifest()?.assertions?.getActionAssertions() as
            | ActionAssertion[]
            | undefined;

        for (const assertion of assertions ?? []) {
          for (const action of assertion.actions) {
            if (!action.softwareAgent?.name) {
              continue;
            }

            const { name, version } = action.softwareAgent;
            return version ? `${name} ${version}` : name;
          }
        }

        return;
      }),
      activeManifestCameraInfo: computed(() => {
        const assertions = activeManifest()?.assertions?.assertions ?? [];

        const metadataAssertions = assertions.filter(
          (assertion): assertion is MetadataAssertion =>
            assertion instanceof MetadataAssertion,
        );

        const cameraNamespaces = new Set<string>([
          MetadataNamespace.Exif,
          MetadataNamespace.ExifEx_1_0,
          MetadataNamespace.ExifEx_2_32,
        ]);

        const preferredEntryNames = ['Model', 'LensModel', 'Make'];

        for (const metadataAssertion of metadataAssertions) {
          for (const entryName of preferredEntryNames) {
            const entry = metadataAssertion.entries.find(
              (metadataEntry) =>
                cameraNamespaces.has(String(metadataEntry.namespace)) &&
                metadataEntry.name === entryName,
            );

            if (entry) {
              return toDisplayValue(entry.value);
            }
          }
        }

        return;
      }),
    }),
  ),
  withMethods((store) => {
    let signerTrustAnchorsCache: string[] | null = null;
    let timestampTrustAnchorsCache: string[] | null = null;
    let signerTrustAnchorsPromise: Promise<string[]> | null = null;
    let timestampTrustAnchorsPromise: Promise<string[]> | null = null;
    let trustedIcaIssuersCache: string[] | null = null;
    let trustedIcaIssuersPromise: Promise<string[]> | null = null;

    return {
      async setFile(file: File | null) {
        patchState(store, () => ({
          isLoading: true,
        }));

        this._revokeCurrentFileDataUrl();
        this._revokeCurrentManifestThumbnailUrls();

        if (!file) {
          console.debug('No file selected, resetting state');
          return this._resetState();
        }

        const fileDataUrl = this._createFileDataUrl(file);

        patchState(store, () => ({
          fileDataUrl,
          file,
          manifestThumbnailUrls: null,
        }));

        try {
          const validationOptions = await this._getCawgValidationOptions();

          const {
            asset,
            manifestStore,
            validationResult: manifestValidationResults,
          } = await ValidationFactory.validate(file, validationOptions);

          if (!asset || !manifestStore) {
            return patchState(store, {
              isLoading: false,
              manifestStore: null,
              activeManifest: null,
            });
          }

          let manifestThumbnailUrls: Map<string, string>,
            activeManifest: Manifest | undefined;
          if (manifestStore) {
            manifestThumbnailUrls = this._createManifestThumbnailUrls(
              manifestStore.manifests,
            );

            activeManifest = manifestStore.getActiveManifest();
          }

          console.debug(manifestValidationResults);

          patchState(store, () => ({
            isLoading: false,
            asset,
            manifestStore,
            manifestThumbnailUrls,
            manifestValidationResults,
            activeManifest,
          }));
        } catch (error) {
          const message =
            error instanceof Error ? error.message : String(error);
          console.error('An unexpected error occurred.', message);

          patchState(store, () => ({
            error,
            isLoading: false,
            file: null,
          }));

          this._resetState();
        }
      },

      async setActiveManifest(label?: string) {
        const asset = store.asset();
        const manifestStore = store.manifestStore();

        if (!asset || !manifestStore || !label) {
          return;
        }

        patchState(store, () => ({
          isLoading: true,
        }));

        const activeManifest = manifestStore.getManifestByLabel(label);

        patchState(store, () => ({
          isLoading: false,
          activeManifest,
        }));
      },

      getManifestsThumbnailDataUrl(label?: string) {
        return label
          ? (store?.manifestThumbnailUrls()?.get(label) ?? null)
          : null;
      },

      isActiveManifest(label?: string) {
        return store.activeManifest()?.label === label;
      },

      /** AI use in the step of this version itself (for the version history). */
      manifestAiInvolvement(manifest?: Manifest | null) {
        return (
          store.manifestAiInvolvementByLabel().get(manifest?.label ?? '') ??
          null
        );
      },

      _createFileDataUrl(file: File) {
        if (!isImageMimeType(file)) {
          return null;
        }

        return URL.createObjectURL(file);
      },

      _revokeCurrentFileDataUrl() {
        const fileDataUrl = store.fileDataUrl();
        if (fileDataUrl) {
          URL.revokeObjectURL(fileDataUrl);
        }
      },

      _normalizeUrls(urls: readonly string[]) {
        return [...new Set(urls.map((url) => url.trim()).filter(Boolean))];
      },

      _getSignerTrustListUrls() {
        return this._normalizeUrls(environment.trustListUrls);
      },

      _getTimestampTrustListUrls() {
        return this._normalizeUrls(environment.timestampTrustListUrls);
      },

      async _getTrustedIcaIssuers() {
        if (trustedIcaIssuersCache) {
          return trustedIcaIssuersCache;
        }

        if (trustedIcaIssuersPromise) {
          return trustedIcaIssuersPromise;
        }

        const urls = this._normalizeUrls(environment.trustedIcaIssuers);
        if (!urls.length) {
          return [];
        }

        trustedIcaIssuersPromise = this._fetchTrustAnchors(
          urls,
          'trusted ICA issuers',
        )
          .then((trustedIcaIssuers) => {
            const flatMap = trustedIcaIssuers.flatMap((issuers) =>
              issuers
                .split('\n')
                .map((issuer) => issuer.trim())
                .filter(Boolean),
            );
            trustedIcaIssuersCache = flatMap;
            return flatMap;
          })
          .finally(() => {
            trustedIcaIssuersPromise = null;
          });

        return trustedIcaIssuersPromise;
      },

      async _fetchTrustAnchors(urls: string[], trustListName: string) {
        if (!urls.length) {
          throw new Error(`No URLs configured for ${trustListName}`);
        }

        const results = await Promise.allSettled(
          urls.map(async (url) => {
            const response = await fetch(url);
            if (!response.ok) {
              throw new Error(
                `Failed to fetch trust list from "${url}" (${response.status})`,
              );
            }

            return response.text();
          }),
        );

        const anchors = results.flatMap((result) =>
          result.status === 'fulfilled' ? [result.value] : [],
        );

        if (!anchors.length) {
          const failureMessages = results
            .flatMap((result) =>
              result.status === 'rejected' ? [String(result.reason)] : [],
            )
            .join('; ');
          throw new Error(
            `No trust anchors resolved for ${trustListName}${
              failureMessages ? `: ${failureMessages}` : ''
            }`,
          );
        }

        return anchors;
      },

      async _getTrustAnchors() {
        if (signerTrustAnchorsCache) {
          return signerTrustAnchorsCache;
        }

        if (signerTrustAnchorsPromise) {
          return signerTrustAnchorsPromise;
        }

        const urls = this._getSignerTrustListUrls();
        signerTrustAnchorsPromise = this._fetchTrustAnchors(
          urls,
          'signing trust lists',
        )
          .then((anchors) => {
            signerTrustAnchorsCache = anchors;
            return anchors;
          })
          .finally(() => {
            signerTrustAnchorsPromise = null;
          });

        return signerTrustAnchorsPromise;
      },

      async _getTimestampTrustAnchors() {
        if (timestampTrustAnchorsCache) {
          return timestampTrustAnchorsCache;
        }

        if (timestampTrustAnchorsPromise) {
          return timestampTrustAnchorsPromise;
        }

        const urls = this._getTimestampTrustListUrls();
        if (!urls.length) {
          return [];
        }

        timestampTrustAnchorsPromise = this._fetchTrustAnchors(
          urls,
          'timestamp trust lists',
        )
          .then((anchors) => {
            timestampTrustAnchorsCache = anchors;
            return anchors;
          })
          .finally(() => {
            timestampTrustAnchorsPromise = null;
          });

        return timestampTrustAnchorsPromise;
      },

      async _getCawgValidationOptions(): Promise<CawgValidationOptions> {
        const trustAnchors = await this._getTrustAnchors();
        const timestampTrustAnchors = await this._getTimestampTrustAnchors();
        const trustedIssuers = await this._getTrustedIcaIssuers();

        const cawgTrustConfiguration: CawgTrustConfiguration = {};
        if (trustedIssuers.length) {
          cawgTrustConfiguration.trustedIcaIssuers = trustedIssuers;
        }

        const validationOptions: CawgValidationOptions & {
          cawg: CawgTrustConfiguration;
        } = {
          trustAnchors,
          timestampTrustAnchors,
          cawg: {},
        };
        if (trustedIssuers.length) {
          validationOptions.cawg.trustedIcaIssuers = trustedIssuers;
        }

        return validationOptions;
      },

      _createManifestThumbnailUrls(
        manifests: Manifest[] = [],
        manifestThumbnailUrls = new Map<string, string>(),
      ) {
        for (const manifest of manifests) {
          if (!manifest.label) {
            continue;
          }

          const thumbnails =
            manifest.assertions?.getThumbnailAssertions() as ThumbnailAssertion[];

          const claimThumbnail = thumbnails?.find(
            (thumbnail) => thumbnail.thumbnailType === ThumbnailType.Claim,
          );

          if (claimThumbnail?.content) {
            const thumbnailDataUrl = URL.createObjectURL(
              new Blob([new Uint8Array(claimThumbnail.content)], {
                type: claimThumbnail.mimeType,
              }),
            );

            manifestThumbnailUrls.set(manifest.label, thumbnailDataUrl);
          }
        }

        return manifestThumbnailUrls;
      },

      _revokeCurrentManifestThumbnailUrls() {
        for (const url of store.manifestThumbnailUrls()?.values() || []) {
          URL.revokeObjectURL(url);
        }
      },

      _resetState() {
        patchState(store, initialState);
      },
    };
  }),
);
