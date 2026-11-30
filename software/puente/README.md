# Puente MotoCheck (PC ↔ Arduino ↔ MongoDB ↔ web)

Requisito: **Node.js 20 o superior** (https://nodejs.org, versión LTS).

```bash
cd software/puente
npm install
cp .env.example .env      # en Windows: copy .env.example .env
```

## Sin hardware (simulador)

```bash
npm run simular
```

Abre http://127.0.0.1:3000. En **En vivo** puedes iniciar una inspección, seguirla en la maqueta 3D y activar fallas de prueba.

## Con el Arduino (placa UNO+WiFi)

1. Sigue el [procedimiento de carga](../../AGENTS.md) de `firmware/motocheck_uno` si necesitas actualizar el Arduino. Cierra la consola serie antes de abrir el puente.
2. Comprueba el puerto con `npm run puertos`. Para la maqueta del laboratorio, configura `SERIAL_PORT=COM11` en `.env` y conserva `SERIAL_BAUD=115200`.
3. Ejecuta `npm start` y abre http://127.0.0.1:3000. Coloca el vehículo al inicio, comprueba el recorrido y espera el estado **Lista para inspeccionar**.
4. Introduce la placa y selecciona **Iniciar inspección**. El panel muestra las mediciones a medida que llegan y permite enviar **Detener** durante el recorrido.

El movimiento 3D entre estaciones es una estimación según los tiempos configurados. Las paradas, el despliegue de los servos y los resultados se sincronizan con los eventos del controlador.

## Pruebas

```bash
npm test
```

API, eventos y comportamiento: `docs/specs/puente.md`.
