# ApplyEase V1 field recognition

Use Node 22 as specified in the repository’s .nvmrc file. From the project root on Linux, run

```sh
ONNXRUNTIME_NODE_INSTALL_CUDA=skip npm ci
npm test
npm run test:model
npm run typecheck
npm run build
```

The first model test or build downloads the INT8 [MiniLM model](https://huggingface.co/Xenova/all-MiniLM-L6-v2) and tokenizer, verifies SHA-256 hashes and caches them under `node_modules/.cache/applyease`. The build embeds all aliases and bundles the model, index and WASM runtime into `dist`. Load that directory unpacked or reload ApplyEase in `chrome://extensions`. Refresh existing form tabs after reloading.

## What Autofill does

1. Normalize labels and look up aliases. Section headings distinguish education and employment dates.
2. For eligible unanswered questions, load MiniLM in the sidebar. Each field keeps its best alias score. Accept the winner at 0.40 or higher with a lead of at least 0.08 over the next distinct field.
3. Recheck the form and fill available profile values. Existing answers stay untouched. If model loading fails, exact matching still runs. Review before submitting.

No network inference is required. The profile has no explicit current employer, current title or total experience values, so these keys can be recognized but remain blank.

## Evaluation

`npm test` checks aliases, routing and score boundaries. `npm run test:model` reports exact and fallback results on the original 30 supported labels. Skips count as misses. It requires at least 28 correct and zero wrong accepted fields. This measures recognition on a small, familiar set. It does not estimate false positives on unsupported questions or whether websites accept filled values.
