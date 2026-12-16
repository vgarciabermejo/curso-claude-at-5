#!/usr/bin/env bash
# Hook PreToolUse (Bash): si el comando lanza el script de seed, pide confirmación al usuario.
# El seed borra todos los vendehumos y reinicia sus ids, por eso no debe ejecutarse sin avisar.
# Detecta: npm run seed, npm run-script seed, yarn/pnpm/bun seed|run seed y node scripts/seed.js.

input="$(cat)"

# Solo analizamos el comando (con jq si existe; si no, el JSON completo)
if command -v jq >/dev/null 2>&1; then
  target="$(printf '%s' "$input" | jq -r '.tool_input.command // empty' 2>/dev/null)"
else
  target="$input"
fi

regex='((npm|pnpm|yarn|bun)[[:space:]]+((run|run-script)[[:space:]]+)?seed([^A-Za-z0-9_:-]|$))|(node[[:space:]]+([^[:space:]]*[/\\])?scripts[/\\]seed\.js)'

if printf '%s' "$target" | grep -Eq "$regex"; then
  cat <<'JSON'
{
  "hookSpecificOutput": {
    "hookEventName": "PreToolUse",
    "permissionDecision": "ask",
    "permissionDecisionReason": "El seed borra todos los vendehumos existentes y reinicia sus ids (no toca usuarios). ¿Quieres ejecutarlo?"
  }
}
JSON
fi

exit 0
