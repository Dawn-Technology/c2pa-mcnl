import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FileUploadComponent } from '@c2pa-mcnl/shared/ui/file-upload';
import {
  ASSET_MAX_SIZE,
  ASSET_MIME_TYPES,
} from '@c2pa-mcnl/shared/utils/constants';
import {
  aiDeclarationValidationNote,
  VerifyStore,
} from '@c2pa-mcnl/verify-webapp/validate/data-access';
import { VerifyWebappValidateUiFileCard } from '@c2pa-mcnl/verify-webapp/validate/ui/file-card';
import { VerifyWebappValidateUiValidationBadge } from '@c2pa-mcnl/verify-webapp/validate/ui/validation-badge';
import { VerifyWebappSharedUiAiBadge } from '@c2pa-mcnl/verify-webapp/shared/ui/ai-badge';

@Component({
  selector: 'lib-verify-webapp-validate-ui-detail-file-handler',
  imports: [
    FileUploadComponent,
    VerifyWebappValidateUiFileCard,
    VerifyWebappSharedUiAiBadge,
    VerifyWebappValidateUiValidationBadge,
    RouterLink,
  ],
  templateUrl: './verify-webapp-validate-ui-detail-file-handler.html',
  styleUrl: './verify-webapp-validate-ui-detail-file-handler.css',
})
export class VerifyWebappValidateUiDetailFileHandler {
  readonly store = inject(VerifyStore);
  protected readonly aiDeclarationValidationNote = aiDeclarationValidationNote;

  readonly uploadMimeTypes = ASSET_MIME_TYPES;
  readonly uploadMaxSize = ASSET_MAX_SIZE;
}
