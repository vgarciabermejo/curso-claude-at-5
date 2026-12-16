#!/usr/bin/env bash
# Hook PreToolUse: bloquea la lectura de ficheros .env, .env.development, .env.local...
# Se permiten las plantillas (.env.example, .env.sample, .env.template).
# Lee por stdin el JSON del hook; si hay que bloquear, sale con código 2 y avisa por stderr.

input="$(cat)"

# Solo analizamos tool_input (con jq si existe; si no, el JSON completo)
if command -v jq >/dev/null 2>&1; then
  target="$(printf '%s' "$input" | jq -r '.tool_input | tostring' 2>/dev/null)"
else
  target="$input"
fi

# Quita las plantillas permitidas
target="$(printf '%s' "$target" | sed -E 's/\.env\.(example|sample|template)//g')"

# .env o .env.<sufijo> como nombre de fichero completo (o con comodín)
regex='(^|[^A-Za-z0-9_.-])\.env(\.[A-Za-z0-9_.-]+)?([^A-Za-z0-9_.-]|$)'

if printf '%s' "$target" | grep -Eq "$regex"; then
  echo "Bloqueado: no se permite leer ficheros .env (pueden contener secretos). Usa .env.example como referencia." >&2
  exit 2
fi

exit 0
