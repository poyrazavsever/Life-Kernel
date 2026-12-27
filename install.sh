#!/bin/sh
# Installs Life Mentor Agent on macOS or Linux, for the user who runs it (no root needed):
#   curl -fsSL https://raw.githubusercontent.com/poyrazavsever/life-mentor-agent/main/install.sh | sh
# Options go to the setup, for example:  ... | sh -s -- --lang tr --restore owner/life-mentor-personal
# Running it again is safe: it keeps your notes, settings, and password.
set -eu

main() {
  dir="${LIFE_MENTOR_DIR:-$HOME/life-mentor}"
  source="${LIFE_MENTOR_SOURCE:-https://github.com/poyrazavsever/life-mentor-agent.git}"
  branch="${LIFE_MENTOR_BRANCH:-main}"

  fail() { echo "$1" >&2; exit 1; }
  command -v git >/dev/null 2>&1 || fail "Git is needed. Install it (macOS: xcode-select --install, Debian or Ubuntu: sudo apt install git) and run this again."
  command -v node >/dev/null 2>&1 && command -v npm >/dev/null 2>&1 || fail "Node.js 22 or newer is needed. Get it from https://nodejs.org and run this again."
  [ "$(node -p 'Number(process.versions.node.split(".")[0]) >= 22')" = true ] || fail "Node.js 22 or newer is needed; this is $(node -v). Get it from https://nodejs.org and run this again."

  if [ -d "$dir/.git" ] && [ -f "$dir/apps/cli/package.json" ]; then
    echo "Using the install in $dir"
  elif [ -e "$dir" ] && [ -n "$(ls -A "$dir")" ]; then
    fail "$dir already holds something else. Name another folder with LIFE_MENTOR_DIR."
  else
    echo "Downloading to $dir"
    git clone --quiet --branch "$branch" --single-branch "$source" "$dir"
  fi
  cd "$dir"
  if [ ! -f apps/mcp/dist/http.js ] || [ ! -d node_modules ]; then
    echo "Building (about a minute)"
    log="$(mktemp)"
    { npm ci --no-audit --no-fund && npm run build; } >"$log" 2>&1 || { tail -n 20 "$log" >&2; rm -f "$log"; fail "The build failed."; }
    rm -f "$log"
  fi
  # Through a pipe the script itself is the input, so the questions are read from the terminal.
  if [ ! -t 0 ] && [ -t 1 ] && (: </dev/tty) 2>/dev/null; then
    node apps/cli/dist/index.js setup --config "$dir/life-mentor.config.json" "$@" </dev/tty
  else
    node apps/cli/dist/index.js setup --config "$dir/life-mentor.config.json" "$@"
  fi
}
main "$@"
