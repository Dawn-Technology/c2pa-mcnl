import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import {
  AiDeclarationInfo,
  AiInvolvement,
  VerifyStore,
} from '@c2pa-mcnl/verify-webapp/validate/data-access';
import { VerifyWebappValidateUiDetailAiNotice } from './verify-webapp-validate-ui-detail-ai-notice';

const createVerifyStoreStub = () => ({
  fileAiInvolvement: signal<AiInvolvement | null>(null),
  fileAiDeclaration: signal<AiDeclarationInfo | null>(null),
});

describe('VerifyWebappValidateUiDetailAiNotice', () => {
  let fixture: ComponentFixture<VerifyWebappValidateUiDetailAiNotice>;
  let storeStub: ReturnType<typeof createVerifyStoreStub>;

  beforeEach(async () => {
    storeStub = createVerifyStoreStub();

    await TestBed.configureTestingModule({
      imports: [VerifyWebappValidateUiDetailAiNotice],
      providers: [
        provideRouter([]),
        { provide: VerifyStore, useValue: storeStub },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(VerifyWebappValidateUiDetailAiNotice);
    await fixture.whenStable();
  });

  it('should not render the AI notice when no manifest is AI generated', () => {
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector(
        '[data-testid="ai-generated-notice"]',
      ),
    ).toBeNull();
  });

  it.each([
    ['generated', 'volledig met AI gegenereerd'],
    ['modified', 'gedeeltelijk met AI gewijzigd'],
    ['involved', 'AI gebruikt'],
  ] as const)(
    'should render the EU %s notice for the file',
    (aiInvolvement, text) => {
      storeStub.fileAiInvolvement.set(aiInvolvement);
      fixture.detectChanges();

      const notice = fixture.nativeElement.querySelector(
        '[data-testid="ai-generated-notice"]',
      ) as HTMLElement | null;

      expect(
        notice
          ?.querySelector('[data-testid="ai-badge-pill"]')
          ?.getAttribute('data-variant'),
      ).toBe(aiInvolvement);
      expect(notice?.textContent).toContain(text);
      expect(
        notice
          ?.querySelector('[data-testid="ai-labels-explanation-link"]')
          ?.getAttribute('href'),
      ).toBe('/about#ai-labels');
    },
  );

  it('should not mention a declaration when the label follows from the data', () => {
    storeStub.fileAiInvolvement.set('generated');
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('[data-testid="ai-declaration"]'),
    ).toBeNull();
  });

  it.each([
    ['valid', 'Dit label is verklaard door VPRO.'],
    [
      'untrusted',
      'Dit label is verklaard door VPRO (handtekening niet vertrouwd).',
    ],
    ['invalid', 'Dit label is verklaard door VPRO (handtekening ongeldig).'],
  ] as const)(
    'should name the signer of a %s declaration',
    (validationState, text) => {
      storeStub.fileAiInvolvement.set('generated');
      storeStub.fileAiDeclaration.set({
        involvement: 'generated',
        declared: 'generated',
        signer: 'VPRO',
        validationState,
      });
      fixture.detectChanges();

      const declaration = fixture.nativeElement.querySelector(
        '[data-testid="ai-declaration"]',
      ) as HTMLElement | null;

      expect(declaration?.textContent?.replace(/\s+/g, ' ').trim()).toBe(text);
    },
  );

  it('should say an unlinked declaration may not apply to this file', () => {
    storeStub.fileAiInvolvement.set('involved');
    storeStub.fileAiDeclaration.set({
      involvement: 'involved',
      declared: 'generated',
      signer: 'VPRO',
      validationState: 'untrusted',
    });
    fixture.detectChanges();

    const declaration = fixture.nativeElement.querySelector(
      '[data-testid="ai-declaration"]',
    ) as HTMLElement | null;

    expect(declaration?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Dit is gebaseerd op een AI-verklaring van VPRO (handtekening niet vertrouwd), in een versie waarvan niet vast te stellen is of die in dit bestand is verwerkt.',
    );
  });

  it('should not attribute a lower label to a higher declaration', () => {
    storeStub.fileAiInvolvement.set('modified');
    storeStub.fileAiDeclaration.set({
      involvement: 'modified',
      declared: 'generated',
      signer: 'VPRO',
      validationState: 'valid',
    });
    fixture.detectChanges();

    const declaration = fixture.nativeElement.querySelector(
      '[data-testid="ai-declaration"]',
    ) as HTMLElement | null;

    expect(declaration?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'VPRO verklaarde dit bestand als volledig met AI gegenereerd; daarna is er content zonder AI aan toegevoegd.',
    );
  });
});
