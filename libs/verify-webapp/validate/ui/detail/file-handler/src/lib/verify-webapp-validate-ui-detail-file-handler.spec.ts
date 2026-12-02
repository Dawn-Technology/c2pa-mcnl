import { ComponentFixture, TestBed } from '@angular/core/testing';
import { VerifyWebappValidateUiDetailFileHandler } from './verify-webapp-validate-ui-detail-file-handler';
import {
  AiDeclarationInfo,
  AiInvolvement,
  ManifestsValidationSummary,
  VerifyStore,
} from '@c2pa-mcnl/verify-webapp/validate/data-access';
import { signal } from '@angular/core';
import { vi } from 'vitest';
import { provideRouter } from '@angular/router';

const createVerifyStoreStub = () => ({
  fileDataUrl: signal<string | null>(null),
  file: signal<File | null>(null),
  fileDate: signal(''),
  fileAiInvolvement: signal<AiInvolvement | null>(null),
  fileAiDeclaration: signal<AiDeclarationInfo | null>(null),
  manifestsValidationSummary: signal<ManifestsValidationSummary | null>(null),
  setFile: vi.fn(),
});

describe('VerifyWebappValidateUiDetailFileHandler', () => {
  let component: VerifyWebappValidateUiDetailFileHandler;
  let fixture: ComponentFixture<VerifyWebappValidateUiDetailFileHandler>;
  let storeStub: ReturnType<typeof createVerifyStoreStub>;

  beforeEach(async () => {
    storeStub = createVerifyStoreStub();

    await TestBed.configureTestingModule({
      imports: [VerifyWebappValidateUiDetailFileHandler],
      providers: [
        provideRouter([]),
        { provide: VerifyStore, useValue: storeStub },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(VerifyWebappValidateUiDetailFileHandler);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render fallback preview text as paragraph when no file preview exists', () => {
    fixture.detectChanges();

    const paragraphs = Array.from(
      fixture.nativeElement.querySelectorAll('p') as NodeListOf<HTMLElement>,
    );

    const fallbackText: HTMLElement | null =
      paragraphs.find((el) =>
        el.textContent?.includes('Geen preview beschikbaar voor dit bestand'),
      ) ?? null;

    expect(fallbackText).not.toBeNull();
  });

  it('should render a video icon card when the selected file is a video', () => {
    storeStub.file.set(new File(['video'], 'clip.mp4', { type: 'video/mp4' }));
    fixture.detectChanges();

    const paragraphs = Array.from(
      fixture.nativeElement.querySelectorAll('p') as NodeListOf<HTMLElement>,
    );

    const fallbackText: HTMLElement | null =
      paragraphs.find((el) =>
        el.textContent?.includes('Geen preview beschikbaar voor dit bestand'),
      ) ?? null;

    const svgIcon = fixture.nativeElement.querySelector('svg');

    expect(fallbackText).toBeNull();
    expect(svgIcon).not.toBeNull();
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

  it('should not render a validation summary without manifests', () => {
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('[data-testid="validation-summary"]'),
    ).toBeNull();
  });

  it('should render a verified summary when all versions are valid', () => {
    storeStub.manifestsValidationSummary.set({
      state: 'valid',
      total: 3,
      valid: 3,
      untrusted: 0,
      invalid: 0,
    });
    fixture.detectChanges();

    const summary = fixture.nativeElement.querySelector(
      '[data-testid="validation-summary"]',
    ) as HTMLElement;

    expect(summary.textContent).toContain('Alle versies geverifieerd');
    expect(summary.textContent).toContain('3 van 3 versies geverifieerd');
    expect(summary.textContent).not.toContain('niet vertrouwd');
  });

  it('should list untrusted and invalid versions in the summary', () => {
    storeStub.manifestsValidationSummary.set({
      state: 'invalid',
      total: 4,
      valid: 2,
      untrusted: 1,
      invalid: 1,
    });
    fixture.detectChanges();

    const summary = fixture.nativeElement.querySelector(
      '[data-testid="validation-summary"]',
    ) as HTMLElement;

    expect(summary.textContent).toContain('Niet alle versies geldig');
    expect(summary.textContent).toContain('2 van 4 versies geverifieerd');
    expect(summary.textContent).toContain('1 niet vertrouwd');
    expect(summary.textContent).toContain('1 ongeldig');
  });
});
