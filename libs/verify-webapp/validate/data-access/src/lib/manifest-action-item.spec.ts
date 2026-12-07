import {
  ActionType,
  DigitalSourceType,
} from '@dawn-technology/c2pa-ts/manifest';
import { toManifestActionItem } from './verify-store';

describe('toManifestActionItem', () => {
  it('marks a signer declaration with its level', () => {
    expect(
      toManifestActionItem({
        action: ActionType.C2paEditedMetadata,
        digitalSourceType: DigitalSourceType.TrainedAlgorithmicMedia,
        parameters: {
          description:
            'Declared by the signer: this asset is fully AI-generated.',
        },
      }),
    ).toEqual({
      action: ActionType.C2paEditedMetadata,
      digitalSourceType: DigitalSourceType.TrainedAlgorithmicMedia,
      aiDeclaration: 'generated',
    });
  });

  it('keeps the source type of an AI edit, without treating it as a declaration', () => {
    expect(
      toManifestActionItem({
        action: ActionType.C2paCreated,
        digitalSourceType: DigitalSourceType.TrainedAlgorithmicMedia,
      }),
    ).toEqual({
      action: ActionType.C2paCreated,
      digitalSourceType: DigitalSourceType.TrainedAlgorithmicMedia,
      aiDeclaration: null,
    });
  });

  it('does not treat a metadata edit without an AI source type as a declaration', () => {
    expect(
      toManifestActionItem({
        action: ActionType.C2paEditedMetadata,
        digitalSourceType: DigitalSourceType.DigitalCapture,
      }).aiDeclaration,
    ).toBeNull();
  });
});
