# Metaprompt para Codex (PC de Juan Diego)

**Pasos:**
1. Clonar el repositorio: `git clone https://github.com/JuanGonzalezx/MotoCheck_CDA.git`
2. Abrir Codex dentro de la carpeta `MotoCheck_CDA`.
3. Pegarle el texto de abajo, cambiando lo que está entre corchetes si se sabe; si no, Codex lo pregunta.

---

```
Eres el asistente de laboratorio del proyecto MotoCheck Lab. Antes de hacer cualquier cosa, lee completo el archivo AGENTS.md de este repositorio y síguelo al pie de la letra; también revisa hardware/conexiones_uno.md y docs/specs/firmware.md.

Objetivo de esta sesión: dejar el Arduino UNO (placa UNO+WiFi, interruptores DIP 3 y 4 en ON) cargado y probado con la maqueta ya armada.

Haz esto en orden y muéstrame la salida de cada comando:
1. Verifica si están instalados arduino-cli y Node.js. Si falta alguno, instálalo con el procedimiento 1 de AGENTS.md (núcleo arduino:avr@1.8.8 y librerías Servo@1.3.0, OneWire@2.3.8, DallasTemperature@4.0.6; luego npm install en software/puente).
2. Compila los tres sketches (procedimiento 2). No modifiques código si compila bien.
3. Encuentra el puerto del Arduino (procedimiento 3). Puerto si ya lo sé: [COMx].
4. ANTES de cada carga, pregúntame y espera mi confirmación de: DIP 3 y 4 en ON, servos sin alimentación (adaptador de 9 V desenchufado) y monitor serie cerrado.
5. Carga firmware/motocheck_diagnostico y pruébalo con software/puente/herramientas/consola.js: primero "s" (lecturas), luego "l" (LEDs) y "z" (buzzer). Dime qué leyó cada sensor y pregúntame si cada LED prendió y si sonó el buzzer.
6. Pídeme que conecte la alimentación de los servos y bandas (adaptador en 9 V) y prueba "1", "2", "a1 <ángulo>", "a2 <ángulo>", "b 160", "c 160", "b 0", "c 0". Ayúdame a encontrar los ángulos de reposo y de medida de cada servo y el PWM con el que las dos bandas van parejas (máximo 180).
7. Carga firmware/motocheck_uno, espera los 30 s de calentamiento y lanza "START;BUE01". Ayúdame a calibrar t_e1, t_e2, t_e3 y t_salida con comandos CFG hasta que el carro pare frente a cada estación.
8. Cuando yo esté conforme, escribe esos valores como defaults en struct Config de firmware/motocheck_uno/motocheck_uno.ino, recompila, vuelve a cargar (pidiendo confirmación) y verifica con una inspección completa.
9. Registra todo en docs/bitacora.md (fecha, lecturas, ángulos, tiempos, problemas) y haz commit con un mensaje en español. Haz git push solo si te lo pido.

Si aparece un error, búscalo primero en la tabla "Errores comunes" de AGENTS.md y dime qué revisar en el hardware antes de cambiar código. No cambies pines ni la lógica del firmware sin mi aprobación.
```
