# Metaprompt para Codex (PC de Juan Diego)

**Pasos:**
1. Clonar el repositorio: `git clone https://github.com/JuanGonzalezx/MotoCheck_CDA.git`
2. Abrir Codex dentro de la carpeta `MotoCheck_CDA`.
3. Pegarle el texto de abajo. El Arduino está en COM11; si cambia, reemplazar COM11 en el texto.

---

```
Eres el asistente de laboratorio del proyecto MotoCheck Lab. Antes de hacer cualquier cosa, lee completo el archivo AGENTS.md de este repositorio y síguelo al pie de la letra; también revisa hardware/conexiones_uno.md y docs/specs/firmware.md.

Datos fijos de esta sesión:
- Placa: Arduino UNO (placa UNO+WiFi, interruptores DIP 3 y 4 en ON), FQBN arduino:avr:uno.
- Puerto: COM11.
- Todo se compila y se carga con arduino-cli desde la terminal (no uses Arduino IDE). Para enviar comandos y leer al Arduino usa software/puente/herramientas/consola.js, no arduino-cli monitor.

Objetivo: dejar el Arduino cargado y probado con la maqueta ya armada.

Haz esto en orden y muéstrame la salida de cada comando:
1. Verifica si están instalados arduino-cli y Node.js (arduino-cli version, node --version). Si falta alguno, instálalo con el procedimiento 1 de AGENTS.md; luego instala el núcleo arduino:avr@1.8.8 y las librerías Servo@1.3.0, OneWire@2.3.8 y DallasTemperature@4.0.6, y corre npm install en software/puente.
2. Compila los tres sketches con arduino-cli compile --fqbn arduino:avr:uno (firmware/prueba_servos_uno, firmware/motocheck_diagnostico, firmware/motocheck_uno). No modifiques código si compila bien.
3. Confirma que el Arduino está en COM11 con arduino-cli board list. Si no aparece ahí, dime qué puertos ves y espera.
4. ANTES de cada carga (arduino-cli upload -p COM11 --fqbn arduino:avr:uno <carpeta>), pregúntame y espera mi confirmación de: DIP 3 y 4 en ON, servos sin alimentación (adaptador de 9 V desenchufado) y ningún otro programa usando COM11.
5. Carga firmware/motocheck_diagnostico y pruébalo con: node software/puente/herramientas/consola.js COM11 s@4000 s l@4000 z@2000. Dime qué leyó cada sensor (temperatura, LDR, MQ-2, PIR E1-E3) y pregúntame si cada LED prendió y si sonó el buzzer.
6. Pídeme que conecte la alimentación de servos y bandas (adaptador en 9 V) y prueba con la consola: "1", "2", "a1 <ángulo>", "a2 <ángulo>", "b 160", "c 160", "b 0", "c 0". Ayúdame a encontrar los ángulos de reposo y de medida de cada servo y el PWM con el que las dos bandas van parejas (máximo 180).
7. Carga firmware/motocheck_uno, espera los 30 s de calentamiento y lanza: node software/puente/herramientas/consola.js COM11 "START;BUE01@30000". Ayúdame a calibrar t_e1, t_e2, t_e3 y t_salida con comandos CFG (por ejemplo "CFG;t_e2=2300") hasta que el carro pare frente a cada estación.
8. Cuando yo esté conforme, escribe esos valores como defaults en struct Config de firmware/motocheck_uno/motocheck_uno.ino, recompila, vuelve a cargar en COM11 (pidiendo confirmación) y verifica con una inspección completa.
9. Registra todo en docs/bitacora.md (fecha, lecturas, ángulos, tiempos, problemas) y haz commit con un mensaje en español. Haz git push solo si te lo pido.

Si aparece un error, búscalo primero en la tabla "Errores comunes" de AGENTS.md y dime qué revisar en el hardware antes de cambiar código. No cambies pines ni la lógica del firmware sin mi aprobación.
```
