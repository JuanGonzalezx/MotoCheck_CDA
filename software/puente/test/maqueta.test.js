import { test } from "node:test";
import assert from "node:assert/strict";
import { estadoMaqueta, PUNTOS } from "../../web/movimiento-maqueta.mjs";

const desde = Date.UTC(2026, 10, 30, 22);
const iso = (desfase) => new Date(desde + desfase).toISOString();
const config = { modo_posicion: 0, t_e1: 250, t_e2: 1200, t_e3: 2550, t_salida: 1000 };

test("la marcha usa el tiempo configurado y espera la llegada confirmada", () => {
  const estado = { config, conexion: { velocidad: 2 }, ciclo: { fase: "AVANZANDO", estacion: 2, fase_desde: iso(0) } };
  const mitad = estadoMaqueta(estado, desde + 300);
  assert.equal(mitad.x, (PUNTOS[1] + PUNTOS[2]) / 2);
  assert.equal(mitad.marcha, true);
  assert.ok(estadoMaqueta(estado, desde + 2000).x < PUNTOS[2]);
  assert.equal(estadoMaqueta({ ...estado, config: { modo_posicion: 2 } }, desde + 2000).x, PUNTOS[1]);

  estado.ciclo.fase = "DESPLEGANDO";
  const llegando = estadoMaqueta(estado, desde + 175);
  assert.equal(llegando.x, PUNTOS[2]);
  assert.equal(llegando.servo, 0.5);
  assert.equal(llegando.marcha, false);
  assert.equal(llegando.senales[1], "activa");
});

test("STOP congela el carro y FIN conserva los resultados en la salida", () => {
  const ciclo = {
    fase: "AVANZANDO", estacion: 3, fase_desde: iso(0), detenido_en: iso(1275),
    resultado: "detenida", pruebas: [{ tipo: "temp", ok: true }, { tipo: "luz", ok: false }],
  };
  const estado = { config, ciclo };
  const detenido = estadoMaqueta(estado, desde + 5000);
  assert.equal(detenido.x, (PUNTOS[2] + PUNTOS[3]) / 2);
  assert.equal(detenido.marcha, false);
  assert.deepEqual(detenido.senales, ["ok", "falla", "espera"]);

  ciclo.resultado = "rechazada";
  ciclo.pruebas.push({ tipo: "gas", ok: true });
  const fin = estadoMaqueta(estado, desde + 22000);
  assert.equal(fin.x, PUNTOS.at(-1));
  assert.equal(fin.marcha, false);
  assert.deepEqual(fin.senales, ["ok", "falla", "ok"]);
});
