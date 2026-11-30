import {
  ActionAssertionFactory,
  ExampleFactory,
  IngredientAssertionFactory,
  ManifestFactory,
  ThumbnailAssertionFactory,
} from '@dawn-technology/c2pa-ts/factory';
import {
  Action,
  ActionAssertion,
  ActionType,
  ThumbnailType,
} from '@dawn-technology/c2pa-ts/manifest';

/** Actions to record in one version, without `instanceID` (filled in here). */
export type VersionActions = Omit<Action, 'instanceID'>[];

/**
 * Signs `file` as a new version with the c2pa-ts test signer and returns the
 * signed file.
 *
 * - If the first action is `c2pa.created`, the version is recorded as a new
 *   creation, like an AI generator would: no ingredient and no `c2pa.opened`.
 * - Otherwise it is recorded as an edit of `file`, like the signing webapp
 *   does: `c2pa.opened` with `file` as `parentOf` ingredient.
 *
 * The file itself is used as thumbnail, so large inputs give large manifests.
 */
export async function signVersion(
  file: File,
  actions: VersionActions,
): Promise<File> {
  const signer = ExampleFactory.getTestSigner();
  const { manifestStore, manifest, previousManifest, asset } =
    await ManifestFactory.build(file, signer);

  await ThumbnailAssertionFactory.add(manifest, file, ThumbnailType.Claim);

  let actionAssertion: ActionAssertion;
  if (actions[0]?.action === ActionType.C2paCreated) {
    actionAssertion = new ActionAssertion();
    manifest.addAssertion(actionAssertion);
  } else {
    await ThumbnailAssertionFactory.add(
      manifest,
      file,
      ThumbnailType.Ingredient,
    );
    await IngredientAssertionFactory.add(manifest, file, previousManifest);
    actionAssertion = ActionAssertionFactory.add(manifest, []);
  }

  const instanceID = manifest.claim?.instanceID;
  actionAssertion.actions.push(
    ...actions.map((action) => ({ ...action, instanceID })),
  );

  return ManifestFactory.finish(
    asset,
    manifestStore,
    manifest,
    signer,
    file.name,
  );
}
