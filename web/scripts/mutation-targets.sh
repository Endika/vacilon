#!/usr/bin/env bash
# Comma-separated logic files a PR must leave without surviving mutants: every changed
# source file plus every source a changed test imports. Run from web/. The UI, the vendored
# phonemizer, the trick and phrase content, workers, the PWA install prompt and the browser audio and microphone
# adapters stay out.
set -euo pipefail
base="$1"

resolve() {
  local p="$1"
  for c in "$p" "$p.ts" "$p/index.ts"; do [ -f "$c" ] && { echo "$c"; return; }; done
}

# A deleted test counts too, through the imports it had on the base branch.
# A moved test does not: relocating it changes nothing about what it kills.
git diff --relative --name-only --find-renames --diff-filter=AMD "$base"...HEAD -- src tests |
  while read -r f; do
    case "$f" in
      tests/*.test.ts)
        { [ -f "$f" ] && cat "$f" || git show "$base:web/$f"; } |
          grep -oE "from '[^']+'" | sed -E "s/from '(.*)'/\1/" |
          while read -r spec; do
            case "$spec" in
              .*) resolve "$(realpath -m --relative-to=. "$(dirname "$f")/$spec")" ;;
            esac
          done
        ;;
      *) [ -f "$f" ] && echo "$f" ;;
    esac
  done |
  grep -E '^src/.*\.ts$' |
  grep -vE '\.d\.ts$|^src/main\.ts$|^src/ui/|^src/vendor/|/ports\.ts$|^src/domain/tricks/content/|^src/domain/followup/content\.ts$|^src/domain/phrases\.ts$|^src/infrastructure/(audio/|brain/worker\.ts$|ear/(vosk|capture)\.ts$|piper/(player|worker|boot|mouth|speaker|effects|client|neural-voice)\.ts$|voice/tts\.ts$|install/install\.ts$|brain/(client|load)\.ts$|ear/support\.ts$)' |
  sort -u | paste -sd, -
