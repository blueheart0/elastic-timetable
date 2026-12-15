# Releasing

[한국어](./releasing.ko.md)

`@blueheart0/elastic-timetable` and `@blueheart0/elastic-timetable-react` are released together and always have the same version.
Publishing is done only by the **Release** workflow ([`.github/workflows/release.yml`](../.github/workflows/release.yml)),
and that workflow runs only when a maintainer starts it by hand. Nothing is published on push, merge or tag.

## One-time setup

1. **npm account.** The packages are published under the personal scope `@blueheart0`, which belongs to the npm user
   `blueheart0`. No organization is needed: sign up on npmjs.com with that user name and turn on 2FA. A scoped package
   is private by default, so both `package.json` files set `publishConfig.access: "public"` and the workflow passes
   `--access public`; the first publish therefore creates public packages.
2. **Token.** Create a granular access token on npmjs.com with _Read and write_ permission for packages. The packages
   do not exist before the first release, so choose _All packages_ (you can narrow it to the two packages afterwards).
   Turn on 2FA bypass, as CI cannot type a one-time password.
3. **GitHub environment.** In the repository: Settings → Environments → `npm` (the first run creates it, or create it
   by hand) → add the secret `NPM_TOKEN` with that token. Optionally add yourself as a required reviewer so every run
   waits for one more click before it starts.

After the first release the packages exist on npm, and you can switch to
[trusted publishing](https://docs.npmjs.com/trusted-publishers) (OIDC, no long-lived token): add this repository and
`release.yml` as the trusted publisher of each package, then delete the token.

## Releasing a version

1. **Version.** Set the same `version` in `packages/core/package.json` and `packages/react/package.json`.
   While the version is 0.x, breaking changes go into a minor version (0.1.0 → 0.2.0) and everything else into a patch
   version. A pre-release such as `0.2.0-beta.1` is published under the npm dist-tag `next`.
2. **Changelog.** In both [`CHANGELOG.md`](../CHANGELOG.md) and [`CHANGELOG.ko.md`](../CHANGELOG.ko.md), move the
   entries under `[Unreleased]` into a new `## [x.y.z] - YYYY-MM-DD` section with today's date, and add the link at the
   bottom.
3. Run `pnpm check:release` (versions and changelogs) and open a pull request. Merge it into `main` when CI passes.
4. **Dry run.** Actions → Release → Run workflow on `main` with _publish_ off. It runs every check (lint, types,
   tests, build, packed-package checks), checks `NPM_TOKEN` with `npm whoami` (the log shows the npm user), and runs
   `pnpm publish --dry-run`. A warning says if something would still block a real release.
5. **Publish.** Run it again with _publish_ on. It runs the same checks, publishes both packages with
   [provenance](https://docs.npmjs.com/generating-provenance-statements), pushes the tag `vx.y.z` and creates a GitHub
   release whose notes are the version's section of `CHANGELOG.md`.

If publishing fails halfway (for example core is published but react is not), fix the cause and run the workflow again:
`pnpm publish` skips versions that are already on npm. The tag and GitHub release are only created after both packages
are published.

## Checks that guard a release

| Check                                      | What it catches                                                               |
| ------------------------------------------ | ----------------------------------------------------------------------------- |
| `pnpm check:release`                       | the two versions differ, a changelog has no section for the version           |
| `node scripts/check-release.mjs --release` | also: the section has no date yet, the tag `vx.y.z` already exists            |
| `pnpm check:packages`                      | the packed tarballs: publint, are-the-types-wrong, `workspace:` ranges, files |
| Node ESM import of `dist`                  | published files that a bundler would load but plain Node would not            |

## Website (GitHub Pages)

The website at <https://blueheart0.github.io/elastic-timetable/> is the landing page and every `docs/*.md` page in
English and Korean (`apps/site`, built with [Astryx](https://github.com/facebook/astryx) components), with the
Storybook under `/storybook/`. The **Pages** workflow ([`.github/workflows/pages.yml`](../.github/workflows/pages.yml))
builds and deploys both on every push to `main` that changes the site, the docs, the packages or the Storybook, and by
hand from the Actions tab. It needs **Settings → Pages → Build and deployment → Source: GitHub Actions** once; GitHub
Pages on a free plan needs a public repository.

The README images in `docs/images/` are screenshots of the site's live example. The package READMEs link them by
their `raw.githubusercontent.com` URL so that they also show on npm.
