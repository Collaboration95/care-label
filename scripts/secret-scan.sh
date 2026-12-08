#!/usr/bin/env bash
set -euo pipefail

# secret-scan.sh — Scan tracked files, dist/, full git history, and literal
# values from .env.local for leaked secrets.
# macOS (bash 3.2, BSD grep) + Linux (GNU grep) compatible. No deps beyond git/grep.
# Never prints matched secret values — only file paths / targets and pattern names.

REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
cd "$REPO_ROOT"

FOUND=0
HISTORY_TMP=""

cleanup() {
  if [ -n "$HISTORY_TMP" ] && [ -f "$HISTORY_TMP" ]; then
    rm -f "$HISTORY_TMP"
  fi
}
trap cleanup EXIT

report_hit() {
  local target="$1"
  local label="$2"
  printf 'SECRET DETECTED [%s]: %s\n' "$label" "$target" >&2
  FOUND=1
}

# 1. Ensure .env.local is gitignored and not tracked.
if git ls-files --error-unmatch .env.local >/dev/null 2>&1; then
  report_hit ".env.local" "env-local-tracked"
fi
if ! git check-ignore -q .env.local 2>/dev/null; then
  report_hit ".env.local" "env-local-not-gitignored"
fi

# Regex patterns (constructed so this script does not self-match; left-bounded
# so English words like "risk-..." or "task-..." do not trigger false positives).
PAT_OPENAI_PROJ='(^|[^A-Za-z0-9_-])sk-proj-[A-Za-z0-9_-]{20,}'
PAT_OPENAI='(^|[^A-Za-z0-9_-])sk-[A-Za-z0-9_-]{20,}'
PAT_ELEVENLABS_SK='(^|[^A-Za-z0-9_-])sk_[0-9a-fA-F]{40,}'
PAT_ELEVENLABS_XI='(xi[-_]api[-_]key|elevenlabs[-_]?api[-_]?key)["'\'']?[[:space:]]*[:=][[:space:]]*["'\'']?[0-9a-fA-F]{32,}'
PAT_AWS_KEY='(^|[^A-Za-z0-9])(AKIA|ASIA)[0-9A-Z]{16}([^A-Za-z0-9]|$)'
PAT_PRIVATE_KEY='-----BEGIN[[:space:]]+([A-Z0-9]+[[:space:]]+)*PRIVATE[[:space:]]+KEY-----'
PAT_OPENAI_ENV='OPENAI_API_KEY[=][[:space:]]*["'\'']?[^[:space:]"'\''#]+'

scan_file_patterns() {
  local file="$1"
  local skip_env_example="${2:-0}"

  [ -f "$file" ] || return 0

  if grep -IqE -- "$PAT_OPENAI_PROJ" "$file" 2>/dev/null; then
    report_hit "$file" "openai-project-key"
  elif grep -IqE -- "$PAT_OPENAI" "$file" 2>/dev/null; then
    report_hit "$file" "openai-key"
  fi

  if grep -IqE -- "$PAT_ELEVENLABS_SK" "$file" 2>/dev/null; then
    report_hit "$file" "elevenlabs-sk-key"
  fi

  if grep -IqiE -- "$PAT_ELEVENLABS_XI" "$file" 2>/dev/null; then
    report_hit "$file" "elevenlabs-xi-key"
  fi

  if grep -IqE -- "$PAT_AWS_KEY" "$file" 2>/dev/null; then
    report_hit "$file" "aws-access-key"
  fi

  if grep -IqE -- "$PAT_PRIVATE_KEY" "$file" 2>/dev/null; then
    report_hit "$file" "private-key-block"
  fi

  if [ "$skip_env_example" = "1" ] && [ "$file" = ".env.example" ]; then
    :
  else
    if grep -IqE -- "$PAT_OPENAI_ENV" "$file" 2>/dev/null; then
      report_hit "$file" "openai-api-key-assignment"
    fi
  fi
}

# 2. Scan tracked files (git ls-files).
while IFS= read -r file; do
  [ -n "$file" ] || continue
  scan_file_patterns "$file" 1
done < <(git ls-files)

# 3. Scan dist/ build output if present.
if [ -d dist ]; then
  while IFS= read -r file; do
    [ -n "$file" ] || continue
    scan_file_patterns "$file" 0
  done < <(find dist -type f)
fi

# 4. Scan full git history (git log -p --all).
HISTORY_TMP="$(mktemp "${TMPDIR:-/tmp}/care-label-secret-scan.XXXXXX")"
git log -p --all > "$HISTORY_TMP"

if grep -qE -- "$PAT_OPENAI_PROJ" "$HISTORY_TMP" 2>/dev/null; then
  report_hit "git-history (git log -p --all)" "openai-project-key"
elif grep -qE -- "$PAT_OPENAI" "$HISTORY_TMP" 2>/dev/null; then
  report_hit "git-history (git log -p --all)" "openai-key"
fi

if grep -qE -- "$PAT_ELEVENLABS_SK" "$HISTORY_TMP" 2>/dev/null; then
  report_hit "git-history (git log -p --all)" "elevenlabs-sk-key"
fi

if grep -qiE -- "$PAT_ELEVENLABS_XI" "$HISTORY_TMP" 2>/dev/null; then
  report_hit "git-history (git log -p --all)" "elevenlabs-xi-key"
fi

if grep -qE -- "$PAT_AWS_KEY" "$HISTORY_TMP" 2>/dev/null; then
  report_hit "git-history (git log -p --all)" "aws-access-key"
fi

if grep -qE -- "$PAT_PRIVATE_KEY" "$HISTORY_TMP" 2>/dev/null; then
  report_hit "git-history (git log -p --all)" "private-key-block"
fi

if grep -qE -- "$PAT_OPENAI_ENV" "$HISTORY_TMP" 2>/dev/null; then
  report_hit "git-history (git log -p --all)" "openai-api-key-assignment"
fi

# 5. Scan for literal values from .env.local (if present) using fixed-string grep -F.
#    Print ONLY the variable NAME and target path, NEVER the value.
if [ -f .env.local ]; then
  while IFS= read -r raw_line || [ -n "$raw_line" ]; do
    # Strip trailing CR for CRLF files
    line="${raw_line%$'\r'}"
    # Skip leading whitespace
    line="${line#"${line%%[![:space:]]*}"}"
    # Skip empty lines and comments
    case "$line" in
      ""|\#*) continue ;;
    esac
    # Strip optional leading "export "
    case "$line" in
      export\ *)
        line="${line#export }"
        line="${line#"${line%%[![:space:]]*}"}"
        ;;
    esac
    # Must contain '='
    case "$line" in
      *=*) ;;
      *) continue ;;
    esac

    var_name="${line%%=*}"
    var_val="${line#*=}"

    # Trim whitespace around var_name
    var_name="${var_name%"${var_name##*[![:space:]]}"}"
    # Trim leading/trailing whitespace around var_val
    var_val="${var_val#"${var_val%%[![:space:]]*}"}"
    var_val="${var_val%"${var_val##*[![:space:]]}"}"

    # Strip matching surrounding double or single quotes
    case "$var_val" in
      \"*\")
        if [ "${#var_val}" -ge 2 ]; then
          var_val="${var_val#\"}"
          var_val="${var_val%\"}"
        fi
        ;;
      \'*\')
        if [ "${#var_val}" -ge 2 ]; then
          var_val="${var_val#\'}"
          var_val="${var_val%\'}"
        fi
        ;;
    esac

    [ -n "$var_name" ] || continue
    [ -n "$var_val" ] || continue

    while IFS= read -r file; do
      [ -n "$file" ] || continue
      [ -f "$file" ] || continue
      if grep -IFq -- "$var_val" "$file" 2>/dev/null; then
        report_hit "$file" "env-literal:${var_name}"
      fi
    done < <(git ls-files)

    if [ -d dist ]; then
      while IFS= read -r file; do
        [ -n "$file" ] || continue
        if grep -IFq -- "$var_val" "$file" 2>/dev/null; then
          report_hit "$file" "env-literal:${var_name}"
        fi
      done < <(find dist -type f)
    fi

    if grep -Fq -- "$var_val" "$HISTORY_TMP" 2>/dev/null; then
      report_hit "git-history (git log -p --all)" "env-literal:${var_name}"
    fi
  done < .env.local
fi

if [ "$FOUND" -ne 0 ]; then
  exit 1
fi

printf 'secret-scan: clean\n'
