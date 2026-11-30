import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DigitalSourceType } from '@dawn-technology/c2pa-ts/manifest';
import {
  aiDeclarationValidationNote,
  VerifyStore,
} from '@c2pa-mcnl/verify-webapp/validate/data-access';
import { VerifyWebappValidateUiFileCard } from '@c2pa-mcnl/verify-webapp/validate/ui/file-card';
import { VerifyWebappSharedUiAiBadge } from '@c2pa-mcnl/verify-webapp/shared/ui/ai-badge';

@Component({
  selector: 'lib-verify-webapp-validate-ui-detail-manifest-info',
  imports: [
    VerifyWebappValidateUiFileCard,
    VerifyWebappSharedUiAiBadge,
    RouterLink,
  ],
  templateUrl: './verify-webapp-validate-ui-detail-manifest-info.html',
  styleUrl: './verify-webapp-validate-ui-detail-manifest-info.css',
})
export class VerifyWebappValidateUiDetailManifestInfo {
  readonly store = inject(VerifyStore);
  protected readonly aiDeclarationValidationNote = aiDeclarationValidationNote;

  isVerifiedState(state: string): boolean {
    return state === 'verified';
  }

  /** Dutch descriptions of the IPTC digital source types. */
  public readonly ReadableDigitalSourceTypes: Record<string, string> = {
    [DigitalSourceType.DigitalCapture]:
      'Vastgelegd met een camera of opnameapparaat',
    [DigitalSourceType.NegativeFilm]: 'Gescand van negatieffilm',
    [DigitalSourceType.PositiveFilm]: 'Gescand van diafilm',
    [DigitalSourceType.Print]: 'Gescand van een afdruk',
    [DigitalSourceType.MinorHumanEdits]:
      'Opname met kleine bewerkingen door een mens',
    [DigitalSourceType.CompositeCapture]: 'Samengesteld uit meerdere opnames',
    [DigitalSourceType.AlgorithmicallyEnhanced]:
      'Algoritmisch verbeterd, bijvoorbeeld ruisonderdrukking of contrast',
    [DigitalSourceType.DataDrivenMedia]: 'Gegenereerd op basis van data',
    [DigitalSourceType.DigitalArt]: 'Digitaal gemaakt door een mens',
    [DigitalSourceType.VirtualRecording]: 'Opname van een virtuele omgeving',
    [DigitalSourceType.CompositeSynthetic]:
      'Samengesteld met synthetische elementen',
    [DigitalSourceType.TrainedAlgorithmicMedia]:
      'Gemaakt met een getraind AI-model',
    [DigitalSourceType.C2paTrainedAlgorithmicMedia]:
      'Gemaakt met een getraind AI-model',
    [DigitalSourceType.CompositeWithTrainedAlgorithmicMedia]:
      'Samengesteld met content van een getraind AI-model',
    [DigitalSourceType.AlgorithmicMedia]:
      'Gemaakt door een algoritme, zonder getraind AI-model',
    [DigitalSourceType.SoftwareImage]:
      'Door software gemaakt, bijvoorbeeld een schermafbeelding',
  };

  /** Readable source type; unknown types fall back to their last URI segment. */
  readableDigitalSourceType(sourceType: string): string {
    return (
      this.ReadableDigitalSourceTypes[sourceType] ??
      sourceType.split('/').pop() ??
      sourceType
    );
  }

  /** Dutch descriptions of C2PA actions; unknown actions are not in here. */
  public ReadableActions: Partial<Record<string, string>> = {
    'c2pa.addedText':
      '(zichtbare) Tekstuele inhoud is toegevoegd aan het asset, bijvoorbeeld op een tekstlaag of als bijschrift',
    'c2pa.adjustedColor': 'Wijzigingen in toon, verzadiging, enzovoort',
    'c2pa.changedSpeed':
      'Afspelsnelheid van een video- of audiotrack verlaagd of verhoogd',
    'c2pa.color_adjustments': 'Wijzigingen in toon, verzadiging, enzovoort',
    'c2pa.converted': 'Het formaat van het asset is gewijzigd',
    'c2pa.created': 'Het asset is voor het eerst aangemaakt',
    'c2pa.cropped':
      'Delen van de digitale inhoud van het asset zijn bijgesneden',
    'c2pa.deleted':
      'Delen van de digitale inhoud van het asset zijn verwijderd',
    'c2pa.drawing':
      'Wijzigingen aangebracht met tekengereedschappen zoals penselen of gummen',
    'c2pa.dubbed':
      'Wijzigingen aangebracht in audio, meestal één of meerdere tracks van een samengesteld asset',
    'c2pa.edited':
      'Algemene acties die als redactionele transformaties van de inhoud worden beschouwd',
    'c2pa.edited.metadata':
      'Wijzigingen in assetmetadata of een metadata-assertie, maar niet in de digitale inhoud van het asset',
    'c2pa.enhanced':
      'Verbeteringen toegepast zoals ruisonderdrukking, multi-band compressie of verscherping die niet-redactionele transformaties van de inhoud vertegenwoordigen',
    'c2pa.filtered':
      'Wijzigingen in uiterlijk met toegepaste filters, stijlen, enzovoort',
    'c2pa.opened':
      'Een bestaand asset is geopend en wordt ingesteld als parentOf ingredient',
    'c2pa.orientation': 'Wijzigingen in de richting en positie van de inhoud',
    'c2pa.placed':
      'Een of meer componentOf ingredienten toegevoegd/geplaatst in het asset',
    'c2pa.published': 'Asset is vrijgegeven aan een breder publiek',
    'c2pa.redacted': 'Een of meer assertions zijn geredigeerd',
    'c2pa.removed': 'Een componentOf ingredient is verwijderd',
    'c2pa.repackaged':
      'Een conversie van het ene verpakking- of containerformaat naar het andere. Inhoud wordt herverpakt zonder transcodering en wordt beschouwd als een niet-redactionele transformatie van het parentOf ingredient',
    'c2pa.resized':
      'Wijzigingen in de inhoudsafmetingen, bestandsgrootte of beide',
    'c2pa.transcoded':
      'Een conversie van de ene codering naar de andere, inclusief resolutieschaling, bitrate-aanpassing en wijziging van het coderingsformaat, beschouwd als een niet-redactionele transformatie van het parentOf ingredient',
    'c2pa.translated': 'Wijzigingen in de taal van de inhoud',
    'c2pa.trimmed': 'Verwijdering van een tijdsbereik van de inhoud',
    'c2pa.unknown':
      'Er is iets gebeurd, maar de claim_generator kan niet specificeren wat',
    'c2pa.watermarked':
      'Een onzichtbaar watermerk is toegevoegd aan de digitale inhoud voor het creëren van een soft binding',
  };
}
