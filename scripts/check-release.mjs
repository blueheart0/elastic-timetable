// Checks that the repository is ready to release the current version.
//
//   node scripts/check-release.mjs                 everyday check (CI): versions match, both changelogs have a section
//   node scripts/check-release.mjs --release       also: the section is dated (not "unreleased") and the tag is new
//   node scripts/check-release.mjs --notes <file>  write the English changelog section to <file> (release notes)
//
// All five packages are released together, so they must always have the same version, and
// adapter packages must depend on exactly that core version ("workspace:*").
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const release = args.includes("--release");
const notesIndex = args.indexOf("--notes");
const notesFile = notesIndex >= 0 ? args[notesIndex + 1] : undefined;

const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const errors = [];

const core = JSON.parse(read("packages/core/package.json"));
const adapters = ["packages/react", "packages/vue", "packages/svelte", "packages/wc"].map((dir) =>
  JSON.parse(read(`${dir}/package.json`)),
);
const version = core.version;

if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version)) errors.push(`core version "${version}" is not semver`);
for (const pkg of adapters) {
  if (pkg.version !== version) {
    errors.push(`versions differ: ${core.name}@${version}, ${pkg.name}@${pkg.version}`);
  }
  if (pkg.dependencies?.[core.name] !== "workspace:*") {
    errors.push(`${pkg.name} must depend on ${core.name} with "workspace:*" (published as the exact same version)`);
  }
}

const escaped = version.replaceAll(".", "\\.");
const heading = new RegExp(`^## \\[${escaped}\\] - (.+)$`, "m");
for (const file of ["CHANGELOG.md", "CHANGELOG.ko.md"]) {
  const match = read(file).match(heading);
  if (!match) {
    errors.push(`${file} has no "## [${version}] - <date>" section`);
  } else if (release && !/^\d{4}-\d{2}-\d{2}$/.test(match[1].trim())) {
    errors.push(`${file}: set the release date of ${version} (found "${match[1].trim()}", expected YYYY-MM-DD)`);
  }
}

if (release) {
  const tag = `v${version}`;
  const tags = execFileSync("git", ["tag", "--list", tag], { cwd: root, encoding: "utf8" }).trim();
  if (tags) errors.push(`tag ${tag} already exists: bump the version first`);
}

if (errors.length) {
  for (const error of errors) console.error(`✗ ${error}`);
  process.exit(1);
}

if (notesFile) {
  const changelog = read("CHANGELOG.md");
  const start = changelog.search(heading);
  if (start >= 0) {
    const rest = changelog.slice(start).split("\n").slice(1).join("\n");
    const end = rest.search(/^## \[|^\[[^\]]+\]: /m);
    fs.writeFileSync(notesFile, `${(end >= 0 ? rest.slice(0, end) : rest).trim()}\n`);
  }
}

console.log(`Release check passed for ${version} (5 packages)${release ? " (ready to publish)" : ""}`);
