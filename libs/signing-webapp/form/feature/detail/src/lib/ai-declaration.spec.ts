import {
  ActionType,
  DigitalSourceType,
} from '@dawn-technology/c2pa-ts/manifest';
import { createAiDeclarationAction } from './ai-declaration';

describe('createAiDeclarationAction', () => {
  it('returns no action without a declaration', () => {
    expect(createAiDeclarationAction('none', 'xmp:iid:1')).toBeNull();
  });

  it.each([
    ['generated', DigitalSourceType.TrainedAlgorithmicMedia],
    ['modified', DigitalSourceType.CompositeWithTrainedAlgorithmicMedia],
  ] as const)(
    'records a %s declaration as a metadata edit with an AI source type',
    (declaration, digitalSourceType) => {
      const action = createAiDeclarationAction(declaration, 'xmp:iid:1');

      expect(action).toMatchObject({
        action: ActionType.C2paEditedMetadata,
        instanceID: 'xmp:iid:1',
        digitalSourceType,
      });
      expect(action?.parameters?.description).toContain(
        'Declared by the signer',
      );
    },
  );
});
