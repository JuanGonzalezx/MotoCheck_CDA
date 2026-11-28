# Conexiones — placa UNO+WiFi R3 (ATmega328P)

> Cambio de hardware: el controlador es la placa **UNO+WiFi R3**. Su lado **ATmega328P** (un Arduino UNO, con lógica de **5 V**) hace el control; el ESP8266 queda libre. **Interruptores DIP: 3 y 4 en ON, los demás en OFF.** Los pines están en `firmware/motocheck_uno/pines.h`.

Al trabajar a 5 V, varias conexiones son **más simples que con el ESP32**: el MQ-2 y el Hall ya no necesitan divisor.

## Alimentación

```
Adaptador 9 V 2 A (o 2×18650 = 7,4 V)
   ├──► L298N  +12V                (motores de banda y rodillo)
   └──► LM2596 ajustado a 5,0 V ──► servos ×4  (rojo de cada servo)
Placa UNO+WiFi ◄── USB del portátil (alimenta la lógica y los sensores, y lleva los datos)
GND COMÚN: GND de la placa + GND del LM2596 + GND del L298N + negativo de la fuente
```

- Los **sensores** (LDR, MQ-2, DS18B20, Hall, IR) se alimentan del **5V de la placa**. Solo el MQ-2 consume unos 150 mA, y el USB lo aguanta.
- Los **servos nunca van al 5V de la placa**: al moverse reinician el ATmega. Para una prueba rápida, un solo servo en el 5V sirve.
- **Ajustar el LM2596 antes de conectar nada:** con solo la entrada de 9 V, girar el tornillo azul hasta que el multímetro marque **5,0–5,1 V** en la salida.

## Mapa de pines

| Elemento | Pin | Conexión |
|---|---|---|
| USB serial (PC) | D0, D1 | **No usar** |
| Sensor Hall A3144 | **D2** | VCC 5V, GND; salida a D2 con **pull-up de 10 kΩ a 5V** (si es módulo KY-003, va directo) |
| Servo 1 (fotocelda) | **D3** | Naranja a D3, rojo a 5V del LM2596, marrón a GND |
| IR 1 (faro) | **D4** | FC-51: VCC 5V, GND, OUT a D4 |
| L298N **ENA** (banda) | **D5** | Quitar el jumper de ENA. IN1 → 5V, IN2 → GND |
| L298N **ENB** (rodillo) | **D6** | Quitar el jumper de ENB. IN3 → 5V, IN4 → GND |
| IR 2 (temperatura) | **D7** | Igual que el IR 1 |
| IR 3 (gases) | **D8** | Igual que el IR 1 |
| Servo 2 (sonda de temperatura) | **D9** | Igual que el servo 1 |
| Servo 3 (MQ-2) | **D10** | Igual que el servo 1 |
| Servo 4 (rodillo) | **D11** | Igual que el servo 1 |
| IR 4 (rueda) | **D12** | Igual que el IR 1 |
| Buzzer | **D13** | Módulo: directo. Buzzer suelto: transistor 2N2222 con 1 kΩ en la base |
| LDR (fotocelda) | **A0** | **Divisor**: 5V → LDR → **A0** → **10 kΩ** → GND |
| MQ-2 AO | **A1** | **Directo** (ya no hace falta divisor); VCC 5V, GND |
| DS18B20 (datos) | **A2** | Rojo 5V, negro GND, amarillo a A2 y **4,7 kΩ entre amarillo y 5V** |
| LEDs (3 pines) | **A3, A4, A5** | Ver la tabla de abajo |

### LEDs: dos opciones (se elige en `pines.h`)

| `USAR_74HC595` | A3 | A4 | A5 | LEDs |
|---|---|---|---|---|
| **0** (por defecto) | LED **verde** | LED **rojo** | LED **amarillo** | Cada uno con su **220 Ω** a GND. El verde y el rojo muestran el resultado de la última estación y luego el final; el amarillo se enciende mientras mide |
| **1** | 74HC595 pin 14 (DS) | pin 11 (SH_CP) | pin 12 (ST_CP) | 8 LEDs, verde y rojo por estación, en las salidas Q0…Q7 (V1 R1 V2 R2 V3 R3 V4 R4), cada uno con 220 Ω. En el 595: pin 16 y pin 10 a 5V, pin 8 y pin 13 a GND |

Los 8 LEDs ya soldados con 220 Ω sirven para cualquiera de las dos opciones. Para la segunda solo falta comprar el **74HC595**, que cuesta unos COP 2.000.

## Requisito de la guía (≥4 entradas, ≥4 salidas)

- **Entradas (5 tipos, 8 señales):** LDR, DS18B20, MQ-2, Hall e IR ×4.
- **Salidas (6 actuadores, más la luz):** motor de la banda, motor del rodillo y servos ×4. Además, LEDs y buzzer, que juntos cuentan como una salida.

## Errores que queman cosas o confunden

- **Servos o motores alimentados desde la placa.** Siempre van con el LM2596 o el L298N, y con los GND unidos.
- **El DS18B20 invertido** se calienta en segundos.
- **Cargar el firmware con los servos conectados**: la placa se reinicia y aparece "Acceso denegado".
- **DIP en otro modo**: el USB habla con el ESP8266 y no con el Arduino.
