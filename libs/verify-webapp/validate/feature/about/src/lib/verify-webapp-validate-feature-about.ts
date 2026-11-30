import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { VerifyWebappSharedUiAiBadge } from '@c2pa-mcnl/verify-webapp/shared/ui/ai-badge';

@Component({
  selector: 'lib-verify-webapp-validate-feature-about',
  imports: [RouterLink, VerifyWebappSharedUiAiBadge],
  templateUrl: './verify-webapp-validate-feature-about.html',
  styleUrl: './verify-webapp-validate-feature-about.css',
})
export class VerifyWebappValidateFeatureAboutComponent {}
