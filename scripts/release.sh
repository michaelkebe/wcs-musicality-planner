#!/usr/bin/env bash
# Release helper: bump the version, run the tests, build, date the CHANGELOG entry,
# commit and tag locally. Pushing is left to the maintainer (see the final hint).
#
#   scripts/release.sh 1.2.3     explicit version
#   scripts/release.sh patch     patch | minor | major bump
#   npm run release -- 1.2.3     same, via npm
set -euo pipefail

cd "$(dirname "$0")/.."

usage() {
  echo "Usage: $0 <version|patch|minor|major>"
  echo "  e.g. $0 1.2.3   $0 patch"
  exit "${1:-1}"
}

VERSION="${1:-}"
case "$VERSION" in
  -h|--help) usage 0 ;;
  '') usage ;;
esac
VERSION="${VERSION#v}"

[ -f CHANGELOG.md ] || { echo "CHANGELOG.md is missing." >&2; exit 1; }
grep -q '^## \[Unreleased\]' CHANGELOG.md || {
  echo "CHANGELOG.md has no '## [Unreleased]' heading." >&2; exit 1;
}
[ -z "$(git status --porcelain)" ] || { echo "Uncommitted changes. Commit or stash them first." >&2; exit 1; }

warn_failed() {
  echo "Release aborted. package.json / package-lock.json / CHANGELOG.md may be modified;" >&2
  echo "reset them with: git checkout -- package.json package-lock.json CHANGELOG.md" >&2
}
trap 'status=$?; [ "$status" -eq 0 ] || warn_failed' EXIT

npm version "$VERSION" --no-git-tag-version >/dev/null

NEW=$(node -p "require('./package.json').version")
LOCK=$(node -p "require('./package-lock.json').version")
[ "$NEW" = "$LOCK" ] || { echo "Version mismatch: package.json $NEW != package-lock.json $LOCK" >&2; exit 1; }
git rev-parse -q --verify "refs/tags/v$NEW" >/dev/null && { echo "Tag v$NEW already exists." >&2; exit 1; }

# Must pass before anything is committed (see AGENTS.md).
npm test
npm run test:ui
# Build after the bump so the stamped version is the new one.
npm run build

# Turns '## [Unreleased]' into a fresh Unreleased section plus a dated release
# heading; entries already written under Unreleased become this release's notes.
TODAY=$(date +%F)
awk -v rel="## [$NEW] - $TODAY" '
  skip && /^$/ { skip = 0; next }
  { skip = 0; print }
  /^## \[Unreleased\]/ && !done { print ""; print rel; print ""; done = 1; skip = 1 }
' CHANGELOG.md > CHANGELOG.md.tmp
mv CHANGELOG.md.tmp CHANGELOG.md

git add package.json package-lock.json CHANGELOG.md
git commit -m "release: v$NEW"
git tag "v$NEW"

echo
echo "Done: v$NEW committed and tagged."
echo "Push with: git push && git push origin v$NEW"
