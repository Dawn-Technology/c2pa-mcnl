import '@angular/compiler';
import '@analogjs/vitest-angular/setup-snapshots';
import { setupTestBed } from '@analogjs/vitest-angular/setup-testbed';

// polyfill for x509
// See: https://github.com/PeculiarVentures/x509#%EF%B8%8F-reflect-polyfill-required
import '@abraham/reflection';

setupTestBed();

// jsdom has no ResizeObserver; the form uses it to measure the sticky footer.
globalThis.ResizeObserver ??= class {
  observe(): void {
    // no-op in tests
  }
  unobserve(): void {
    // no-op in tests
  }
  disconnect(): void {
    // no-op in tests
  }
};
