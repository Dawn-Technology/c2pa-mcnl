import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { VerifyWebappSharedUiAiBadge } from './verify-webapp-shared-ui-ai-badge';

@Component({
  imports: [VerifyWebappSharedUiAiBadge],
  template: `
    <lib-verify-webapp-shared-ui-ai-badge>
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

  it('should render the AI label', () => {
    fixture.detectChanges();

    expect(pill(fixture.nativeElement).textContent).toContain('AI');
  });

  it('should expose the label to assistive technology when provided', () => {
    fixture.componentRef.setInput('label', 'AI-content toegevoegd');
    fixture.detectChanges();

    const el = pill(fixture.nativeElement);
    expect(el.getAttribute('role')).toBe('img');
    expect(el.getAttribute('aria-label')).toBe('AI-content toegevoegd');
    expect(el.getAttribute('title')).toBe('AI-content toegevoegd');
    expect(el.getAttribute('aria-hidden')).toBeNull();
  });

  it('should hide the label from assistive technology when no label is provided', () => {
    fixture.detectChanges();

    const el = pill(fixture.nativeElement);
    expect(el.getAttribute('aria-hidden')).toBe('true');
    expect(el.getAttribute('role')).toBeNull();
  });

  it('should render projected explanation text next to the label', () => {
    const hostFixture = TestBed.createComponent(NoticeHost);
    hostFixture.detectChanges();

    expect(hostFixture.nativeElement.textContent).toContain('Uitlegtekst');
    expect(pill(hostFixture.nativeElement)).not.toBeNull();
  });
});
