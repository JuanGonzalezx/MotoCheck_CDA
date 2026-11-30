# Spec — Protocolo serial Arduino ↔ PC (v0.4)

> **Contrato.** Este documento define cómo se hablan el firmware (`firmware/motocheck_uno`) y el puente (`software/puente`), que lo sigue en `src/protocolo.js`. Si se cambia un mensaje, primero se cambia aquí y luego en los dos lados. El simulador del puente produce exactamente estos mismos mensajes.

## Transporte

- USB serial (chip CH340 de la placa UNO+WiFi, DIP 3 y 4 en ON), **115200 baudios, 8N1**. Al abrir el puerto, el Arduino se reinicia y envía `hola`.
- Una línea por mensaje, terminada en `\n`. El Arduino puede enviar también `\r\n`; el puente recorta los espacios.
- **Arduino → PC:** JSON de una sola línea, con el campo obligatorio `evt`.
- **PC → Arduino:** texto plano, con un comando por línea.
- Las líneas que no son JSON (por ejemplo, basura al abrir el puerto) se ignoran y solo se registran.

## Comandos PC → Arduino

| Comando | Cuándo se acepta | Respuesta |
|---|---|---|
| `START;<placa>` | En `ESPERA`, `FIN` o `ERROR` | `base`, `inicio`, `estado`… En otro estado: `rechazado` |
| `STOP` | Siempre | `detenido` y `estado` (`ESPERA`) |
| `CFG;<clave>=<valor>` | Siempre | `cfg` con `ok` en true o false |
| `CONFIG` | Siempre | `config` |
| `PING` | Siempre | `pong` |
| `LEER` | Siempre | `lecturas` |

**Placa:** de 1 a 10 caracteres `[A-Z0-9-]`. El puente la valida y la convierte a mayúsculas antes de enviarla.

**Claves de `CFG`** (v0.4: 3 estaciones, 2 bandas):

| Clave | Tipo | Defecto | Rango | Significado |
|---|---|---|---|---|
| `pwm_banda1` / `pwm_banda2` | int | 115 | 0–255 | Velocidad de cada banda |
| `luz_reposo` / `luz_medida` | int | 90 / 0 | 0–180 | Ángulos del servo de luz (E2) |
| `gas_reposo` / `gas_medida` | int | 90 / 0 | 0–180 | Ángulos del servo de gases (E3) |
| `luz_min` | float mV | 150 | 0–5000 | Diferencia mínima \|faro − ambiente\| |
| `temp_min` / `temp_max` | float °C | 10 / 65 | −10–125 | Ventana de temperatura aceptada (E1) |
| `gas_min` | float | 1.15 | 1.01–10 | Relación mínima lectura / línea base (E3) |
| `modo_posicion` | int | 0 | 0–2 | 0 = por tiempo, 1 = sensor IR (LOW), 2 = PIR (HIGH) |
| `t_e1` / `t_e2` / `t_e3` | ms | 250 / 1200 / 2550 | 0–30000 | Tramos de banda: entrada→E1, E1→E2, E2→E3 (modo 0) |
| `t_salida` | ms | 1000 | 0–30000 | Banda después de E3 |
| `timeout` | ms | 15000 | 3000–60000 | Tiempo máximo para llegar a una estación (modos 1 y 2) |

## Eventos Arduino → PC

| `evt` | Campos | Cuándo |
|---|---|---|
| `hola` | `equipo`, `version` | Al arrancar |
| `config` | todas las claves de `CFG` | Al arrancar y con `CONFIG` |
| `estado` | `fase`, `estacion` (1–4) | En cada cambio de estado |
| `base` | `luz_mv`, `gas_mv` | Al iniciar una inspección |
| `inicio` | `placa` | Al iniciar una inspección |
| `prueba` | `tipo`, `valor`, `unidad`, `ok` y extras por tipo | Al terminar cada estación |
| `fin` | `placa`, `aprobada`, `pruebas[3]` (E1 temp, E2 luz, E3 gas), `duracion_ms` | Al salir el carro |
| `error` | `estacion`, `motivo` | Tiempo agotado u otra falla; la línea queda en `ERROR` |
| `detenido` | — | Después de `STOP` |
| `rechazado` | `motivo` | `START` con la línea ocupada o comando desconocido |
| `cfg` | `ok`, `clave`, `valor` | Respuesta a `CFG` |
| `pong` | `estado` | Respuesta a `PING` |
| `lecturas` | `luz_mv`, `gas_mv`, `temp_c`, `pos[3]` (salida de los sensores de E1–E3), `boton` | Respuesta a `LEER` |

**Valores de `fase`:** `CALENTANDO`, `ESPERA`, `AVANZANDO`, `DESPLEGANDO`, `MIDIENDO`, `RETIRANDO`, `SALIENDO`, `FIN`, `ERROR`.

**Campos de `prueba` según su `tipo`** (las estaciones van en este orden: E1 temp, E2 luz, E3 gas):

| `tipo` | `unidad` | Extras | Criterio de `ok` |
|---|---|---|---|
| `luz` | `mV` | `base`, `min`, `n` | `|valor − base| ≥ min` |
| `temp` | `C` | `min`, `max` | `min ≤ valor ≤ max`. `valor = −999` significa que no hay sensor |
| `gas` | `rel` | `base_mv`, `min`, `n` | `valor ≥ min` con línea base positiva y al menos una muestra |

## Ejemplo de una inspección completa

```
→ START;ABC12D
← {"evt":"base","luz_mv":1800,"gas_mv":410}
← {"evt":"inicio","placa":"ABC12D"}
← {"evt":"estado","fase":"AVANZANDO","estacion":1}
← {"evt":"estado","fase":"MIDIENDO","estacion":1}        (E1 no tiene servo)
← {"evt":"prueba","tipo":"temp","valor":27.94,"unidad":"C","min":10.0,"max":65.0,"ok":true}
← {"evt":"estado","fase":"AVANZANDO","estacion":2}
← {"evt":"estado","fase":"DESPLEGANDO","estacion":2}
← {"evt":"estado","fase":"MIDIENDO","estacion":2}
← {"evt":"prueba","tipo":"luz","valor":905,"base":1800,"unidad":"mV","min":150,"ok":true,"n":30}
← {"evt":"estado","fase":"RETIRANDO","estacion":2}
   … estación 3 igual que la 2 …
← {"evt":"prueba","tipo":"gas","valor":1.21,"base_mv":410,"unidad":"rel","min":1.15,"ok":true,"n":80}
← {"evt":"estado","fase":"SALIENDO","estacion":3}
← {"evt":"fin","placa":"ABC12D","aprobada":true,"pruebas":[true,true,true],"duracion_ms":24030}
← {"evt":"estado","fase":"FIN","estacion":3}
```
