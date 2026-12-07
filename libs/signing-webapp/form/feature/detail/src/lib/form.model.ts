import { signal } from '@angular/core';
import { ActionType } from '@dawn-technology/c2pa-ts/manifest';
import { AiDeclaration } from './ai-declaration';

export interface VerifiableCredentialIssuer {
  name: string;
  did: string;
  site?: string;
}

export interface FormData {
  leafCertificate: File | null;
  leafPrivateKey: File | null;
  intermediateCertificate: File | null;

  verifiableCredentialIssuer: string;
  verifiableCredentialPrivateKey: File | null;

  assetFile: File | null;

  actionsToBeAdded: ActionType[];

  aiDeclaration: AiDeclaration;
}

export const FormModel = signal<FormData>({
  leafCertificate: null,
  leafPrivateKey: null,
  intermediateCertificate: null,

  verifiableCredentialIssuer: '',
  verifiableCredentialPrivateKey: null,

  assetFile: null,

  actionsToBeAdded: [ActionType.C2paOpened],

  aiDeclaration: 'none',
});
