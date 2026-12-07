import { Component, effect, inject } from '@angular/core';
import { VerifyStore } from '@c2pa-mcnl/verify-webapp/validate/data-access';
import { ActivatedRoute, Router } from '@angular/router';
import {
  VerifyWebappSharedUiLoadingOverlayComponent,
  WindowFileDropOverlayComponent,
} from '@c2pa-mcnl/verify-webapp/shared/ui/loading-overlay';
import { VerifyWebappValidateUiDetailFileHandler } from '@c2pa-mcnl/verify-webapp/validate/ui/detail/file-handler';
import { VerifyWebappValidateUiDetailAiNotice } from '@c2pa-mcnl/verify-webapp/validate/ui/detail/ai-notice';
import { VerifyWebappValidateUiDetailManifestList } from '@c2pa-mcnl/verify-webapp/validate/ui/detail/manifest-list';
import { VerifyWebappValidateUiDetailManifestInfo } from '@c2pa-mcnl/verify-webapp/validate/ui/detail/manifest-info';
import { fetchFileFromUrl } from '@c2pa-mcnl/shared/utils/helpers';
import {
  ASSET_MAX_SIZE,
  ASSET_MIME_TYPES,
} from '@c2pa-mcnl/shared/utils/constants';
import { toSignal } from '@angular/core/rxjs-interop';

@Component({
  selector: 'lib-verify-webapp-validate-feature-detail',
  imports: [
    VerifyWebappSharedUiLoadingOverlayComponent,
    WindowFileDropOverlayComponent,
    VerifyWebappValidateUiDetailFileHandler,
    VerifyWebappValidateUiDetailAiNotice,
    VerifyWebappValidateUiDetailManifestList,
    VerifyWebappValidateUiDetailManifestInfo,
  ],
  templateUrl: './verify-webapp-validate-feature-detail.component.html',
  styleUrl: './verify-webapp-validate-feature-detail.component.css',
})
export class VerifyWebappValidateFeatureDetailComponent {
  private readonly activatedRoute = inject(ActivatedRoute);
  readonly store = inject(VerifyStore);

  /**
   * Reactive signal derived from the URL query params.
   * Re-runs the ?o effect whenever the URL changes (e.g. back/forward navigation).
   */
  private readonly queryParams = toSignal(this.activatedRoute.queryParamMap);

  constructor() {
    // Reactively handle the ?o=<url> query parameter using signals.
    effect(async () => {
      const params = this.queryParams();
      const fileUrl =
        params?.get('o') ??
        params?.get('open') ??
        params?.get('s') ??
        params?.get('source');

      if (!fileUrl) {
        return;
      }

      try {
        const file = await fetchFileFromUrl(fileUrl, ASSET_MAX_SIZE);

        const isAllowedMimeType = ASSET_MIME_TYPES.some((allowed) => {
          const norm = allowed.toLowerCase();
          const type = file.type.toLowerCase();
          if (type === norm) return true;
          if (norm.endsWith('/*'))
            return type.startsWith(norm.slice(0, -2) + '/');
          return false;
        });

        if (!isAllowedMimeType) {
          console.warn(
            `File type "${file.type || 'unknown'}" is not supported. ` +
              `Supported types: ${ASSET_MIME_TYPES.join(', ')}`,
          );
          return;
        }

        // Delegates to the store — reuses the existing loading state and navigation effect.
        this.store.setFile(file);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error('Failed to load file from URL:', message);
        // Non-fatal: the manual upload UI remains available as a fallback.
      }
    });
  }
}
