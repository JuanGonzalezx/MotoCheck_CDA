# Spec — Firmware (placa UNO+WiFi R3) y cómo compilarlo sin errores

## La placa

La **UNO+WiFi R3** trae dos microcontroladores en la misma tarjeta:

- **ATmega328P**, el mismo del Arduino UNO, con lógica de **5 V**. Ejecuta el control de la línea y se programa como **"Arduino Uno"**.
- **ESP8266**, el módulo WiFi. No se usa por ahora: queda para un trabajo futuro, que sería enviar los datos sin el PC.

Los **interruptores DIP 1–8** eligen qué se conecta con qué:

| Modo | DIP en ON | Uso |
|---|---|---|
| **USB ↔ ATmega328P** | **3 y 4** | **El que se usa siempre**: cargar el firmware y conectar el puente |
| ATmega328P ↔ ESP8266 | 1 y 2 | Trabajo futuro (WiFi) |
| USB ↔ ESP8266 (programar) | 5, 6 y 7 | No se usa |

> La tabla está impresa en la placa (GND-GPIO0 / USB+ESP / USB+MCU / MCU+WIFI). Si una carga falla con `not in sync: resp=0x00`, lo primero que hay que revisar son los DIP.

## Cómo trabajamos (Claude escribe, el equipo compila y carga)

1. Claude escribe el código en `firmware/` y lo compila con **arduino-cli**, que es el mismo motor de Arduino IDE 2, con las versiones de esta página.
2. En cada `git push` que toque `firmware/`, **GitHub Actions** lo vuelve a compilar desde cero (pestaña *Actions*).
3. El equipo hace `git pull`, abre el `.ino` en Arduino IDE y lo **sube**. El IDE usa **avrdude** por dentro, así que no hay que correrlo aparte.
4. Lo que solo se puede probar con el hardware se prueba con el sketch de **diagnóstico** y se anota en `docs/bitacora.md`.

> El lenguaje es **C++ de Arduino**.

## Entorno fijado (debe coincidir en Arduino IDE)

| Elemento | Versión | Dónde |
|---|---|---|
| Arduino IDE | 2.3 o superior | — |
| Núcleo **Arduino AVR Boards** | **1.8.8** (viene con el IDE) | *Herramientas → Placa → Gestor de placas* |
| Placa | **Arduino Uno** | *Select other board and port → "uno"* |
| Librería **Servo** | 1.3.0 (incluida) | — |
| Librería **OneWire** (Paul Stoffregen) | **2.3.8** | *Gestor de librerías* |
| Librería **DallasTemperature** (Miles Burton) | **4.0.6** | *Gestor de librerías* |
| Driver USB (Windows) | **CH340 / CH341SER** | Si el puerto no aparece |

Desde la terminal: `./firmware/compilar.sh --instalar` la primera vez y `./firmware/compilar.sh` después. El script compila también la variante con 74HC595.

## Sketches

| Carpeta | Para qué |
|---|---|
| `firmware/motocheck_uno/` | Firmware de la línea: máquina de estados y protocolo serial ([protocolo_serial.md](protocolo_serial.md)) |
| `firmware/motocheck_diagnostico/` | Pruebas por separado: lecturas en vivo, servos, motores, LEDs y buzzer |
| `firmware/prueba_servos_uno/` | Barrido de 0 a 180° de los 2 servos (la prueba más simple) |
| `firmware/copiar_y_pegar/` | Los dos sketches en un solo archivo (pines incluidos), generados por `compilar.sh`, para pegar en Arduino IDE |

**Fuente de los pines:** `motocheck_uno/pines.h`. El diagnóstico tiene una copia idéntica, y `compilar.sh` y la CI fallan si difieren. La explicación eléctrica está en `hardware/conexiones_uno.md`.

**LEDs:** el UNO solo tiene 18 pines libres, así que la señalización usa 3 (A3–A5). En `pines.h`:

- `#define USAR_74HC595 0`: **3 LEDs globales** (verde y rojo con el resultado de la última estación y luego el final; amarillo mientras mide).
- `#define USAR_74HC595 1`: **registro 74HC595** con 8 LEDs, verde y rojo por estación.

