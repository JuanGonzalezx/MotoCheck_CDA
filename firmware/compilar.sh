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

for s in "${SKETCHES[@]}"; do
  echo "== Compilando $(basename "$s")"
  arduino-cli compile --fqbn "$FQBN" --warnings all "$s"
done

# Variante con 74HC595 (8 LEDs): se compila una copia con USAR_74HC595 = 1
TMP="$(mktemp -d)"
for s in motocheck_uno motocheck_diagnostico; do
  cp -R "$DIR/$s" "$TMP/$s"
  sed -i.bak 's/#define USAR_74HC595 0/#define USAR_74HC595 1/' "$TMP/$s/pines.h" && rm "$TMP/$s/pines.h.bak"
  echo "== Compilando $s (74HC595)"
  arduino-cli compile --fqbn "$FQBN" --warnings all "$TMP/$s"
done
rm -rf "$TMP"
echo "OK: todos los sketches compilan."
