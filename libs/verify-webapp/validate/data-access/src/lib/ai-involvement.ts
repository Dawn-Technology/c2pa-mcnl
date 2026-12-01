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

/**
 * A signer's declaration that raised the AI label of the file. `involved`
 * means the declaration is in a manifest that cannot be reached through the
 * ingredients, so its connection to the final content is unknown.
 */
export type AiDeclarationSource = {
  involvement: AiInvolvement;
  manifest: Manifest;
};

/** Result of tracing one manifest and its ingredients. */
type Trace = {
  level: TracedAiInvolvement;
  /**
   * The manifest whose declaration explains `level`: the most recent
   * declaration in the traced chain that declares at least `level`.
   * Always `null` when declarations are ignored.
   */
  declaredBy: Manifest | null;
};

const NO_TRACE: Trace = { level: null, declaredBy: null };

/** State of one traversal of the ingredient graph. */
type TraceContext = {
  /** Trace only what the content actions recorded, without declarations. */
  ignoreDeclarations: boolean;
  /** Manifests currently being traced, to stop on circular references. */
  path: Set<Manifest>;
  /**
   * Completed traces, so an ingredient referenced more than once (e.g. as
   * `parentOf` and `componentOf`) is traced once instead of once per path.
   */
  cache: Map<Manifest, Trace>;
};

const createTraceContext = (ignoreDeclarations = false): TraceContext => ({
  ignoreDeclarations,
  path: new Set(),
  cache: new Map(),
});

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
 * Chain-aware trace of every ingredient with the given relationship.
 * Ingredients without a resolvable manifest count as no known AI.
 */
const traceIngredients = (
  manifest: Manifest,
  relationship: RelationshipType,
  context: TraceContext,
): Trace[] =>
  (manifest.assertions?.getIngredientsByRelationship(relationship) ?? []).map(
    (ingredient) =>
      traceAiInvolvement(
        resolveIngredientManifest(manifest, ingredient),
        context,
      ),
  );

const levels = (traces: Trace[]): TracedAiInvolvement[] =>
  traces.map((trace) => trace.level);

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
 * Traces each manifest once per traversal: completed results are cached, and
 * `context.path` stops circular references. A manifest on a cycle is cached
 * with the cycle cut where it was first entered; C2PA's hash bindings make
 * such cycles impossible in a validly signed file.
 */
const traceAiInvolvement = (
  manifest: Manifest | null | undefined,
  context: TraceContext,
): Trace => {
  if (!manifest || context.path.has(manifest)) {
    return NO_TRACE;
  }
  const cached = context.cache.get(manifest);
  if (cached) {
    return cached;
  }

  context.path.add(manifest);
  try {
    const trace = traceManifest(manifest, context);
    context.cache.set(manifest, trace);
    return trace;
  } finally {
    context.path.delete(manifest);
  }
};

const traceManifest = (manifest: Manifest, context: TraceContext): Trace => {
  const recorded = getActionAiInvolvement(manifest);
  const parents = traceIngredients(
    manifest,
    RelationshipType.ParentOf,
    context,
  );
  const components = traceIngredients(
    manifest,
    RelationshipType.ComponentOf,
    context,
  );
  const inputs = traceIngredients(manifest, RelationshipType.InputTo, context);
  const parentLevels = levels(parents);
  const componentLevels = levels(components);

  // An AI creation, or an edit of one (human or AI, e.g. inpainting), stays
  // fully AI-generated as long as no non-AI content was added.
  const isAiCreation =
    recorded === 'generated' || parentLevels.includes('generated');
  let traced: TracedAiInvolvement;
  if (isAiCreation && !containsNonAiContent(parentLevels, componentLevels)) {
    traced = 'generated';
  } else if (
    recorded ||
    [...parentLevels, ...componentLevels, ...levels(inputs)].some(Boolean)
  ) {
    traced = 'modified';
  } else {
    traced = null;
  }

  if (context.ignoreDeclarations) {
    return { level: traced, declaredBy: null };
  }

  const declared = getAiDeclaration(manifest);
  const level = raise(traced, declared);
  return {
    level,
    declaredBy: findDeclaration(manifest, declared, level, [
      ...parents,
      ...components,
      ...inputs,
    ]),
  };
};

