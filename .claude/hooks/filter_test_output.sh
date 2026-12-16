#!/usr/bin/env bash
# Hook PostToolUse (Bash): si el comando lanza los tests, reemplaza la salida que ve el agente
# por una versión reducida: solo los bloques de error (Failed Tests / Failed Suites / Unhandled Errors)
# y el resumen final. Si todo pasa, solo el resumen. Ahorra tokens al no enviar los tests correctos.
#
# Si la salida no parece de Vitest (no hay línea "Test Files"), no toca nada.
# Usa node (ya requerido por el proyecto) para leer y escribir JSON, porque no hay jq en todas las máquinas.

input="$(cat)"

leer_json() {
  printf '%s' "$input" | node -e '
    const d = JSON.parse(require("fs").readFileSync(0, "utf8"))
    const campo = process.argv[1]
    if (campo === "command") {
      process.stdout.write(String((d.tool_input && d.tool_input.command) || ""))
    } else {
      const r = d.tool_response || {}
      process.stdout.write(String(r.stdout || "") + "\n" + String(r.stderr || ""))
    }
  ' "$1" 2>/dev/null
}

comando="$(leer_json command)"

# Solo comandos de tests: npm/pnpm/yarn/bun [run] test, o vitest directamente (sin modo watch)
regex='((npm|pnpm|yarn|bun)[[:space:]]+(run[[:space:]]+)?test([^A-Za-z0-9_:-]|$))|(vitest([^A-Za-z0-9_-]|$))'
printf '%s' "$comando" | grep -Eq "$regex" || exit 0

# Salida sin colores ANSI ni retornos de carro
salida="$(leer_json response | sed -E 's/\x1b\[[0-9;]*[A-Za-z]//g' | tr -d '\r')"

# Si no hay resumen de Vitest, no es una salida que sepamos filtrar
printf '%s\n' "$salida" | grep -Eq '^[[:space:]]*Test Files' || exit 0

filtrada="$(printf '%s\n' "$salida" | awk '
  /Failed (Tests|Suites)|Unhandled (Errors|Rejection)/ { en_error = 1 }
  en_error { print; next }
  /^[[:space:]]*(Test Files|Tests)[[:space:]]/ { resumen = resumen $0 "\n" }
  END { if (!en_error) printf "%s", resumen }
')"

if ! printf '%s\n' "$salida" | grep -Eq 'Failed (Tests|Suites)|Unhandled (Errors|Rejection)'; then
  filtrada="Todos los tests pasan (salida filtrada por hook).
$filtrada"
else
  filtrada="[Salida filtrada por hook: solo bloques de error y resumen]
$filtrada"
fi

printf '%s' "$filtrada" | node -e '
  const texto = require("fs").readFileSync(0, "utf8")
  console.log(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: "PostToolUse",
      updatedToolOutput: { stdout: texto, stderr: "", interrupted: false, isImage: false }
    }
  }))
'

exit 0
