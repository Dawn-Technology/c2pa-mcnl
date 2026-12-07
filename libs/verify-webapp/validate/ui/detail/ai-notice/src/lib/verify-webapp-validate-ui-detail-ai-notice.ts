import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  aiDeclarationValidationNote,
  VerifyStore,
} from '@c2pa-mcnl/verify-webapp/validate/data-access';
import { VerifyWebappSharedUiAiBadge } from '@c2pa-mcnl/verify-webapp/shared/ui/ai-badge';

/**
 * Notice about the AI use of the uploaded file as a whole (its full C2PA
 * chain), with the EU icon and, when a signer's declaration set the label,
 * who declared it. Renders nothing when no AI use is recorded or declared.
 */
@Component({
  selector: 'lib-verify-webapp-validate-ui-detail-ai-notice',
  imports: [RouterLink, VerifyWebappSharedUiAiBadge],
  templateUrl: './verify-webapp-validate-ui-detail-ai-notice.html',
  styleUrl: './verify-webapp-validate-ui-detail-ai-notice.css',
  // No box of its own: when projected into a flex column, an empty notice
  // must not add an extra gap.
  host: { class: 'contents' },
})
export class VerifyWebappValidateUiDetailAiNotice {
  readonly store = inject(VerifyStore);
  protected readonly aiDeclarationValidationNote = aiDeclarationValidationNote;
}
