import { Component, computed, input } from '@angular/core';

/**
 * Which EU icon is shown:
 * - `generated`: "AI GENERATED" — fully AI-generated
 * - `modified`: "AI MODIFIED" — existing content partially modified with AI
 * - `involved`: basic "AI" icon — AI was involved (somewhere)
 */
export type AiBadgeVariant = 'generated' | 'modified' | 'involved';

export type AiBadgeSize = 'sm' | 'md';

/** Cautious wording: we only report what the provenance data declares. */
const DEFAULT_LABELS: Record<AiBadgeVariant, string> = {
  generated: 'Volgens de herkomstgegevens volledig met AI gegenereerd',
  modified: 'Volgens de herkomstgegevens gedeeltelijk met AI gewijzigd',
  involved: 'Volgens de herkomstgegevens is AI gebruikt',
};

/**
 * AI label based on the official EU icons for labelling AI-generated content
 * (AI Act art. 50):
 * https://digital-strategy.ec.europa.eu/en/policies/eu-icons-labelling-ai-generated-content
 *
 * The icons themselves are in English; the accessible name and tooltip are in
 * Dutch, with a default per variant (override with `label`). Projected content
 * (e.g. a `<p>`) is shown as an explanation next to the icon.
 */
@Component({
  selector: 'lib-verify-webapp-shared-ui-ai-badge',
  templateUrl: './verify-webapp-shared-ui-ai-badge.html',
  styleUrl: './verify-webapp-shared-ui-ai-badge.css',
  // Wraps, so a projected explanation moves below the icon when there is not
  // enough room next to it (narrow columns, mobile).
  host: { class: 'flex flex-wrap items-center gap-x-3 gap-y-2' },
})
export class VerifyWebappSharedUiAiBadge {
  readonly variant = input<AiBadgeVariant>('involved');
  readonly size = input<AiBadgeSize>('md');
  /** Accessible name and tooltip; defaults to a description of the variant. */
  readonly label = input<string>();

  protected readonly accessibleLabel = computed(
    () => this.label() || DEFAULT_LABELS[this.variant()],
  );
}