## Reglas de código para el ATmega328P

1. **La carpeta se llama igual que el `.ino`.**
2. **Tipos propios (`struct`, `enum`) arriba**, antes de cualquier función.
3. **Sin `Serial.printf`**: no existe en AVR. Además, `sprintf` no imprime `float`. Se usan `Serial.print(valor, decimales)` y los ayudantes `jAbrir`, `jDecimal` y `jCerrar` del firmware.
4. **Ahorrar RAM (solo hay 2 KB):** los textos fijos van con `F("…")` o `PSTR("…")`; nada de `String` en el ciclo principal, y los comandos se leen en un `char buf[40]`.
5. **`int` es de 16 bits** (de −32 768 a 32 767): los tiempos van en `unsigned long`, y `min()`/`max()` se usan con el mismo tipo en ambos lados.
6. **Interrupciones:** variables `volatile`, sin `x++` sobre ellas, y se leen entre `noInterrupts()` / `interrupts()`. El Hall va en **D2 (INT0)**.
7. **La librería Servo usa el Timer1** y apaga el PWM de D9 y D10. Por eso los motores van en **D5 y D6** (Timer0) y los servos en 3, 9, 10 y 11.
8. **Nada de `delay()` largo en `loop()`**: la máquina de estados usa `millis()`.
9. **Lecturas analógicas:** `analogRead` (10 bits) convertida a mV: `lectura × 5000 / 1023`.
10. **D0 y D1 no se tocan**: son el USB serial.

## Errores comunes al cargar

| Mensaje | Solución |
|---|---|
| `not in sync: resp=0x00` / `programmer is not responding` | DIP **3 y 4 en ON**, el resto en OFF; placa **Arduino Uno**; puerto correcto. Si sigue, presionar **MCU RESET** cuando diga "Uploading…" |
| `Acceso denegado` / `unable to open port` | Cerrar el monitor serie y el puente Node.js. **Desconectar los servos al subir**, porque su consumo reinicia la placa y Windows pierde el puerto |
| No aparece el puerto | Instalar el driver CH340 (CH341SER); usar un cable USB **de datos** |
| Hay 3 puertos COM | Desconectar la placa: el COM que desaparece es ella (o el que diga "USB-SERIAL CH340" en el Administrador de dispositivos) |
| Sigue sin sincronizar | Probar con la placa **Arduino Nano** y *Processor → ATmega328P (Old Bootloader)* |
| Los servos tiemblan o la placa se reinicia | Alimentar los servos con el LM2596 (5 V) y unir los GND, no desde el pin 5V del USB |

## Criterios de aceptación del firmware (v0.4: 3 estaciones, 2 bandas)

- **F1.** Al encender: envía `hola` (versión `0.4-uno`) y `config`, queda 30 s en `CALENTANDO` y luego pasa a `ESPERA`.
- **F2.** `START;<placa>` (o el botón de A5) en `ESPERA`, `FIN` o `ERROR` inicia el ciclo E1 → E3. En cualquier otro estado responde `rechazado`.
- **F3.** En cada estación las dos bandas se detienen: por tiempo (`modo_posicion = 0`, tramos `t_e1`…`t_e3`) o por sensor (modos 1 y 2). E2 y E3 despliegan su servo (700 ms), miden, encienden el LED verde o rojo y retiran el servo (700 ms). E1 mide sin servo.
- **F4.** Modos 1 y 2: si el carro no llega en `timeout` ms, todo se apaga, se encienden los LEDs rojos, 5 pitidos y el evento `error`.
- **F5.** `STOP` detiene todo en menos de 100 ms (salvo durante la toma de líneas base, que dura unos 400 ms con ambos brazos en reposo).
- **F6.** Al final: `t_salida` ms de banda, evento `fin` con las 3 pruebas; 1 pitido si aprobó y 3 si no.
- **F7.** `CFG` cambia el parámetro en caliente y responde `cfg`. Al reiniciar, el puente reenvía los umbrales guardados.
