import {
  Manifest,
  ManifestStore,
  RelationshipType,
} from '@dawn-technology/c2pa-ts/manifest';
import { getVersionChain } from './version-chain';

type FakeManifestSpec = {
  label: string;
  ingredients?: { relationship: RelationshipType; manifest: string }[];
};

/** Builds a ManifestStore; the last manifest is the active one. */
const createStore = (...specs: FakeManifestSpec[]): ManifestStore => {
  const store = {
    manifests: [] as Manifest[],
    getActiveManifest: () => store.manifests.at(-1),
    getManifestByLabel: (label: string) =>
      store.manifests.find((manifest) => manifest.label === label),
  };

  store.manifests = specs.map(
    ({ label, ingredients = [] }) =>
      ({
        label,
        parentStore: store,
        assertions: {
          getIngredientsByRelationship: (relationship: RelationshipType) =>
            ingredients
              .filter((ingredient) => ingredient.relationship === relationship)
              .map(({ manifest }) => ({
                activeManifest: { uri: `self#jumbf=/c2pa/${manifest}` },
              })),
        },
      }) as unknown as Manifest,
  );

  return store as unknown as ManifestStore;
};

const labels = (manifests: Manifest[]) =>
  manifests.map((manifest) => manifest.label);

const { ParentOf, ComponentOf, InputTo } = RelationshipType;

describe('getVersionChain', () => {
  it('follows parentOf from the active manifest, newest first', () => {
    const store = createStore(
      { label: 'original' },
      {
        label: 'edit',
        ingredients: [{ relationship: ParentOf, manifest: 'original' }],
      },
      {
        label: 'resize',
        ingredients: [{ relationship: ParentOf, manifest: 'edit' }],
      },
    );

    expect(labels(getVersionChain(store))).toEqual([
      'resize',
      'edit',
      'original',
    ]);
  });

  it('leaves out placed content, model inputs and unrelated manifests', () => {
    const store = createStore(
      { label: 'unrelated' },
      { label: 'logo' },
      { label: 'reference' },
      { label: 'original' },
      {
        label: 'composite',
        ingredients: [
          { relationship: ParentOf, manifest: 'original' },
          { relationship: ComponentOf, manifest: 'logo' },
          { relationship: InputTo, manifest: 'reference' },
        ],
      },
    );

    expect(labels(getVersionChain(store))).toEqual(['composite', 'original']);
  });

  it('stops on a circular parentOf reference', () => {
    const store = createStore(
      { label: 'a', ingredients: [{ relationship: ParentOf, manifest: 'b' }] },
      { label: 'b', ingredients: [{ relationship: ParentOf, manifest: 'a' }] },
    );

    expect(labels(getVersionChain(store))).toEqual(['b', 'a']);
  });

  it('is empty without a store or active manifest', () => {
    expect(getVersionChain(null)).toEqual([]);
    expect(getVersionChain(createStore())).toEqual([]);
  });
});
