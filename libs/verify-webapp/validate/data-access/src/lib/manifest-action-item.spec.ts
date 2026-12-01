import {
  Action,
  ActionType,
  DigitalSourceType,
} from '@dawn-technology/c2pa-ts/manifest';
import { toManifestActionItem } from './verify-store';

describe('toManifestActionItem', () => {
  it('marks a signer declaration and keeps its details', () => {
    const action: Action = {
      action: ActionType.C2paEditedMetadata,
      digitalSourceType: DigitalSourceType.TrainedAlgorithmicMedia,
      parameters: { description: 'Deepfake confirmed by the newsroom' },
      softwareAgent: { name: 'c2pa-ts', version: '0.17.2' },
    };

    expect(toManifestActionItem(action)).toEqual({
      action: ActionType.C2paEditedMetadata,
      digitalSourceType: DigitalSourceType.TrainedAlgorithmicMedia,
      description: 'Deepfake confirmed by the newsroom',
      softwareAgent: 'c2pa-ts 0.17.2',
      aiDeclaration: 'generated',
    });
  });

  it("hides the signing webapp's standard English declaration text", () => {
    const item = toManifestActionItem({
      action: ActionType.C2paEditedMetadata,
      digitalSourceType: DigitalSourceType.TrainedAlgorithmicMedia,
      parameters: {
        description:
          'Declared by the signer: this asset is fully AI-generated.',
      },
    });

    expect(item.aiDeclaration).toBe('generated');
    expect(item.description).toBeUndefined();
  });

  it('keeps the same text on an action that is not a declaration', () => {
    const item = toManifestActionItem({
      action: ActionType.C2paEdited,
      parameters: { description: 'Declared by the signer: something else' },
    });

    expect(item.description).toBe('Declared by the signer: something else');
  });

  it('does not treat an AI edit as a declaration', () => {
    const item = toManifestActionItem({
      action: ActionType.C2paEdited,
      digitalSourceType: DigitalSourceType.TrainedAlgorithmicMedia,
    });

    expect(item.aiDeclaration).toBeNull();
    expect(item.description).toBeUndefined();
    expect(item.softwareAgent).toBeUndefined();
  });

  it('falls back to the legacy top-level description', () => {
    const item = toManifestActionItem({
      action: ActionType.C2paCropped,
      description: 'Cropped to 16:9',
    });

    expect(item.description).toBe('Cropped to 16:9');
  });

  it('skips a non-text parameters.description for the legacy description', () => {
    const item = toManifestActionItem({
      action: ActionType.C2paCropped,
      description: 'Cropped to 16:9',
      parameters: { description: { en: 'Cropped' } },
    } as unknown as Action);

    expect(item.description).toBe('Cropped to 16:9');
  });
});
