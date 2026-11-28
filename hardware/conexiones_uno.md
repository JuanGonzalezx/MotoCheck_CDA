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

## Alimentación

Los pines no cambian; solo se reparte la corriente:

- **Fuente externa de 5 V** → una línea roja de la protoboard: rojo de los **2 servos** y VCC del **MQ-2** (unos 150 mA).
- **5V del Arduino** (USB) → otra línea roja: **3 PIR**, **DS18B20** y **fotocelda**. LEDs y buzzer salen de sus pines.
- **Adaptador de 9 V** → bornes 12V y GND del L298N (motores), con el jumper 5V-EN puesto.
- **Tierra común:** negativo de la fuente de 5 V + GND del Arduino + GND del L298N + tierras de sensores y LEDs, todos unidos.
- **Nunca** unir el + de la fuente externa con el 5V del Arduino.

Sin adaptador de 9 V: la fuente de 5 V (de 2 A o más) va al borne 12V y al borne 5V del L298N, sin el jumper 5V-EN. Los motores van más lentos (el L298N pierde unos 2 V): subir `pwm_banda1` y `pwm_banda2` hasta 255.

## Sensores de cúpula (PIR)

Los PIR detectan personas en movimiento, no el carro. Por eso la línea **para por tiempo** (`modo_posicion = 0`) con los tramos `t_e1`, `t_e2`, `t_e3` y `t_salida` calibrados. Los PIR siguen leyéndose como sensor de presencia. Con 3 sensores **FC-51** en D2–D4 se usa `modo_posicion = 1` y la parada es por sensor.