/**
 * The declaration that explains `level`: this manifest's own (the most recent
 * in its chain) if it declares at least `level`, otherwise the most recent one
 * carried up from its ingredients. A `generated` declaration followed by an
 * added photo still explains why the result is `modified`.
 */
const findDeclaration = (
  manifest: Manifest,
  declared: TracedAiInvolvement,
  level: TracedAiInvolvement,
  ingredients: Trace[],
): Manifest | null => {
  if (!level) {
    return null;
  }
  if (rank(declared) >= rank(level)) {
    return manifest;
  }
  const candidates = ingredients
    .map(({ declaredBy }) => declaredBy)
    .filter(
      (candidate): candidate is Manifest =>
        !!candidate && rank(getAiDeclaration(candidate)) >= rank(level),
    );
  return mostRecent(candidates, manifest.parentStore?.manifests ?? []);
};

/**
 * The most recent of `candidates`: the one that comes last in the manifest
 * store, which lists manifests from oldest to newest.
 */
const mostRecent = (
  candidates: Manifest[],
  storeOrder: Manifest[],
): Manifest | null =>
  candidates.reduce<Manifest | null>(
    (latest, candidate) =>
      !latest || storeOrder.indexOf(candidate) > storeOrder.indexOf(latest)
        ? candidate
        : latest,
    null,
  );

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
): TracedAiInvolvement =>
  traceAiInvolvement(manifest, createTraceContext()).level;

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

  const context = createTraceContext();
  context.path.add(manifest);
  const parents = levels(
    traceIngredients(manifest, RelationshipType.ParentOf, context),
  );
  const components = levels(
    traceIngredients(manifest, RelationshipType.ComponentOf, context),
  );
  const step = containsNonAiContent(parents, components)
    ? 'modified'
    : 'generated';
  return raise(step, declared);
};

/**
 * The declaration of this version, only when it determines the version's
 * label (`getStepAiInvolvement`). A lower declaration next to a higher
 * recorded AI use does not explain the label, so the UI should then describe
 * the recorded use instead.
 */
export const getStepAiDeclaration = (
  manifest?: Manifest | null,
): TracedAiInvolvement => {
  const declared = getAiDeclaration(manifest);
  return declared && declared === getStepAiInvolvement(manifest)
    ? declared
    : null;
};

/** Whether any manifest records or declares AI use. */
const hasAnyAiEvidence = (manifestStore: ManifestStore): boolean =>
  manifestStore.manifests.some(
    (manifest) =>
      getActionAiInvolvement(manifest) || getAiDeclaration(manifest),
  );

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

  return hasAnyAiEvidence(manifestStore) ? 'involved' : null;
};

/**
 * The declaration that determined the file's AI label, so the UI can show who
 * declared it and whether that signature can be trusted. `null` when the label
 * follows from the recorded actions alone.
 *
 * - Traced label: the declaration found along the active manifest's chain
 *   (never one from an unrelated manifest), and only if declarations raised
 *   the label above what the content actions recorded.
 * - `involved` label: only when declarations in unreachable manifests are the
 *   sole AI evidence; then the most recent of them.
 */
export const getFileAiDeclarationSource = (
  manifestStore?: ManifestStore | null,
): AiDeclarationSource | null => {
  if (!manifestStore) {
    return null;
  }

  const active = manifestStore.getActiveManifest();
  const trace = traceAiInvolvement(active, createTraceContext());
  if (trace.level) {
    const recordedOnly = traceAiInvolvement(
      active,
      createTraceContext(true),
    ).level;
    if (rank(trace.level) <= rank(recordedOnly) || !trace.declaredBy) {
      return null;
    }
    return { involvement: trace.level, manifest: trace.declaredBy };
  }

  if (
    manifestStore.manifests.some((manifest) => getActionAiInvolvement(manifest))
  ) {
    return null;
  }
  const declaring = [...manifestStore.manifests]
    .reverse()
    .find((manifest) => getAiDeclaration(manifest));
  return declaring ? { involvement: 'involved', manifest: declaring } : null;
};
