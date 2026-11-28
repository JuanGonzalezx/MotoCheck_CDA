#!/usr/bin/env bash
# Compila todos los sketches con las mismas versiones que usa Arduino IDE
# (ver docs/specs/firmware.md). Lo usan el equipo y la CI de GitHub.
#   ./firmware/compilar.sh            compila
#   ./firmware/compilar.sh --instalar  instala núcleo y librerías fijadas y compila
set -euo pipefail

FQBN="arduino:avr:uno"   # placa UNO+WiFi R3: el lado ATmega328P se programa como Arduino Uno
NUCLEO="arduino:avr@1.8.8"
LIBRERIAS=("Servo@1.3.0" "OneWire@2.3.8" "DallasTemperature@4.0.6")

DIR="$(cd "$(dirname "$0")" && pwd)"
SKETCHES=("$DIR/motocheck_uno" "$DIR/motocheck_diagnostico" "$DIR/prueba_servos_uno")

if [[ "${1:-}" == "--instalar" ]]; then
  arduino-cli core update-index
  arduino-cli core install "$NUCLEO"
  arduino-cli lib install "${LIBRERIAS[@]}"
fi

# El mapa de pines debe ser idéntico en todos los sketches que lo usan
if ! cmp -s "$DIR/motocheck_uno/pines.h" "$DIR/motocheck_diagnostico/pines.h"; then
  echo "ERROR: motocheck_diagnostico/pines.h difiere de motocheck_uno/pines.h. Cópielo de nuevo." >&2
  exit 1
fi

# Versiones de un solo archivo (pines.h pegado dentro) para copiar y pegar en Arduino IDE
for s in motocheck_uno motocheck_diagnostico; do
  mkdir -p "$DIR/copiar_y_pegar/$s"
  python3 - "$DIR/$s/$s.ino" "$DIR/$s/pines.h" "$DIR/copiar_y_pegar/$s/$s.ino" <<'PY'
import sys
ino, pines, salida = sys.argv[1:4]
p = open(pines, encoding="utf8").read().replace("#pragma once\n", "").replace("#include <Arduino.h>\n", "")
s = open(ino, encoding="utf8").read().replace('#include "pines.h"\n', "// ---------- Mapa de pines (copia de pines.h) ----------\n" + p.strip() + "\n")
open(salida, "w", encoding="utf8").write("// GENERADO por firmware/compilar.sh: no editar aquí; editar el sketch y pines.h.\n" + s)
PY
  SKETCHES+=("$DIR/copiar_y_pegar/$s")
done

for s in "${SKETCHES[@]}"; do
  echo "== Compilando $(basename "$s")"
  arduino-cli compile --fqbn "$FQBN" --warnings all "$s"
done

echo "OK: todos los sketches compilan."
