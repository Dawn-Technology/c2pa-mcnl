import {
  IngredientAssertion,
  Manifest,
  ManifestStore,
  RelationshipType,
} from '@dawn-technology/c2pa-ts/manifest';

/**
 * Captures the manifest label from an ingredient reference. v3 ingredients
 * (`activeManifest`) point to the manifest (`self#jumbf=/c2pa/<label>`),
 * v1/v2 ingredients (`c2pa_manifest`) to its claim
 * (`self#jumbf=/c2pa/<label>/c2pa.claim.v2`).
 */
const MANIFEST_URI_PATTERN = /^self#jumbf=\/?c2pa\/([^/]+)(?:\/.*)?$/;

/** The manifest an ingredient refers to, if it is in the same store. */
export const resolveIngredientManifest = (
  manifest: Manifest,
  ingredient: IngredientAssertion,
): Manifest | undefined => {
  const uri = ingredient.activeManifest?.uri ?? ingredient.c2pa_manifest?.uri;
  const label = uri ? MANIFEST_URI_PATTERN.exec(uri)?.[1] : undefined;
  return label ? manifest.parentStore?.getManifestByLabel(label) : undefined;
};

/**
 * The versions of the file itself: the active manifest and, through its
 * `parentOf` ingredients, the earlier versions it was edited from, newest
 * first. Manifests of placed content (`componentOf`), model inputs
 * (`inputTo`) and unrelated manifests in the store are not versions.
 */
export const getVersionChain = (
  manifestStore?: ManifestStore | null,
): Manifest[] => {
  const chain: Manifest[] = [];
  let current = manifestStore?.getActiveManifest();
  while (current && !chain.includes(current)) {
    chain.push(current);
    const from: Manifest = current;
    current = (
      from.assertions?.getIngredientsByRelationship(
        RelationshipType.ParentOf,
      ) ?? []
    )
      .map((ingredient) => resolveIngredientManifest(from, ingredient))
      .find((parent): parent is Manifest => !!parent);
  }
  return chain;
};
