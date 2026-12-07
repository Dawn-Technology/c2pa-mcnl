import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { VerifyWebappSharedUiAiBadge } from './verify-webapp-shared-ui-ai-badge';

@Component({
  imports: [VerifyWebappSharedUiAiBadge],
  template: `
    <lib-verify-webapp-shared-ui-ai-badge variant="generated">
      <p class="text-xs">Uitlegtekst</p>
    </lib-verify-webapp-shared-ui-ai-badge>
  `,
})
class NoticeHost {}

describe('VerifyWebappSharedUiAiBadge', () => {
  let component: VerifyWebappSharedUiAiBadge;
  let fixture: ComponentFixture<VerifyWebappSharedUiAiBadge>;

  const pill = (root: HTMLElement) =>
    root.querySelector('[data-testid="ai-badge-pill"]') as HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VerifyWebappSharedUiAiBadge, NoticeHost],
    }).compileComponents();

    fixture = TestBed.createComponent(VerifyWebappSharedUiAiBadge);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it.each([
    [
      'generated',
      '207.3 144.36 1384.24 266.41',
      'Volgens de herkomstgegevens volledig met AI gegenereerd',
    ],
    [
      'modified',
      '231.11 144.36 1230.56 266.41',
      'Volgens de herkomstgegevens gedeeltelijk met AI gewijzigd',
    ],
    [
      'involved',
      '89.28 100.72 365.49 365.49',
      'Volgens de herkomstgegevens is AI gebruikt',
    ],
  ] as const)(
    'should render the EU %s icon with a matching accessible label',
    (variant, viewBox, label) => {
      fixture.componentRef.setInput('variant', variant);
      fixture.detectChanges();

      const el = pill(fixture.nativeElement);
      expect(el.querySelector('svg')?.getAttribute('viewBox')).toBe(viewBox);
      expect(el.getAttribute('data-variant')).toBe(variant);
      expect(el.getAttribute('role')).toBe('img');
      expect(el.getAttribute('aria-label')).toBe(label);
      expect(el.getAttribute('title')).toBe(label);
    },
  );

  it('should default to the basic EU icon', () => {
    fixture.detectChanges();

    expect(pill(fixture.nativeElement).getAttribute('data-variant')).toBe(
      'involved',
    );
  });

  it('should use a custom label when provided', () => {
    fixture.componentRef.setInput('label', 'AI-content toegevoegd');
    fixture.detectChanges();

    const el = pill(fixture.nativeElement);
    expect(el.getAttribute('aria-label')).toBe('AI-content toegevoegd');
    expect(el.getAttribute('title')).toBe('AI-content toegevoegd');
  });

  it('should apply the requested size', () => {
    fixture.componentRef.setInput('size', 'sm');
    fixture.detectChanges();

    expect(pill(fixture.nativeElement).classList).toContain('h-6');
  });

  it('should render projected explanation text next to the icon', () => {
    const hostFixture = TestBed.createComponent(NoticeHost);
    hostFixture.detectChanges();

    expect(hostFixture.nativeElement.textContent).toContain('Uitlegtekst');
    expect(pill(hostFixture.nativeElement).getAttribute('data-variant')).toBe(
      'generated',
    );
  });
});
