#!/usr/bin/env bash
# Design Intelligence one-line installer.
#   curl -fsSL https://raw.githubusercontent.com/ossamamehmood/Design-Intelligence/main/scripts/install.sh | bash
# Clones (or updates) DI into ~/.design-intelligence, installs dependencies, links DI's skill packs into
# the skill folders of the agents it finds, and registers the MCP server with Claude Code when present.
# Re-run any time to update. Set DI_HOME to install somewhere else.
set -euo pipefail

DI_HOME="${DI_HOME:-$HOME/.design-intelligence}"
REPO="https://github.com/ossamamehmood/Design-Intelligence.git"

say() { printf '\033[1;35m[DI]\033[0m %s\n' "$*"; }
need() { command -v "$1" >/dev/null 2>&1 || { echo "DI needs $1. Install it and run again." >&2; exit 1; }; }

need git
need node
node -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit(a>22||(a===22&&b>=12)?0:1)' \
  || { echo "DI needs Node.js 22.12 or newer (you have $(node -v))." >&2; exit 1; }

if [ -d "$DI_HOME/.git" ]; then
  say "Updating $DI_HOME"
  git -C "$DI_HOME" pull --ff-only --quiet
else
  say "Installing into $DI_HOME"
  git clone --depth 1 --quiet "$REPO" "$DI_HOME"
fi

say "Installing dependencies"
(cd "$DI_HOME" && npm install --silent --no-fund --no-audit)

# Link DI's own packs into every agent skill folder that exists (Claude Code, Codex, Gemini, generic).
for dir in "$HOME/.claude/skills" "$HOME/.codex/skills" "$HOME/.gemini/skills" "$HOME/.agents/skills"; do
  [ -d "$(dirname "$dir")" ] || continue
  mkdir -p "$dir"
  for pack in "$DI_HOME"/skills/*/; do
    name="$(basename "$pack")"
    ln -sfn "$pack" "$dir/$name"
  done
  say "Linked $(ls "$DI_HOME/skills" | wc -l | tr -d ' ') DI skill packs into $dir"
done

if command -v claude >/dev/null 2>&1; then
  claude mcp add design-intelligence --scope user -- npx --yes tsx "$DI_HOME/src/mcp.ts" >/dev/null 2>&1 \
    && say "Registered the DI MCP server with Claude Code" \
    || say "Claude Code found; MCP already registered or needs: claude mcp add design-intelligence -- npx tsx $DI_HOME/src/mcp.ts"
fi

say "Done. Try:  cd $DI_HOME && npx tsx src/cli.ts \"landing page for a coffee roaster, warm, editorial\""
say "Other AI clients:  npx tsx $DI_HOME/src/cli.ts connect <cursor|vscode|windsurf|codex|gemini-cli|...>"
