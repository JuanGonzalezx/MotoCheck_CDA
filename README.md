# MotoCheck Lab — CDA automatizado a escala

Línea automatizada de **preinspección de motocicletas a escala**. Dos bandas transportadoras llevan un vehículo de juguete por tres estaciones:

| Estación | Sensor (entrada) | Actuador | Resultado |
|---|---|---|---|
| E1. Temperatura | DS18B20 fijo | — | °C dentro de la ventana |
| E2. Faro | Fotocelda (LDR) | Servo de luz | Contraste de luz (mV) |
| E3. Gases | MQ-2 | Servo de gases | Lectura / línea base |

Las bandas se detienen en cada estación con los tiempos calibrados. Se enciende el LED verde o rojo de cada prueba y al final suena el buzzer. El puente recibe las lecturas por USB y las muestra en el panel web con una maqueta 3D sincronizada. El almacenamiento puede ser local o en MongoDB Atlas.

Curso **Automatización y Control de Procesos** — Universidad de Caldas, 2026-2. Profesora: Diana Rocío Varón Serna.
Autores: Juan Diego Rendón Tabares · Juan David Ocampo González.

> Prototipo didáctico. No reemplaza la Revisión Técnico-Mecánica y de Emisiones Contaminantes, que solo realizan los CDA acreditados por ONAC.

## Cargar y probar en el laboratorio (PC con Codex)

1. `git clone https://github.com/JuanGonzalezx/MotoCheck_CDA.git` y abrir Codex en esa carpeta.
2. Pegarle el texto de [`docs/codex_metaprompt.md`](docs/codex_metaprompt.md). Codex sigue [`AGENTS.md`](AGENTS.md): instala arduino-cli y Node, compila, carga el diagnóstico, prueba cada pieza y ayuda a calibrar.

Conexiones y pines: [`hardware/conexiones_uno.md`](hardware/conexiones_uno.md) y la guía https://claude.ai/artifact/1buR8ht8GYKJEoQg8onQem

## Estructura

```
MotoCheck_CDA/
├── entregas/            Lo que se sube al aula virtual (borrador, fases 1–3, EAiFi)
├── simulacion/          Gemelo digital 3D en HTML (aprobado por la profe)
├── firmware/            Placa UNO+WiFi: motocheck_uno (línea), motocheck_diagnostico, prueba_servos_uno, compilar.sh
├── software/
│   ├── puente/          Node.js: puerto serial → MongoDB Atlas → Socket.IO (con simulador)
│   └── web/             Panel web: control y maqueta 3D en vivo, historial, estadísticas y configuración
├── hardware/            Pines, lista de materiales, construcción de la banda
├── analisis/           Plantillas de mediciones, analizar.mjs (P1–P9) y resultados
├── docs/specs/          Contratos: firmware, protocolo serial, puente/API, datos
├── docs/bitacora.md     Registro de pruebas en la maqueta (evidencia para la Fase 2)
└── referencias/         Bibliografía (.bib y APA)
```

## Cronograma

| Entrega | Cierre | Contenido |
|---|---|---|
| Borrador | sáb 7 nov ✅ | Problema, justificación, 3 títulos, marco teórico (≥15 artículos) |
| Fase 1 | vie 13 nov ✅ | Talleres 1, 2 y 3: objetivos, metodología, diagramas, lista de materiales, protocolo, simulación + firmware |
| Inscripción EAiFi | 1–20 nov | Resumen en https://eaifi.org (un solo autor). Borrador en `entregas/eaifi/` |
| **Fase 2** | **vie 20 nov** | Pruebas y datos, secciones de Métodos y Resultados, artículo en borrador + video demo |
| Fase 3 | vie 27 nov | Maqueta lista, exposición EAiFi, artículo final y repositorio |

## Cómo correr cada parte

**Firmware.** Placa **UNO+WiFi R3** (lado ATmega328P), con los **DIP 3 y 4 en ON**. Compila desde la terminal con `arduino-cli compile --fqbn arduino:avr:uno firmware/motocheck_uno`. Las versiones de las librerías y el procedimiento de carga están en [`AGENTS.md`](AGENTS.md) y [`docs/specs/firmware.md`](docs/specs/firmware.md).

**Panel web y puente.**

```bash
cd software/puente && npm install && npm run simular   # http://localhost:3000, sin hardware
```

Con el Arduino conectado: [`software/puente/README.md`](software/puente/README.md).

Comandos y mensajes: [`docs/specs/protocolo_serial.md`](docs/specs/protocolo_serial.md). Conexiones: [`hardware/conexiones_uno.md`](hardware/conexiones_uno.md).
