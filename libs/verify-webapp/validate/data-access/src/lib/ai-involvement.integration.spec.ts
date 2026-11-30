// @vitest-environment node
// (jsdom's File has no arrayBuffer(), which c2pa-ts needs to read assets)
import {
  ActionAssertionFactory,
  ExampleFactory,
  IngredientAssertionFactory,
  ManifestFactory,
  ThumbnailAssertionFactory,
  ValidationFactory,
} from '@dawn-technology/c2pa-ts/factory';
import {
  ActionType,
  DigitalSourceType,
  ThumbnailType,
} from '@dawn-technology/c2pa-ts/manifest';
import {
  getAiDeclaration,
  getFileAiDeclarationSource,
  getFileAiInvolvement,
  getStepAiInvolvement,
} from './ai-involvement';

/**
 * Signs `file` like the signing webapp does, optionally with an AI
 * declaration (mirrors `createAiDeclarationAction` in the signing webapp).
 */
const sign = async (
  file: File,
  declaration?: DigitalSourceType,
): Promise<File> => {
  const signer = ExampleFactory.getTestSigner();
  const { manifestStore, manifest, previousManifest, asset } =
    await ManifestFactory.build(file, signer);

  // The ingredient refers to an ingredient thumbnail; the file itself will do.
  await ThumbnailAssertionFactory.add(manifest, file, ThumbnailType.Ingredient);
  await IngredientAssertionFactory.add(manifest, file, previousManifest);
  const actionAssertion = ActionAssertionFactory.add(manifest, []);
  if (declaration) {
    actionAssertion.actions.push({
      action: ActionType.C2paEditedMetadata,
      instanceID: manifest.claim?.instanceID,
      digitalSourceType: declaration,
      parameters: { description: 'Declared by the signer' },
    });
  }

  return ManifestFactory.finish(
    asset,
    manifestStore,
    manifest,
    signer,
    file.name,
  );
};

describe('AI declarations, signed and read back with c2pa-ts', () => {
  it('reads a declaration on a re-signed file as fully AI-generated', async () => {
    const original = await sign(ExampleFactory.getTestFile());
    const declared = await sign(
      original,
      DigitalSourceType.TrainedAlgorithmicMedia,
    );

    const { manifestStore } = await ValidationFactory.validate(declared);
    const [first, second] = manifestStore?.manifests ?? [];

    expect(manifestStore?.manifests).toHaveLength(2);
    expect(getAiDeclaration(first)).toBeNull();
    expect(getAiDeclaration(second)).toBe('generated');
    expect(getStepAiInvolvement(second)).toBe('generated');
    expect(getFileAiInvolvement(manifestStore)).toBe('generated');
    expect(getFileAiDeclarationSource(manifestStore)?.manifest).toBe(second);
  });

  it('follows the real ingredient chain: a declared version stays generated after a crop', async () => {
    const declared = await sign(
      await sign(ExampleFactory.getTestFile()),
      DigitalSourceType.TrainedAlgorithmicMedia,
    );
    const cropped = await sign(declared);

    const { manifestStore } = await ValidationFactory.validate(cropped);
    const manifests = manifestStore?.manifests ?? [];

    expect(manifests).toHaveLength(3);
    expect(getStepAiInvolvement(manifests[2])).toBeNull();
    expect(getFileAiInvolvement(manifestStore)).toBe('generated');
    expect(getFileAiDeclarationSource(manifestStore)?.manifest).toBe(
      manifests[1],
    );
  });

  it('keeps an undeclared re-signed file unlabelled', async () => {
    const resigned = await sign(await sign(ExampleFactory.getTestFile()));

    const { manifestStore } = await ValidationFactory.validate(resigned);

    expect(getFileAiInvolvement(manifestStore)).toBeNull();
  });
});
