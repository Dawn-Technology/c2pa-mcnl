# verify-webapp-validate-data-access

> This library was generated with [Nx](https://nx.dev).

Holds the `VerifyStore` (state of the file being verified) and the logic that derives labels from its C2PA manifests.

## AI labelling

The verify webapp labels AI use with the [EU icons for labelling AI-generated content](https://digital-strategy.ec.europa.eu/en/policies/eu-icons-labelling-ai-generated-content) (AI Act art. 50). The logic lives in [`src/lib/ai-involvement.ts`](src/lib/ai-involvement.ts), the icons in the `verify-webapp-shared-ui-ai-badge` library. The user-facing explanation is on the about page (`/about#ai-labels`). Keep that page in sync when changing the rules below.

Two kinds of input are distinguished:

- **Recorded**: what the creating or editing software recorded on its actions.
- **Declared**: an explicit statement by a signer that the asset is AI, see [Signer declarations](#signer-declarations).

### Labels

| `AiInvolvement` | EU icon        | Meaning                                                                  |
| --------------- | -------------- | ------------------------------------------------------------------------ |
| `generated`     | "AI GENERATED" | Fully AI-generated: no human-made content apart from prompting           |
| `modified`      | "AI MODIFIED"  | Existing content partially modified with AI, or AI content added to it   |
| `involved`      | "AI" (basic)   | AI is recorded somewhere in the store, but not reachable via ingredients |

### Input: what the software recorded

We only use what the software recorded, via the IPTC `digitalSourceType` on the manifest's actions:

| `digitalSourceType`                                                | Recorded as |
| ------------------------------------------------------------------ | ----------- |
| `trainedAlgorithmicMedia`, `c2pa.trainedAlgorithmicData`           | `generated` |
| `compositeWithTrainedAlgorithmicMedia`                             | `modified`  |
| anything else (incl. `algorithmicallyEnhanced`, e.g. AI denoising) | no AI label |

`algorithmicallyEnhanced` is deliberately not labelled: it covers minor corrections, which the AI Act also exempts as "assistive function for standard editing".

### Rules: following the ingredient chain

Ingredients are resolved to their manifests (`activeManifest`, or `c2pa_manifest` for v1/v2 ingredients) and evaluated recursively. Their `relationship` determines how they count:

- `parentOf`: the asset that this version edits. It stays part of the result.
- `componentOf`: something placed into the result. It is part of the result.
- `inputTo`: only an input to an AI model (e.g. a reference photo). Treated like prompting, so it does not count as human-made content in the result.

A manifest is `generated` when it is an AI creation (recorded `generated`, or a `parentOf` that is `generated`) **and** no non-AI content ends up in the result. Non-AI content is any `parentOf` or `componentOf` that is not itself `generated`, including ingredients without a resolvable manifest (unknown origin). Otherwise, any AI in the manifest or its ingredients makes it `modified`.

| Scenario                                                                      | Result      |
| ----------------------------------------------------------------------------- | ----------- |
| AI creation                                                                   | `generated` |
| AI creation, then cropped / re-signed (any number of `parentOf`s)             | `generated` |
| AI creation, then AI inpainting                                               | `generated` |
| New image generated from a reference photo (`inputTo`)                        | `generated` |
| Photo edited with generative fill, even if recorded `trainedAlgorithmicMedia` | `modified`  |
| AI creation with a photo placed into it (`componentOf`)                       | `modified`  |
| Photo with an AI-generated element placed into it                             | `modified`  |

This errs towards `modified`: wrongly labelling a real photo as fully AI-generated is worse than the reverse, and both still show an AI label.

### Signer declarations

A signer can declare that an asset is AI, regardless of what earlier versions recorded, e.g. after an editorial check found an image to be a deepfake. The signing webapp adds this via its "AI-verklaring" option (`createAiDeclarationAction` in `signing-webapp-form-feature-detail`).

A declaration is a `c2pa.edited.metadata` action (only metadata changed, not the content) with an AI `digitalSourceType`, in a new version that has the previous one as `parentOf`:

```jsonc
{
  "action": "c2pa.edited.metadata",
  "digitalSourceType": "http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia",
  "parameters": { "description": "Declared by the signer: this asset is fully AI-generated." },
}
```

Rules:

- **Only raises.** The declared level is combined with the recorded level and the highest wins (`null` < `modified` < `generated`). A declaration can never lower a label, so re-signing can not launder an AI image.
- **Not downgraded.** Unlike a recorded `trainedAlgorithmicMedia` on top of a photo, a declared `generated` stays `generated`: it describes the asset as a whole, not one edit.
- **Carried forward.** Later versions treat a declared version like any other `parentOf`: a crop stays `generated`, an added photo (`componentOf`) makes it `modified`.
- **Attributed.** `fileAiDeclaration` / `activeManifestAiDeclaration` expose the signer (certificate `O`, else `CN`) and the validation state of the declaring manifest, and the UI shows them. A declaration from an untrusted or invalid manifest still counts (raising is the cautious direction) but is marked as such.

A `c2pa.edited.metadata` action without an AI `digitalSourceType` is not a declaration.

### File vs. version

- **File** (`fileAiInvolvement`, `getFileAiInvolvement`): the active manifest including its whole chain and declarations. Falls back to `involved` if some manifest records or declares AI but cannot be reached through ingredients. `getFileAiDeclarationSource` returns the declaration that raised the label, if any: the one found along the active manifest's chain, never one from an unrelated manifest. For the `involved` fallback it returns the most recent declaration only when declarations are the sole AI evidence, and the UI says that version may not be part of the file.
- **Performance.** Each traversal traces a manifest once and caches the result, so ingredients shared by several versions (or referenced as both `parentOf` and `componentOf`) do not make the work grow exponentially.
- **Validation summary** (`manifestsValidationSummary`): counts only the versions of the file itself (`getVersionChain`: the active manifest and its `parentOf` ancestors). Manifests of placed content (`componentOf`), model inputs and unrelated manifests have their own signers and are not counted.
- **Version** (`manifestAiInvolvement`, `activeManifestAiInvolvement`, `getStepAiInvolvement`): only the AI use recorded or declared by that version itself, so the version history shows _where_ AI was used. A version that only crops or re-signs an AI image has no label of its own. A recorded generation on top of non-AI content is downgraded to `modified`, consistent with the chain rules.

### Limitations

- Labels are only as reliable as what the software recorded or the signer declared. Content is not analysed.
- No label does not mean no AI: tools may not record it, and manifests can be missing or stripped.
- Recorded AI use counts the same regardless of validation state; only declarations show it.
- Old ingredients (v1) have no `inputTo`; tools may have used `parentOf` instead, which yields `modified`.
- Other C2PA viewers do not know the declaration convention. They see a metadata edit with an AI source type, which most of them show as AI use.
- **Known risk: declarations by other tools.** Any `c2pa.edited.metadata` action with an AI `digitalSourceType` is read as a signer's declaration about the whole asset; the signing webapp's own marker (the `Declared by the signer:` description) is not required. The C2PA spec allows a tool to record AI-generated metadata (e.g. an AI-written caption) exactly this way, which would then wrongly label the content as AI. No tool is known to do this yet. If it happens, mark our declarations with a dedicated action parameter (check first that c2pa-ts keeps it when writing and reading) and only accept those.

### Tests

- `ai-involvement.spec.ts`: the rules above, on hand-built manifest stores.
- `version-chain.spec.ts`: which manifests count as versions of the file.
- `ai-involvement.integration.spec.ts`: signs a file with c2pa-ts (with and without a declaration), reads it back and checks the labels. Runs in the Node environment, because jsdom's `File` lacks `arrayBuffer()`.
- Manual testing in the GUI: `nx run c2pa-testfile-generator:ai-labels` generates a test file per scenario, see the [tool README](../../../../tools/c2pa-testfile-generator/README.md).

## Running unit tests

Run `nx run verify-webapp-validate-data-access:vitest:test` to execute the unit tests.

## Running linter

Run `nx lint verify-webapp-validate-data-access` to execute the lint via [ESLint](https://eslint.org/).
