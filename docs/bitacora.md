# Bitácora de pruebas en la maqueta

Se anota cada sesión de trabajo con el hardware: lo que se probó, lo que pasó y lo que hay que cambiar. Sirve como evidencia para la Fase 2 (datos y registros experimentales) y le da contexto a Claude para los ajustes.

Formato:

```
## AAAA-MM-DD — quién
- Firmware: vX.Y (commit abc123) · sketch usado
- Qué se probó:
- Resultado (números, fotos en docs/fotos/):
- Problemas:
- Ajustes pendientes:
```

---

## 2026-11-13 — Claude
- Firmware v0.2 y sketch de diagnóstico: compilan con el núcleo esp32 3.3.12 (arduino-cli 1.6). **Aún no se han probado en la placa.**
- El puente y el panel web se probaron en modo simulado: inspección aprobada (35,6 s), rechazada por falla en la rueda, certificado, historial, estadísticas y CSV.
- MongoDB: se probó contra un servidor de pruebas, incluido el caso sin internet (guarda pendientes y sincroniza al reconectar).
- **Primera prueba que debe hacer el equipo:** cargar `motocheck_diagnostico`, abrir el monitor serie a 115200 y escribir `s`. Anotar aquí las lecturas de la LDR, el MQ-2, los IR, el Hall y el DS18B20.

## 2026-11-28 — Claude
- **Cambio de controlador:** la placa real es la **UNO+WiFi R3** (ATmega328P + ESP8266), no un ESP32. Se portó todo:
  - `firmware/motocheck_uno` v0.3-uno, `motocheck_diagnostico` y `prueba_servos_uno` compilan para *Arduino Uno* (48 %, 31 % y 17 % de la flash), también la variante con 74HC595.
  - Pines nuevos en `hardware/conexiones_uno.md`. Con 5 V, el MQ-2 y el Hall ya no necesitan divisor.
  - El protocolo serial no cambió, así que el puente y el panel funcionan igual. El origen de los datos reales ahora es `controlador`.
- **Prueba de servos (Juan David, PC de Juan Diego):** el código compiló, pero la carga falló con `not in sync` y luego `Acceso denegado` en COM11. Causas probables: DIP fuera de 3+4 ON y servo conectado durante la carga. **Pendiente repetir.**

## 2026-11-28 (tarde) — Claude
- **Maqueta real (fotos del equipo):** 3 estaciones (E1 temperatura fija a la izquierda, E2 faro con servo, E3 gases con servo), 2 bandas que se juntan entre E2 y E3, buzzer a la salida, 3 sensores PIR de cúpula, LEDs con 330 Ω. **Sin sensor Hall.**
- Firmware v0.4-uno: parada por tiempo (los PIR no detectan el carro) con modo opcional por sensor; bandas con PWM independiente; botón de inicio en A5. Compila (52 % de la flash, 23 % de la RAM).
- Guía de conexiones con el código: https://claude.ai/artifact/1buR8ht8GYKJEoQg8onQem
- **Pendiente:** calibrar `t_e1`, `t_e2`, `t_e3`, `t_salida` y los ángulos de los servos en la maqueta.

