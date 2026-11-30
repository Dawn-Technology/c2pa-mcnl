import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SigningWebappFormFeatureDetailComponent } from './signing-webapp-form-feature-detail.component';

describe('SigningWebappFormFeatureDetailComponent', () => {
  let component: SigningWebappFormFeatureDetailComponent;
  let fixture: ComponentFixture<SigningWebappFormFeatureDetailComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SigningWebappFormFeatureDetailComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(SigningWebappFormFeatureDetailComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => {
    // The form model is a module-level signal, shared between tests.
    component.setAiDeclaration('none');
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should default to no AI declaration', () => {
    fixture.detectChanges();

    const checked = fixture.nativeElement.querySelector(
      'input[name="aiDeclaration"]:checked',
    ) as HTMLInputElement | null;

    expect(checked?.value).toBe('none');
  });

  it('should store the selected AI declaration', () => {
    fixture.detectChanges();

    const generated = fixture.nativeElement.querySelector(
      '#ai-declaration-generated',
    ) as HTMLInputElement;
    generated.click();

    expect(component.signingModel().aiDeclaration).toBe('generated');
  });
});
