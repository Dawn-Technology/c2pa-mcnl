import { Component, input } from '@angular/core';

/**
 * Herkenbaar AI-label (✦ AI) dat overal in de app wordt gebruikt waar het over
 * AI-gegenereerde content gaat.
 *
 * - Zonder projected content: alleen het label. Geef dan een `label` mee, zodat
 *   screenreaders en de tooltip uitleggen wat het label betekent.
 * - Met projected content (bijv. een `<p>`): label met uitleg ernaast. Het label
 *   zelf is dan decoratief en wordt verborgen voor screenreaders.
 */
@Component({
  selector: 'lib-verify-webapp-shared-ui-ai-badge',
  templateUrl: './verify-webapp-shared-ui-ai-badge.html',
  styleUrl: './verify-webapp-shared-ui-ai-badge.css',
  host: { class: 'flex flex-row items-center gap-2' },
})
export class VerifyWebappSharedUiAiBadge {
  /** Toegankelijke naam en tooltip; laat leeg als er uitlegtekst naast staat. */
  readonly label = input<string>();
}
