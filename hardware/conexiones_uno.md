# Conexiones — Arduino UNO (placa UNO+WiFi, DIP 3 y 4 en ON)

Maqueta actual: **3 estaciones sobre 2 bandas**. Ya no hay sensor Hall ni prueba de rueda. Los pines se definen en `firmware/motocheck_uno/pines.h`. Versión para leer en el celular, con el código: https://claude.ai/artifact/1buR8ht8GYKJEoQg8onQem

| Estación | Sensor | Lo mueve | Banda |
|---|---|---|---|
| E1 · Temperatura (lado izquierdo, fijo) | DS18B20 | — | 1 |
| E2 · Faro (sale por la izquierda, adelante) | Fotocelda | Servo de luz | 1 |
| E3 · Gases (sale por detrás) | MQ-2 | Servo de gases | 2 |
| Salida | Buzzer | — | 2 |

Las bandas se juntan un poco después de la mitad entre E2 y E3, así que se mueven las dos a la vez, cada una con su propio PWM.

## Mapa de pines

| Pin | Va a |
|---|---|
| D0, D1 | **No usar** (USB) |
| D2, D3, D4 | OUT del sensor de posición/presencia de E1, E2 y E3 (PIR HC-SR501 o FC-51) |
| D5 | ENA del L298N → banda 1 |
| D6 | ENB del L298N → banda 2 |
| D7 | DATA del DS18B20 |
| D8 / D11 | LED verde / rojo de E1 |
| D9 | Servo de luz (E2) |
| D10 | Servo de gases (E3) |
| D12 / D13 | LED verde / rojo de E2 |
| A0 | Fotocelda (S o AO) |
| A1 | MQ-2 (AO) |
| A2 / A3 | LED verde / rojo de E3 |
| A4 | Buzzer (+) |
| A5 | Botón de inicio opcional (el otro lado del botón a GND) |

L298N: **IN1 e IN3 a 5V, IN2 e IN4 a GND**, sin jumpers en ENA y ENB. Si una banda gira al revés, se invierten los cables de su motor.

## Resistencias

Con 5 V, **solo los LEDs** necesitan resistencia, siempre que los sensores sean módulos:

- **LEDs:** 330 Ω cada uno (las que ya tienen). Pata larga al pin, pata corta a GND.
- **DS18B20 suelto o en sonda:** 4,7 kΩ entre DATA y 5V. Si es módulo de 3 pines, ya la trae.
- **Fotocelda suelta (2 patas):** divisor 5V → LDR → A0 → 10 kΩ → GND. Si es módulo, ya la trae.
- **MQ-2, PIR, servos, L298N, buzzer y botón:** no necesitan.

## Alimentación (una sola fuente)

Fuente: adaptador universal **Techman AD-2515 (2500 mA) en 9 V**, más el USB del portátil para el Arduino. Los pines no cambian.

1. Perilla en **9** (desenchufado). No usar 9.6, 12 ni 15.
2. Medir la polaridad del jack con el multímetro y marcar el **+**.
3. **+ → borne 12V** del L298N, **− → GND** del L298N. Jumper **5V-EN puesto**.
4. **Borne 5V del L298N** → línea roja solo para el **rojo de los 2 servos**.
5. **5V del Arduino** → otra línea roja: 3 PIR, DS18B20, fotocelda y MQ-2. LEDs y buzzer salen de sus pines.
6. **Tierra común:** GND del L298N + GND del Arduino + tierras de sensores y LEDs, todos unidos.
7. Nunca unir las dos líneas rojas.

Con 9 V los motores reciben unos 7 V: PWM en **180 o menos**. Si los servos tiemblan o el Arduino se reinicia, poner la perilla en 6 y el PWM en 255.

## Sensores de cúpula (PIR)

Los PIR detectan personas en movimiento, no el carro. Por eso la línea **para por tiempo** (`modo_posicion = 0`) con los tramos `t_e1`, `t_e2`, `t_e3` y `t_salida` calibrados. Los PIR siguen leyéndose como sensor de presencia. Con 3 sensores **FC-51** en D2–D4 se usa `modo_posicion = 1` y la parada es por sensor.
