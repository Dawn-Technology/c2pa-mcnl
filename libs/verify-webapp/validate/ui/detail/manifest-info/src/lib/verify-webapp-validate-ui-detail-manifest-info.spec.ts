import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { VerifyWebappValidateUiDetailManifestInfo } from './verify-webapp-validate-ui-detail-manifest-info';

describe('VerifyWebappValidateUiDetailManifestInfo', () => {
  let component: VerifyWebappValidateUiDetailManifestInfo;
  let fixture: ComponentFixture<VerifyWebappValidateUiDetailManifestInfo>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VerifyWebappValidateUiDetailManifestInfo],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(VerifyWebappValidateUiDetailManifestInfo);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should describe digital source types in Dutch, with a fallback', () => {
    expect(
      component.readableDigitalSourceType(
        'http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia',
      ),
    ).toBe('Gemaakt met een getraind AI-model');
    expect(
      component.readableDigitalSourceType(
        'http://cv.iptc.org/newscodes/digitalsourcetype/somethingNew',
      ),
    ).toBe('somethingNew');
  });

  it('should only treat verified state as verified', () => {
    expect(component.isVerifiedState('verified')).toBe(true);
    expect(component.isVerifiedState('invalid')).toBe(false);
  });
});
