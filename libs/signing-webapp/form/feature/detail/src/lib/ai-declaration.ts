import {
  Action,
  ActionType,
  DigitalSourceType,
} from '@dawn-technology/c2pa-ts/manifest';

/**
 * Declaration by the signer that the asset is AI-generated or AI-modified,
 * regardless of what earlier versions recorded (e.g. after an editorial
 * check found an image to be a deepfake).
 */
export type AiDeclaration = 'none' | 'generated' | 'modified';

const DECLARATIONS: Record<
  Exclude<AiDeclaration, 'none'>,
  { digitalSourceType: DigitalSourceType; description: string }
> = {
  generated: {
    digitalSourceType: DigitalSourceType.TrainedAlgorithmicMedia,
    description: 'Declared by the signer: this asset is fully AI-generated.',
  },
  modified: {
    digitalSourceType: DigitalSourceType.CompositeWithTrainedAlgorithmicMedia,
    description:
      'Declared by the signer: this asset is partially modified with AI.',
  },
};

/**
 * Builds the action that records an AI declaration.
 *
 * It uses `c2pa.edited.metadata` (only metadata changed, not the content)
 * with a `digitalSourceType`, so it describes the asset as a whole instead of
 * an edit. The verify webapp recognises this combination as a declaration
 * that can only raise the AI label, never lower it.
 */
export function createAiDeclarationAction(
  declaration: AiDeclaration,
  instanceID?: string,
): Action | null {
  if (declaration === 'none') {
    return null;
  }

  const { digitalSourceType, description } = DECLARATIONS[declaration];
  return {
    action: ActionType.C2paEditedMetadata,
    instanceID,
    digitalSourceType,
    parameters: { description },
  };
}
