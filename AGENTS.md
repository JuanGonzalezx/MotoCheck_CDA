# AGENTS.md — MotoCheck Lab (para Codex u otro agente en el PC del laboratorio)

Línea de preinspección de motos **a escala**: un Arduino UNO controla 2 bandas transportadoras y 3 estaciones de prueba. Un puente en Node.js lee el Arduino por USB y lo muestra en un panel web. Proyecto del curso Automatización y Control de Procesos (Universidad de Caldas, 2026-2).

**Lee esto completo antes de ejecutar nada.** Trabajas en el PC de Juan Diego (Windows, probablemente). El hardware ya está armado: tu trabajo es **instalar, compilar, cargar y probar**, no rediseñar.

## Hardware (no cambiar sin que el usuario lo pida)

- Placa **UNO+WiFi R3**: se programa como **Arduino Uno** (`arduino:avr:uno`). Los **interruptores DIP 3 y 4 deben estar en ON** y los demás en OFF.
- 3 estaciones: **E1 temperatura** (DS18B20, fijo), **E2 faro** (fotocelda con servo), **E3 gases** (MQ-2 con servo). Hay 2 bandas (motores TT con L298N), 3 PIR, 6 LEDs y un buzzer.
- Mapa de pines: `firmware/motocheck_uno/pines.h`. Explicación: `hardware/conexiones_uno.md`.
- Alimentación: Arduino por USB; L298N con el adaptador universal en **9 V**; los servos toman 5V del L298N.

## Estructura útil

| Ruta | Qué es |
|---|---|
| `firmware/motocheck_uno/` | Firmware de la línea (v0.4-uno) |
| `firmware/motocheck_diagnostico/` | Sketch para probar cada pieza con comandos de una letra |
| `firmware/prueba_servos_uno/` | Barrido de los 2 servos (D9, D10) |
| `firmware/copiar_y_pegar/` | Los dos primeros en un solo archivo (para el IDE) |
| `software/puente/` | Puente Node.js + panel web (`npm start` / `npm run simular`) |
| `software/puente/herramientas/consola.js` | Envía comandos al Arduino y muestra las respuestas, sin el monitor del IDE |
| `docs/specs/` | Contratos: firmware, protocolo serial, puente, datos |
| `docs/bitacora.md` | Bitácora de pruebas: **agrega aquí lo que hagas** |

## Procedimiento (Windows, PowerShell)

### 1. Herramientas (solo la primera vez)

```powershell
winget install --id ArduinoSA.CLI -e          # arduino-cli
winget install --id OpenJS.NodeJS.LTS -e      # Node.js 20+
# cerrar y abrir PowerShell para que tome el PATH
arduino-cli core update-index
arduino-cli core install arduino:avr@1.8.8
arduino-cli lib install "Servo@1.3.0" "OneWire@2.3.8" "DallasTemperature@4.0.6"
cd software\puente ; npm install ; cd ..\..
```

Si `winget` no existe, descargar arduino-cli de https://arduino.github.io/arduino-cli/latest/installation/ y Node.js LTS de https://nodejs.org.

### 2. Compilar (sin placa conectada)

```powershell
arduino-cli compile --fqbn arduino:avr:uno firmware\prueba_servos_uno
arduino-cli compile --fqbn arduino:avr:uno firmware\motocheck_diagnostico
arduino-cli compile --fqbn arduino:avr:uno firmware\motocheck_uno
```

Las tres deben terminar sin errores (aprox. 18 %, 32 % y 52 % de la memoria de programa). Si alguna falla, **no cambies el código para "arreglarlo" sin entender por qué**: revisa primero las versiones del núcleo y las librerías.

### 3. Encontrar el puerto

```powershell
arduino-cli board list
node software\puente\herramientas\consola.js --puertos
```

El Arduino es el puerto que dice **CH340 / wch / USB-SERIAL**. Si hay varios COM, pide al usuario que desconecte el USB: el que desaparece es la placa.

### 4. Antes de CADA carga, pide al usuario que confirme

1. DIP **3 y 4 en ON**.
2. **Servos desconectados** de la alimentación (o el adaptador de 9 V desenchufado). Si no, la placa se reinicia durante la carga y sale "Acceso denegado".
3. Monitor serie del IDE y `npm start` **cerrados**: solo un programa puede usar el COM.

### 5. Cargar y probar el diagnóstico

```powershell
arduino-cli upload -p COM11 --fqbn arduino:avr:uno firmware\motocheck_diagnostico
node software\puente\herramientas\consola.js COM11 s@4000 s l@4000 z@2000
```

