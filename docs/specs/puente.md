# Spec — Puente PC y panel web

`software/puente` (Node.js) conecta el Arduino (placa UNO+WiFi) con la nube y con el panel web (`software/web`). Es la capa de supervisión, al estilo de un SCADA.

```
Arduino ─USB─► ConexionSerial ─┐
   (o Simulador)               ├─► parsearLinea ─► Agregador ─► AlmacenMongo / AlmacenArchivo
                               │                       │
                               └──────── Socket.IO ◄───┴──► panel web (HTTP :3000)
```

## Configuración (`software/puente/.env`)

| Variable | Defecto | Uso |
|---|---|---|
| `SERIAL_PORT` | `simulado` | `COM11` en el laboratorio, `/dev/cu.usbserial-…` o `simulado` |
| `SERIAL_BAUD` | `115200` | Debe coincidir con el firmware |
| `MONGODB_URI` | vacío | Cadena de Atlas. Si está vacía, se guarda solo en archivos |
| `MONGODB_DB` | `motocheck` | Nombre de la base |
| `PORT` | `3000` | Puerto del panel web |
| `SIM_VELOCIDAD` | `1` | Solo en modo simulado: multiplica la velocidad |

## API REST

| Método y ruta | Cuerpo | Respuesta |
|---|---|---|
| `GET /api/estado` | — | Conexión, almacén, fase, configuración, lecturas, ciclo actual o último, reloj del servidor y estado del mando |
| `POST /api/inspecciones` | `{ placa }` | `202` orden enviada · `400` placa inválida · `409` línea ocupada, calentando o con arranque pendiente · `503` Arduino desconectado |
| `POST /api/stop` | — | `202` orden enviada · `503` Arduino desconectado |
| `POST /api/leer` | — | `202` (envía `LEER`; la respuesta llega por Socket.IO) |
| `GET /api/config` | — | `{ guardada, dispositivo, claves }` |
| `POST /api/config` | `{ clave, valor }` | `202` (guarda y envía `CFG`) · `400` fuera de rango |
| `GET /api/inspecciones?placa=&limite=` | — | lista, de la más reciente a la más antigua (máximo 1000) |
| `GET /api/inspecciones/:id` | — | documento · `404` |
| `GET /api/estadisticas` | — | totales, tasa de aprobación, tiempo de ciclo medio y por prueba (n, fallas, media, DE, CV) |
| `GET /api/puertos` | — | puertos serie disponibles |
| `POST /api/simulador/fallas` | `{ faro?, temp?, gas?, atasco? }` | solo en modo simulado |

## Eventos de Socket.IO (servidor → panel)

| Evento | Contenido |
|---|---|
| `estado` | Lo mismo que `GET /api/estado`; se envía al conectarse y en cada cambio |
| `evento` | Cada mensaje JSON del Arduino, con `ts` |
| `inspeccion` | El documento guardado al cerrar una inspección |
| `log` | Líneas del Arduino que no son JSON |

El panel usa `inicio` y `detenido` para confirmar al operador que el controlador recibió el mando. `estado.ciclo` incluye fase, estación, instante de transición, configuración y mediciones. En un ciclo terminado también incluye el resultado y, si se interrumpió, la hora del corte. Con esos datos, al recargar el panel se reconstruye el ciclo y la posición estimada del vehículo.

La vista Three.js estima el avance entre estaciones a partir de los tiempos configurados y sincroniza las paradas y la salida con los cambios de fase. Sus archivos JavaScript se sirven desde el mismo puente. En modo Arduino, el servidor escucha en `127.0.0.1`.

## Comportamiento (criterios de aceptación)

- **P1.** Si el Arduino se desconecta, el puente reintenta cada 3 s sin caerse; el panel muestra "Arduino desconectado".
- **P2.** Cuando el Arduino envía `hola` (reinicio), el puente le reenvía los umbrales guardados.
- **P3.** Toda inspección iniciada termina en un documento (aprobada, rechazada, error o detenida), incluso si el Arduino se reinicia a mitad del ciclo.
- **P4.** Sin internet, la operación sigue y los datos se sincronizan después (ver [datos.md](datos.md)).
- **P5.** El panel permite descargar un CSV (separado por `;` y con coma decimal, para Excel en español) con todas las inspecciones, para la sección de Resultados.

## Pruebas automáticas

```bash
cd software/puente && npm test
```

Cubren el protocolo, el flujo completo con el simulador (aprobada, rechazada, error por atasco, STOP, START ocupado) y el almacenamiento en archivo.