## 2026-11-28 — Codex y equipo de laboratorio
- Firmware v0.4-uno (base `a93243a`). Se instaló Arduino CLI 1.6.0 y se usó Node.js 24.14.0. Para compilar se usaron AVR 1.8.8, Servo 1.3.0, OneWire 2.3.8 y DallasTemperature 4.0.6. `npm install` agregó 129 paquetes y reportó 0 vulnerabilidades.
- La compilación para `arduino:avr:uno` usó 5.820 bytes de flash y 256 bytes de RAM en `prueba_servos_uno`, 10.382 y 348 bytes en `motocheck_diagnostico`, y 16.952 y 490 bytes en `motocheck_uno`.
- Placa real UNO+WiFi R3 en COM11 (USB-SERIAL CH340). El puerto desapareció al desconectar el USB. Los intentos de carga a 115200 devolvieron `not in sync: resp=0x00`, también en los reintentos con `MCU RESET`. El diagnóstico se cargó con `arduino-cli upload -p COM11 --fqbn arduino:avr:uno firmware/motocheck_diagnostico --upload-property upload.speed=57600 --verbose`. El puerto del programa siguió operando a 115200 por `consola.js`.
- El diagnóstico inicial detectó 0 DS18B20. La LDR leyó 2185–2195 mV, el MQ-2 leyó 2522–2546 mV y los PIR E1–E3 marcaron `111`. El equipo confirmó los seis LEDs y los tres pitidos. Las dos tandas siguientes siguieron sin detectar el DS18B20. Los rangos fueron 2185–2199 y 2302–2322 mV para la LDR, y 2595–2634 y 2307–2322 mV para el MQ-2. Los PIR marcaron `111` en ambas.
- Se reconectó la tierra del DS18B20 y se restableció la tierra común del Arduino, la protoboard, el L298N y la fuente. En el arranque posterior se detectó un DS18B20. Se leyó 57,13 °C en la primera muestra, con `sin sensor` en las siguientes. LDR 2390–2478 mV, MQ-2 1701–1877 mV y PIR `101`. La temperatura quedó pendiente de verificar.
- El equipo midió 12 V con el adaptador en otra posición. Con el selector corregido a 9 V se midieron 9,31 V entre `12V` y `GND` del L298N y cerca de 0 V entre `5V` y `GND` con los servos aislados. Tras colocar el puente `5V-EN` y reconectar los servos, el equipo verificó 0° de reposo y 90° de medida en ambos servos.
- Para las bandas, `b 160` y `c 160` se confirmaron por consola, con parada `b 0` y `c 0`. Ninguna banda giró. Se revisó el cableado de `ENA`, `ENB`, `IN1`–`IN4` y las salidas conforme a la guía. En dos pulsos de 8 s a PWM 160 de la banda 1, el equipo midió 7,62 V entre `OUT1` y `OUT2`, y 0 V entre las lengüetas del motor. Se pidió comprobar continuidad de los dos cables.
- En la repetición, el equipo informó un pitido de continuidad entre `OUT1` y `OUT2`, y ausencia de pitido entre `OUT3` y `OUT4`. Se ejecutó `node software/puente/herramientas/consola.js COM11 "b 160@6000" "b 0@1200" "c 160@6000" "c 0"`. La consola confirmó PWM 160 y PWM 0 para cada banda. Las dos siguieron quietas. Quedó por medir la resistencia de cada motor con sus cables separados del L298N.
- El equipo encontró `IN1` e `IN2` conectados a 5 V y `IN3` e `IN4` sin conexión. Corrigió `IN1` e `IN3` a 5 V y `IN2` e `IN4` a GND. Los pulsos de seis segundos a PWM 160 hicieron girar la banda 1 en sentido inverso. La banda 2 siguió quieta. Tras intercambiar los cables de la banda 1 entre `OUT1` y `OUT2`, otro pulso de seis segundos a 160 confirmó el giro hacia la salida. El equipo observó que iba rápido. Se propuso probar PWM 120 y el equipo siguió revisando el cableado de la banda 2.
- Se midió el canal B del L298N durante los pulsos de ocho segundos de `c 160`, con parada `c 0`. Con el motor conectado se midieron 0 V entre `OUT3` y `OUT4` y la banda 2 siguió quieta. Respecto a GND se midieron 3,9 V en `IN3`, 0 V en `IN4` y hasta 2,4 V en `ENB` con el multímetro en V⎓. Al desconectar los dos cables del motor, la bornera `OUT3`–`OUT4` midió 6,69 V durante el pulso. Con la alimentación desconectada, el equipo informó 0,0 Ω en el par del motor 2 separado del L298N. La caída de tensión bajo carga apunta a un posible corto. Quedó por medir el motor y los cables largos por separado, y comprobar si el rodillo se mueve libremente.
- Con el motor 2 separado del L298N, la resistencia entre `OUT3` y `OUT4` mostró `1`, igual que con las puntas al aire. El modo de continuidad no pitó. Se propuso probar el canal B bajo carga con el motor de la banda 1, que ya gira en el canal A.
- El equipo instaló un L298N de repuesto y confirmó que los tres sensores de posición son PIR de cúpula blanca. Se hicieron dos recorridos del carro con el sketch de diagnóstico y la consola de COM11, activando solo la banda 1 a PWM 120. Se usaron `s` para leer E1–E3, `b 120` para avanzar y `b 0` para detener la banda. Las muestras se recibieron aproximadamente cada 300 ms.
- Primer recorrido. Con estado inicial `000`, el carro pasó frente a E1 y llegó a E2, según observación del equipo. E1 y E2 siguieron en `0`. E3 pasó a `1` durante el recorrido. La parada estaba configurada para una activación de E1 o E2, con límite de 3,5 s. La consola confirmó `b 0` al llegar al límite.
- Segundo recorrido, enfocado en E2. La parada se configuró para una activación nueva en cualquiera de los tres PIR o al límite de 1,5 s. Los tres quedaron en `000` durante el pulso y la consola confirmó la parada por tiempo. El equipo confirmó que el carro llegó a E2 y se cayó. La distancia entre el carro y la cúpula quedó sin medir. El alcance de detección del carro sigue indeterminado.
- La banda 1 transportó el carro a PWM 120. Quedó pendiente verificar el movimiento de la banda 2 con el L298N de repuesto e igualar las velocidades de ambas bandas. Después, cargar la línea completa, verificar la lectura de temperatura de E1 y calibrar `t_e1`, `t_e2`, `t_e3` y `t_salida` antes de guardar valores por defecto y validar una inspección completa.