(Cambia `COM11` por el puerto real.) Comandos del diagnóstico:

| Comando | Qué hace | Qué verificar |
|---|---|---|
| `s` | Lecturas cada 300 ms (otra `s` las para) | Temperatura distinta de "sin sensor"; LDR y MQ-2 en mV; PIR E1-E3 |
| `l` | Enciende verde y rojo de E1, E2, E3 | Pregunta al usuario si cada LED prendió |
| `z` | 3 pitidos | Pregunta si sonó |
| `1` / `2` | Servo de luz / gases entre 0° y 90° | Requiere los servos alimentados |
| `a1 45` | Servo de luz a 45° (`a2` = gases) | Para encontrar los ángulos de reposo y de medida |
| `b 160` / `c 160` | Banda 1 / banda 2 con PWM 160 (`b 0`, `c 0` paran) | Que giren hacia la salida; con 9 V no pasar de 180 |
| `x` | Apaga todo | — |

Para mover servos o bandas, pide al usuario que **vuelva a conectar la alimentación** después de la carga.

### 6. Cargar la línea completa

```powershell
arduino-cli upload -p COM11 --fqbn arduino:avr:uno firmware\motocheck_uno
node software\puente\herramientas\consola.js COM11 PING CONFIG LEER
```

Al arrancar responde `{"evt":"hola",...,"version":"0.4-uno"}` y pasa 30 s en `CALENTANDO` (MQ-2). Después:

```powershell
node software\puente\herramientas\consola.js COM11 "START;BUE01@30000"
```

Una inspección completa dura unos 24 s y termina con `{"evt":"fin",...}`. Protocolo completo: `docs/specs/protocolo_serial.md`.

**Calibración** (no hace falta compilar): `CFG;clave=valor`, por ejemplo `CFG;t_e2=2300`. Claves: `t_e1`, `t_e2`, `t_e3`, `t_salida` (ms de banda hasta cada estación), `pwm_banda1`, `pwm_banda2`, `luz_reposo`, `luz_medida`, `gas_reposo`, `gas_medida`, `luz_min`, `temp_min`, `temp_max`, `gas_max`, `modo_posicion`. Los valores se pierden al reiniciar: cuando el usuario esté conforme, **actualiza los valores por defecto en `struct Config` de `firmware/motocheck_uno/motocheck_uno.ino`**, recompila, vuelve a cargar y anótalos en la bitácora.

### 7. Panel web

```powershell
cd software\puente
copy .env.example .env        # editar: SERIAL_PORT=COM11
npm start                     # http://localhost:3000
npm run simular               # sin Arduino, para mostrar el panel
npm test                      # pruebas del software
```

## Errores comunes

| Mensaje | Qué hacer |
|---|---|
| `not in sync: resp=0x00` / `programmer is not responding` | DIP 3 y 4 en ON; placa `arduino:avr:uno`; puerto correcto. Si sigue: presionar el botón rojo MCU RESET justo al empezar la carga |
| `Acceso denegado` / `Access is denied` / `port busy` | Cerrar el monitor serie y `npm start`; servos sin alimentación al cargar |
| Temperatura "sin sensor" o −127 | Cable de datos del DS18B20 en D7; si no es módulo, falta la 4,7 kΩ a 5V |
| Servos tiemblan o la placa se reinicia | Falta tierra común (GND Arduino ↔ GND L298N) o mover el adaptador a 6 V |
| Una banda gira al revés | Invertir los dos cables de ese motor en su borne del L298N |
| Un motor no gira (ni zumba) con `b 160` o `c 160` | Revisar los IN del L298N: deben quedar **IN1 → 5V, IN2 → GND, IN3 → 5V, IN4 → GND**. Si IN1 e IN2 están los dos en 5V, el motor queda frenado; si IN3/IN4 no tienen cable, el motor 2 no responde. ENA → D5 y ENB → D6 sin jumper (si con `b 0` no para, ENA quedó en el pin de 5V del par) |

## Reglas

- **No** subas al repositorio secretos ni números de documento. El `.env` no se sube (está en `.gitignore`).
- Si cambias un pin, cámbialo en `firmware/motocheck_uno/pines.h` y copia el archivo a `firmware/motocheck_diagnostico/pines.h`: deben ser idénticos.
- Los datos que usa el artículo solo cuentan si vienen del Arduino real (`origen` distinto de `simulador`).
- Al terminar cada sesión, agrega en `docs/bitacora.md` la fecha, qué se probó, los resultados (lecturas, tiempos, ángulos) y los problemas. Haz commit con un mensaje claro.
