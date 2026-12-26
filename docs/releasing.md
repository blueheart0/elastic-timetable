# Releasing

[한국어](./releasing.ko.md)

`@blueheart0/elastic-timetable`, `@blueheart0/elastic-timetable-react`, `@blueheart0/elastic-timetable-vue`, `@blueheart0/elastic-timetable-svelte`, and `@blueheart0/elastic-timetable-wc` are always released together at the same version. npm publishing runs only through the manual **Release** workflow ([`.github/workflows/release.yml`](../.github/workflows/release.yml))—pushes, merges, and tags never publish to npm. By contrast, the documentation site, Storybook, and Vue/Svelte demos deploy automatically to GitHub Pages on pushes to `main`.

![CI checks, automatic Pages deploy, and manual npm release pipeline](./images/releasing-pipeline-en.svg)

## Releasing a new version

1. **Sync versions:** Set the same `version` in `packages/core`, `packages/react`, `packages/vue`, `packages/svelte`, and `packages/wc` `package.json` files. While on `0.x`, breaking changes bump the minor version (`0.3.0` → `0.4.0`) and other changes bump patch. Pre-releases such as `0.4.0-beta.1` publish to the `next` dist-tag.
2. **Update changelogs:** Move `[Unreleased]` items in both [`CHANGELOG.md`](../CHANGELOG.md) and [`CHANGELOG.ko.md`](../CHANGELOG.ko.md) into `## [x.y.z] - YYYY-MM-DD` and add the comparison link at the bottom.
3. **Check and merge PR:** Run `pnpm check:release`, open a PR, and squash-merge into `main` once CI passes.
4. **Dry run:** Run Actions → **Release** → **Run workflow** on `main` with `publish` off. This executes lint, typecheck, `pnpm test:coverage`, `pnpm test:bdd`, the Astryx theme sync check (`node scripts/build-astryx-themes.mjs --check`), build, a plain Node ESM `import` check of the `dist` entry points including `./export.js`, `pnpm check:packages`, `npm whoami`, and `pnpm publish --dry-run`.
5. **Publish:** Re-run with `publish` on. After the same checks, all five packages publish with [provenance](https://docs.npmjs.com/generating-provenance-statements), tag `vx.y.z` is pushed, and a GitHub Release is created from `CHANGELOG.md`.

If publishing fails halfway through (for example core succeeded and a wrapper failed), fix the issue and re-run the workflow. `pnpm publish` skips versions already on npm, and the tag and GitHub Release are created only after all five packages succeed.

## Release guard checks

| Check                                      | What it catches                                                                                |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| `pnpm check:release`                       | Version mismatch across the 5 packages, missing changelog section                              |
| `node scripts/check-release.mjs --release` | Missing release date, existing `vx.y.z` tag                                                    |
| `pnpm check:packages`                      | Tarball checks: `publint`, `are-the-types-wrong`, leftover `workspace:` ranges, included files |
| Plain Node ESM `import` + Svelte compile   | `dist` bundles that fail in native Node ESM or Svelte runes compilation                        |

## npm authentication and environment setup

1. **npm account and public access:** Published under personal scope `@blueheart0` with 2FA enabled. All five packages set `publishConfig.access: "public"` and the workflow passes `--access public`.
2. **GitHub environment (`npm`):** Under **Settings → Environments →** `npm`, add `NPM_TOKEN` (granular access token, _Read and write_ permission, 2FA bypass enabled for CI). Optionally add required reviewers for an extra approval gate.
3. **OIDC Trusted Publishing (recommended):** Once packages exist on npm, register this repository and `release.yml` as the [trusted publisher](https://docs.npmjs.com/trusted-publishers) for each package and remove `NPM_TOKEN`.

## Website, Storybook, and demo deployment (GitHub Pages)

- [blueheart0.github.io/elastic-timetable](https://blueheart0.github.io/elastic-timetable/) (`apps/site`, built with Astryx) publishes the landing page and bilingual `docs/*.md` guides with the static Storybook under `/storybook/` and standalone framework demos under `/demos/vue/` and `/demos/svelte/`.
- The **Pages** workflow ([`.github/workflows/pages.yml`](../.github/workflows/pages.yml)) deploys automatically on `main` pushes touching `apps/site/**`, `apps/storybook/**`, `apps/demo-vue/**`, `apps/demo-svelte/**`, `docs/**`, `packages/**`, or `pnpm-lock.yaml` (and supports manual runs).
- One-time setup: **Settings → Pages → Build and deployment → Source: GitHub Actions**. Free GitHub Pages requires a public repository.
- Package README images (`packages/{react,vue,svelte,wc}/README*.md`) use `raw.githubusercontent.com` URLs so they render correctly on npm.
