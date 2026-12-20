#!/bin/zsh
set -eu
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS:$PATH"
if ! command -v codex >/dev/null || ! command -v node >/dev/null || ! node -e 'process.exit(Number(process.versions.node.split(".")[0])>=22?0:1)'; then
  echo 'Для подключения нужны Node.js 22 или новее и Codex CLI с поддержкой изолированных инструментов.'
  exit 1
fi
echo 'Оставьте это окно открытым. При выборе Codex подтвердите подключение на Mac.'
if [[ "${1:-}" == "--preview" ]]; then
  exec node server.mjs --preview --open
fi
exec node server.mjs --open
