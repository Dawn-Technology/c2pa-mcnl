import {
  Action,
  ActionType,
  DigitalSourceType,
  IngredientAssertion,
  Manifest,
  ManifestStore,
  RelationshipType,
} from '@dawn-technology/c2pa-ts/manifest';

/**
 * Degree of AI involvement, following the EU icons for labelling
 * AI-generated content (AI Act art. 50):
 * - `generated`: fully AI-generated ("AI GENERATED")
 * - `modified`: content partially modified with AI ("AI MODIFIED")
 * - `involved`: AI was involved somewhere, but this cannot be traced through
 *   the ingredients (basic "AI" icon)
 */
export type AiInvolvement = 'generated' | 'modified' | 'involved';

type TracedAiInvolvement = Exclude<AiInvolvement, 'involved'> | null;

/** A signer's declaration that raised the AI label of the file. */
export type AiDeclarationSource = {
  involvement: Exclude<AiInvolvement, 'involved'>;
  manifest: Manifest;
};

type TraceOptions = {
  /** Trace only what the content actions recorded, without declarations. */
  ignoreDeclarations?: boolean;
};

const AI_GENERATED_SOURCE_TYPES: ReadonlySet<string> = new Set([
  DigitalSourceType.TrainedAlgorithmicMedia,
  DigitalSourceType.C2paTrainedAlgorithmicMedia,
]);

const AI_MODIFIED_SOURCE_TYPES: ReadonlySet<string> = new Set([
  DigitalSourceType.CompositeWithTrainedAlgorithmicMedia,
]);

/**
 * Captures the manifest label from an ingredient reference. v3 ingredients
 * (`activeManifest`) point to the manifest (`self#jumbf=/c2pa/<label>`),
 * v1/v2 ingredients (`c2pa_manifest`) to its claim
 * (`self#jumbf=/c2pa/<label>/c2pa.claim.v2`).
 */
const MANIFEST_URI_PATTERN = /^self#jumbf=\/?c2pa\/([^/]+)(?:\/.*)?$/;

const RANK: Record<NonNullable<TracedAiInvolvement>, number> = {
  modified: 1,
  generated: 2,
};

const rank = (involvement: TracedAiInvolvement): number =>
  involvement ? RANK[involvement] : 0;

/** The higher of two levels: a declaration can only raise the label. */
const raise = (
  current: TracedAiInvolvement,
  declared: TracedAiInvolvement,
): TracedAiInvolvement => (rank(declared) > rank(current) ? declared : current);

const getSourceTypeAiInvolvement = (
  sourceType?: string,
): TracedAiInvolvement => {
  if (sourceType && AI_GENERATED_SOURCE_TYPES.has(sourceType)) {
    return 'generated';
  }
  if (sourceType && AI_MODIFIED_SOURCE_TYPES.has(sourceType)) {
    return 'modified';
  }
  return null;
};

const getActions = (manifest?: Manifest | null): Action[] =>
  (manifest?.assertions?.getActionAssertions() ?? []).flatMap(
    (actionAssertion) => actionAssertion.actions ?? [],
  );

/**
 * An AI declaration is a `c2pa.edited.metadata` action (only metadata
 * changed, not the content) with an AI `digitalSourceType`. It describes the
 * asset as a whole, as added by the signing webapp's "AI-verklaring".
 */
export const isAiDeclarationAction = (action: Action): boolean =>
  action.action === ActionType.C2paEditedMetadata &&
  !!getSourceTypeAiInvolvement(action.digitalSourceType);

const highest = (involvements: TracedAiInvolvement[]): TracedAiInvolvement =>
  involvements.reduce<TracedAiInvolvement>(raise, null);

/** AI use recorded by the manifest's own content actions (not declarations). */
const getActionAiInvolvement = (
  manifest?: Manifest | null,
): TracedAiInvolvement =>
  highest(
    getActions(manifest)
      .filter((action) => !isAiDeclarationAction(action))
      .map((action) => getSourceTypeAiInvolvement(action.digitalSourceType)),
  );

/** The level a single AI declaration action declares (`null` if it is none). */
export const getAiDeclarationOfAction = (
  action: Action,
): TracedAiInvolvement =>
  isAiDeclarationAction(action)
    ? getSourceTypeAiInvolvement(action.digitalSourceType)
    : null;

/** AI declaration made by the signer of this manifest, if any. */
export const getAiDeclaration = (
  manifest?: Manifest | null,
): TracedAiInvolvement =>
  highest(
    getActions(manifest)
      .filter(isAiDeclarationAction)
      .map((action) => getSourceTypeAiInvolvement(action.digitalSourceType)),
  );

const resolveIngredientManifest = (
  manifest: Manifest,
  ingredient: IngredientAssertion,
): Manifest | undefined => {
  const uri = ingredient.activeManifest?.uri ?? ingredient.c2pa_manifest?.uri;
  const label = uri ? MANIFEST_URI_PATTERN.exec(uri)?.[1] : undefined;
  return label ? manifest.parentStore?.getManifestByLabel(label) : undefined;
};

/**
 * Chain-aware AI involvement of every ingredient with the given relationship.
 * Ingredients without a resolvable manifest count as `null` (no known AI).
 */
const getIngredientsAiInvolvement = (
  manifest: Manifest,
  relationship: RelationshipType,
  path: Set<Manifest>,
  options: TraceOptions,
): TracedAiInvolvement[] =>
  (manifest.assertions?.getIngredientsByRelationship(relationship) ?? []).map(
    (ingredient) =>
      traceAiInvolvement(
        resolveIngredientManifest(manifest, ingredient),
        path,
        options,
      ),
  );

