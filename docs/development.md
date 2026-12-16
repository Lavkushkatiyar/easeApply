# Development checks

Use the latest Node 22 release. If you use nvm, run `nvm install` and `nvm use` from the repository root.

```sh
npm ci
npm run hooks:install
```

The install command configures the tracked pre-commit hook for this clone. The hook applies Oxlint's automatic fixes to staged JavaScript and TypeScript files and stages the fixes for you. It then checks staged whitespace and runs type checking and unit tests. Fix any lint errors that Oxlint reports as requiring manual changes.

Run `npm run lint:fix` to apply fixes across the project or `npm run check` to run the full checks without editing files.

GitHub Actions runs on pushes and pull requests. It installs locked dependencies, runs `npm run check`, and bundles the extension with `npm run build:bundle`.

Run `npm run build` to package the extension with MiniLM assets, or `npm run test:model` to run the model integration test. Both commands can fetch the model on the first run.
