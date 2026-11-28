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

Abrir http://localhost:3000. Un Arduino virtual responde igual que el real. En "En vivo" se pueden activar fallas (faro débil, rueda frenada, atasco…) para probar los rechazos.

## Con el Arduino (placa UNO+WiFi)

1. Con los DIP **3 y 4 en ON**, cargar `firmware/motocheck_uno` desde Arduino IDE (ver `docs/specs/firmware.md`) y **cerrar el monitor serie**, porque solo un programa puede usar el puerto a la vez.
2. Ver qué puerto es el Arduino: `npm run puertos` (el que diga CH340 o "wch").
3. En `.env`, poner `SERIAL_PORT=COM6` (o el que aparezca) y, si se quiere guardar en la nube, `MONGODB_URI=…` (ver `docs/specs/datos.md`).
4. `npm start` y abrir http://localhost:3000.

## Pruebas

```bash
npm test
```

API, eventos y comportamiento: `docs/specs/puente.md`.