/**
 * Whether content that is not AI-generated (human-made or of unknown origin)
 * ends up in the result: a `parentOf` (the asset that was edited) or a
 * `componentOf` (something placed into it). `inputTo` ingredients are not
 * counted: they only steer an AI model, which the EU treats like prompting.
 */
const containsNonAiContent = (
  parents: TracedAiInvolvement[],
  components: TracedAiInvolvement[],
): boolean =>
  [...parents, ...components].some(
    (involvement) => involvement !== 'generated',
  );

/**
 * `path` holds the manifests currently being traced, to stop on circular
 * references. It is not a global "visited" set, so an ingredient that is
 * referenced twice (e.g. as `parentOf` and `componentOf`) is evaluated both
 * times.
 */
const traceAiInvolvement = (
  manifest: Manifest | null | undefined,
  path: Set<Manifest>,
  options: TraceOptions,
): TracedAiInvolvement => {
  if (!manifest || path.has(manifest)) {
    return null;
  }
  path.add(manifest);
  try {
    return traceManifest(manifest, path, options);
  } finally {
    path.delete(manifest);
  }
};

const traceManifest = (
  manifest: Manifest,
  path: Set<Manifest>,
  options: TraceOptions,
): TracedAiInvolvement => {
  const recorded = getActionAiInvolvement(manifest);
  const parents = getIngredientsAiInvolvement(
    manifest,
    RelationshipType.ParentOf,
    path,
    options,
  );
  const components = getIngredientsAiInvolvement(
    manifest,
    RelationshipType.ComponentOf,
    path,
    options,
  );
  const inputs = getIngredientsAiInvolvement(
    manifest,
    RelationshipType.InputTo,
    path,
    options,
  );

  // An AI creation, or an edit of one (human or AI, e.g. inpainting), stays
  // fully AI-generated as long as no non-AI content was added.
  const isAiCreation =
    recorded === 'generated' || parents.includes('generated');
  let traced: TracedAiInvolvement;
  if (isAiCreation && !containsNonAiContent(parents, components)) {
    traced = 'generated';
  } else if (recorded || [...parents, ...components, ...inputs].some(Boolean)) {
    traced = 'modified';
  } else {
    traced = null;
  }

  return options.ignoreDeclarations
    ? traced
    : raise(traced, getAiDeclaration(manifest));
};

/**
 * AI involvement of a manifest including its full ingredient chain:
 * - AI creation (or an edit of one) without non-AI content → `generated`
 * - AI used anywhere, combined with non-AI content → `modified`
 * - A signer's AI declaration in the chain can raise this level, never lower it.
 *
 * Example: a photo (`parentOf`) edited with generative fill is `modified`,
 * even if the tool recorded `trainedAlgorithmicMedia`; a new image generated
 * from a reference photo (`inputTo`) is `generated`.
 */
export const getManifestAiInvolvement = (
  manifest?: Manifest | null,
): TracedAiInvolvement => traceAiInvolvement(manifest, new Set(), {});

/**
 * AI involvement of a single step (version) on its own, for the version
 * history: only the AI use recorded or declared by this version, so a version
 * that merely re-signs or crops an AI image gets no label. A recorded AI
 * generation on top of non-AI content is downgraded to `modified`, consistent
 * with the chain; a declaration is shown as declared.
 */
export const getStepAiInvolvement = (
  manifest?: Manifest | null,
): TracedAiInvolvement => {
  const declared = getAiDeclaration(manifest);
  const recorded = getActionAiInvolvement(manifest);
  if (recorded !== 'generated' || !manifest) {
    return raise(recorded, declared);
  }

  const path = new Set([manifest]);
  const parents = getIngredientsAiInvolvement(
    manifest,
    RelationshipType.ParentOf,
    path,
    {},
  );
  const components = getIngredientsAiInvolvement(
    manifest,
    RelationshipType.ComponentOf,
    path,
    {},
  );
  const step = containsNonAiContent(parents, components)
    ? 'modified'
    : 'generated';
  return raise(step, declared);
};

/**
 * AI involvement of the file: that of its active manifest including the
 * chain, or `involved` when AI only appears in a manifest that cannot be
 * reached through the ingredients.
 */
export const getFileAiInvolvement = (
  manifestStore?: ManifestStore | null,
): AiInvolvement | null => {
  if (!manifestStore) {
    return null;
  }

  const traced = getManifestAiInvolvement(manifestStore.getActiveManifest());
  if (traced) {
    return traced;
  }

  return manifestStore.manifests.some(
    (manifest) =>
      getActionAiInvolvement(manifest) || getAiDeclaration(manifest),
  )
    ? 'involved'
    : null;
};

/**
 * The declaration that determined the file's AI label, so the UI can show who
 * declared it. `null` when the label follows from the recorded actions alone.
 * Returns the most recent declaration at or above the file's level: a
 * `generated` declaration followed by an added photo still explains why the
 * file is `modified`.
 */
export const getFileAiDeclarationSource = (
  manifestStore?: ManifestStore | null,
): AiDeclarationSource | null => {
  const active = manifestStore?.getActiveManifest();
  if (!manifestStore || !active) {
    return null;
  }

  const withDeclarations = getManifestAiInvolvement(active);
  const recordedOnly = traceAiInvolvement(active, new Set(), {
    ignoreDeclarations: true,
  });
  if (!withDeclarations || rank(withDeclarations) <= rank(recordedOnly)) {
    return null;
  }

  const manifest = [...manifestStore.manifests]
    .reverse()
    .find(
      (candidate) =>
        rank(getAiDeclaration(candidate)) >= rank(withDeclarations),
    );
  return manifest ? { involvement: withDeclarations, manifest } : null;
};