## 2026-11-30 — Codex y equipo de laboratorio
- El Arduino con el sketch de diagnóstico se identificó en `COM8` (USB-SERIAL CH340). La consola de COM8 confirmó el mensaje de arranque de MotoCheck.
- Se enviaron dos pulsos de `b 120` de 1,2 s y 4 s, cada uno seguido por `b 0`. Después de las pruebas, el equipo aclaró que ambos motores, incluido el motor 2 original, siguieron conectados en paralelo a `OUT1/OUT2` en los dos pulsos. Los dos vibraron y ninguno giró. Quedó pendiente verificar el movimiento de la banda 1 con su motor solo y comprobar por separado el motor 2 y su cableado.
- En una prueba posterior con el motor 2 desconectado, la banda 1 vibró sin girar con `b 120` durante 2 s. Al repetir el pulso a PWM 120 para medir entre `12V` y `GND` del L298N, la entrada pasó de 9,28 V en reposo a 7 y pico voltios bajo carga, según el equipo. La salida DC del adaptador no era accesible para comparar. Un pulso de 1,2 s a PWM 160 hizo girar la banda 1. La consola confirmó `b 0` al final de cada prueba.
- El mismo motor 1 se conectó después a `OUT3/OUT4`, con el motor 2 aislado. Con `c 160` durante 1,2 s y luego `c 0`, el equipo confirmó que también giró y se detuvo en el canal B. Ambos canales del repuesto movieron el mismo motor a PWM 160 en pruebas separadas.
- Al repetir la medición de resistencia del motor 2, el equipo informó que el valor descendía hasta 0 Ω. Quedó pendiente comprobar por separado el bobinado y el par de cables. Los pulsos de verificación de ambos canales se hicieron con el motor 1.
- El equipo informó que el motor 2 giró en una prueba con batería y que sustituyó un cable antes de volver a probar el montaje. El Arduino reapareció en `COM11`. Con un motor por canal y la batería desconectada, se escalonó el arranque de las bandas en 0,5 s a PWM 160. En el primer pulso de 2,3 s de giro conjunto, el equipo vio las dos bandas girar hacia la salida a velocidades parejas.
- Se programó un segundo pulso de 8 s de giro conjunto a PWM 160. Ambas bandas arrancaron bien. El equipo observó que pararon cerca de los 2 s. La consola confirmó PWM 0 para ambas al cumplirse el tiempo programado. Se hicieron tres pulsos de 5 s a PWM 160 para observar la entrada `12V`–`GND` bajo carga. La consola confirmó las órdenes de PWM 160 y PWM 0 en cada pulso. Quedó pendiente la lectura del multímetro y la observación física de estos tres pulsos.
- En una nueva prueba del carro con los PIR de cúpula en `COM11`, se ordenó PWM 160 a la banda 1 y parada al activarse el PIR de cada estación o al cumplirse un límite. E1 permaneció en `0` con lecturas `001`. El equipo confirmó que el carro pasó bajo E1. La parada se confirmó por tiempo a los 750 ms.
- E2 permaneció en `0` durante el pulso de 650 ms. El carro se cayó y el equipo no pudo confirmar que hubiera pasado bajo E2. Se repitió con la banda detenida y una ventana de lectura para mover el carro a mano. Las 51 muestras dieron `001`. El cruce a mano quedó sin confirmar. E3 se mantuvo en `1` en esas muestras, con su pasada específica pendiente.
- El equipo inició un ajuste físico antes de continuar con E3 y los servos. Se compiló `motocheck_uno` para `arduino:avr:uno` con 16.952 bytes de flash (52 %) y 490 bytes de RAM (23 %). La carga y la prueba del flujo completo quedaron pendientes de la confirmación del equipo.
- El equipo retiró las cúpulas de los PIR e instaló conos recortados. Con las bandas detenidas, se registraron tres ventanas de 12 s para E1, E2 y E3. Las 41 muestras de cada ventana dieron `000`. El paso del carro durante esas ventanas quedó sin confirmar.
- Tras la confirmación de los DIP 3 y 4 en ON, el adaptador de 9 V desconectado y `COM11` libre, se cargó `motocheck_uno` con `arduino-cli upload -p COM11 --fqbn arduino:avr:uno firmware/motocheck_uno --upload-property upload.speed=57600 --verify --verbose`. Avrdude verificó 16.952 bytes de flash.
- Arranque en `COM11` a 115200 con `hola` v0.4-uno, 30 s en `CALENTANDO` y paso a `ESPERA`. Configuración inicial por tiempo, ambas bandas a PWM 160, tramos de 1500/2500/3500/3000 ms y ambos servos configurados en 0° de reposo y 90° de medida. `LEER` devolvió 25,87 °C, LDR 1085 mV, MQ-2 0 mV y PIR `000`.
- Con el equipo confirmando carro fuera y brazos libres, se ejecutó `START;BUE01` en vacío. Se recibieron las fases de avance y medida de E1–E3, despliegue y retiro de los servos de E2 y E3, salida y `fin` en 22.810 ms. E1 midió 26,00 °C. E2 midió 1343 mV con base de 1098 mV. E3 obtuvo relación 120,72 con base de 1 mV. El resultado del ciclo fue `[true,true,false]`, sin carro. Quedó pendiente la confirmación física de las bandas y los servos.
