# C2PA Test File Generator CLI

CLI tool for generating C2PA-signed test files to test the verify webapp by hand.

## CLI Usage

### AI labelling scenarios

Generate one file per AI labelling scenario:

```bash
nx run c2pa-testfile-generator:ai-labels
```

Files are written to `output/c2pa-testfile-generator/<timestamp>/` (ignored by git). Options:

```bash
# Custom output directory
nx run c2pa-testfile-generator:ai-labels -- --output ./my-testfiles

# Use your own base image (.png, .jpg) instead of the generated landscape
nx run c2pa-testfile-generator:ai-labels -- --input ./photo.jpg
```

Then start the verify webapp (`nx serve verify-webapp`) and drop the files in.

| File                                           | Versions                            | Expected file label | Expected version history        |
| ---------------------------------------------- | ----------------------------------- | ------------------- | ------------------------------- |
| `1-geen-ai`                                    | signed                              | no label            | –                               |
| `2-ai-gegenereerd`                             | AI creation                         | AI GENERATED        | AI GENERATED                    |
| `3-ai-gegenereerd-daarna-bijgesneden`          | AI creation → cropped               | AI GENERATED        | AI GENERATED → –                |
| `4-generative-fill-op-foto`                    | photo → generative fill             | AI MODIFIED         | – → AI MODIFIED                 |
| `5-foto-met-verklaring-volledig-ai`            | photo → declared fully AI           | AI GENERATED        | – → AI GENERATED (declared)     |
| `6-foto-met-verklaring-gedeeltelijk-ai`        | photo → declared partially AI       | AI MODIFIED         | – → AI MODIFIED (declared)      |
| `7-ai-gegenereerd-met-verklaring-gedeeltelijk` | AI creation → declared partially AI | AI GENERATED        | AI GENERATED → AI MODIFIED      |
| `8-verklaring-volledig-ai-daarna-bijgesneden`  | photo → declared fully AI → cropped | AI GENERATED        | – → AI GENERATED (declared) → – |

Files 5, 6 and 8 also name the signer of the declaration. File 7 shows that a declaration can not lower a label. The rules behind these labels are described in the [verify-webapp-validate-data-access README](../../libs/verify-webapp/validate/data-access/README.md#ai-labelling).

### How the files are made

- **Signer:** every version is signed with the c2pa-ts test signer (`ExampleFactory.getTestSigner()`, organisation "My Company"). It is not on any trust list, so all signatures show as untrusted.
- **Creation vs. edit:** a version whose first action is `c2pa.created` is recorded as a new creation, the way an AI generator would record it: no ingredient. Every other version is recorded as an edit, the way the signing webapp does it: `c2pa.opened` with the previous file as `parentOf` ingredient.
- **"Photo":** a signed version without AI actions. These are not real camera files.
- **Default image:** without `--input`, every scenario gets a generated landscape (480×320 PNG, `src/lib/test-image.ts`) in its own colour, so the files are easy to tell apart in the verify webapp.
- **Input without C2PA:** an `--input` that already has a C2PA manifest is rejected, because every scenario would build on it and the expected labels would no longer hold.
- **Thumbnails:** the base image itself is embedded as thumbnail, so a large `--input` gives large files.

The scenarios and their expected results live in [`src/lib/ai-label-scenarios.ts`](src/lib/ai-label-scenarios.ts). Keep them in sync with the labelling rules.

### Help

```bash
nx run c2pa-testfile-generator:help
```

## Build notes

The build bundles third-party dependencies (`thirdParty: true`), because plain Node can not import some of c2pa-ts's CommonJS dependencies (such as `exifr`) as ESM. The esbuild banner defines `require` for bundled CommonJS code.
