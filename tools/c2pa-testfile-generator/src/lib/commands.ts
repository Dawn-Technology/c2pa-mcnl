import fs from 'node:fs/promises';
import path from 'node:path';
import { Command } from 'commander';
import {
  ExampleFactory,
  ManifestFactory,
} from '@dawn-technology/c2pa-ts/factory';
import {
  createOutputDirectory,
  header,
  log,
} from '@c2pa-mcnl/shared/utils/cli';
import { AI_LABEL_SCENARIOS } from './ai-label-scenarios';
import { signVersion } from './sign';
import { createTestImage } from './test-image';

interface AiLabelsOptions {
  output?: string;
  input?: string;
}

const MIME_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

/**
 * The base image given with `--input`. Without it, every scenario gets its
 * own generated landscape (`createTestImage`).
 *
 * An input that already has C2PA provenance is rejected: every scenario would
 * build on its manifests, so the labels would no longer match the expected
 * results and the histories would get extra versions.
 */
async function loadBaseImage(input: string): Promise<File> {
  const extension = path.extname(input).toLowerCase();
  const mimeType = MIME_TYPES[extension];
  if (!mimeType) {
    throw new Error(
      `Unsupported input "${input}": use one of ${Object.keys(MIME_TYPES).join(', ')}`,
    );
  }
  const file = new File(
    [new Uint8Array(await fs.readFile(input))],
    path.basename(input),
    {
      type: mimeType,
    },
  );

  const { previousManifest } = await ManifestFactory.build(
    file,
    ExampleFactory.getTestSigner(),
  );
  if (previousManifest) {
    throw new Error(
      `Input "${input}" already contains C2PA provenance: use an image without a C2PA manifest`,
    );
  }
  return file;
}

async function generateAiLabelFiles(options: AiLabelsOptions): Promise<void> {
  header('C2PA test files: AI labels');

  const outputDir = createOutputDirectory(
    'c2pa-testfile-generator',
    options.output,
  );
  const input = options.input ? await loadBaseImage(options.input) : undefined;

  for (const [index, scenario] of AI_LABEL_SCENARIOS.entries()) {
    const extension = !input || input.type === 'image/png' ? 'png' : 'jpg';
    const fileName = `${scenario.name}.${extension}`;
    let file = input
      ? new File([await input.arrayBuffer()], fileName, { type: input.type })
      : createTestImage(fileName, index, AI_LABEL_SCENARIOS.length);
    for (const actions of scenario.versions) {
      file = await signVersion(file, actions);
    }
    await fs.writeFile(
      path.join(outputDir, fileName),
      Buffer.from(await file.arrayBuffer()),
    );

    const { expected } = scenario;
    log(`✔ ${fileName}`, 'green');
    log(`  ${scenario.description}`);
    log(
      `  Expected: file ${expected.file} | versions ${expected.versions}` +
        (expected.declaredBy ? ` | declared by ${expected.declaredBy}` : ''),
      'cyan',
    );
  }

  log(`\nFiles written to ${outputDir}`, 'bright');
  log(
    'Signed with the c2pa-ts test signer, so every signature shows as untrusted.',
    'yellow',
  );
}

export function setupCLI(): Command {
  const program = new Command();

  program
    .name('c2pa-testfile-generator')
    .description('Generate C2PA-signed test files for the verify webapp');

  program
    .command('ai-labels')
    .description(
      'Generate one file per AI labelling scenario (recorded AI use and signer declarations)',
    )
    .option(
      '-o, --output <dir>',
      'Output directory (default: output/c2pa-testfile-generator/<timestamp>)',
    )
    .option(
      '-i, --input <file>',
      'Base image (.png, .jpg); defaults to a generated landscape, in a different colour per scenario',
    )
    .action(generateAiLabelFiles);

  return program;
}
