import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { VerifyWebappValidateFeatureAboutComponent } from './verify-webapp-validate-feature-about';

describe('VerifyWebappValidateFeatureAboutComponent', () => {
  let component: VerifyWebappValidateFeatureAboutComponent;
  let fixture: ComponentFixture<VerifyWebappValidateFeatureAboutComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VerifyWebappValidateFeatureAboutComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(
      VerifyWebappValidateFeatureAboutComponent,
    );
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should explain the AI labels at the #ai-labels anchor with all EU icons', () => {
    fixture.detectChanges();

    const section = fixture.nativeElement.querySelector(
      '#ai-labels',
    ) as HTMLElement | null;
    const variants = Array.from(
      section?.querySelectorAll('[data-testid="ai-badge-pill"]') ?? [],
    ).map((badge) => badge.getAttribute('data-variant'));

    expect(section?.textContent).toContain('Hoe bepalen we dit?');
    expect(variants).toEqual(['generated', 'modified', 'involved']);
  });
});
