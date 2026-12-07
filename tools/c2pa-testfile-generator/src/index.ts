/**
 * C2PA Test File Generator CLI - Entry Point
 *
 * Generates C2PA-signed test files for manual testing in the verify webapp.
 */

// polyfill for x509
// See: https://github.com/PeculiarVentures/x509#%EF%B8%8F-reflect-polyfill-required
import '@abraham/reflection';

import { setupCLI } from './lib/commands';

const program = setupCLI();
program.parseAsync(process.argv).catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
