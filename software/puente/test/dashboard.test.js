import assert from "node:assert/strict";
import { EventEmitter, once } from "node:events";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { Agregador } from "../src/agregador.js";
import { crearServidor } from "../src/servidor.js";

async function montarPanel(t) {
  const conexion = new EventEmitter();
  Object.assign(conexion, { descripcion: "Arduino de prueba", abierto: false });
  const comandos = [];
  conexion.escribir = (comando) => {
    if (!conexion.abierto) return false;
    comandos.push(comando);
    return true;
  };
  const recibir = (evt, campos = {}) => conexion.emit("linea", JSON.stringify({ evt, ...campos }));
  const abrir = () => {
    conexion.abierto = true;
    conexion.emit("abierto");
  };
  const cerrar = () => {
    conexion.abierto = false;
    conexion.emit("cerrado");
  };
  const docGuardados = [];
  const configuracion = {};
  const almacen = {
    estado: () => ({ tipo: "prueba" }),
    guardarInspeccion: async (doc) => { docGuardados.push(doc); },
    guardarConfig: async (valores) => Object.assign(configuracion, valores),
    leerConfig: async () => configuracion,
  };
  const { server, io } = crearServidor({
    conexion, almacen, agregador: new Agregador(),
    dirWeb: fileURLToPath(new URL("../../web/", import.meta.url)),
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => io.close(resolve)));
  const url = `http://127.0.0.1:${server.address().port}`;
  const estado = async () => (await fetch(`${url}/api/estado`)).json();
  const post = (ruta, cuerpo, headers = {}) => fetch(`${url}/api/${ruta}`, {
    method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(cuerpo),
  });
  return { recibir, abrir, cerrar, estado, post, comandos, docGuardados, url };
}

test("el panel espera al Arduino y reserva un arranque hasta recibir confirmación", async (t) => {
  const { recibir, abrir, estado, post, comandos } = await montarPanel(t);
  const iniciar = () => post("inspecciones", { placa: "BUE01" });
  assert.equal((await iniciar()).status, 503);
  abrir();
  assert.equal((await iniciar()).status, 409);
  recibir("estado", { fase: "CALENTANDO", estacion: 1 });
  assert.equal((await iniciar()).status, 409);
  recibir("estado", { fase: "ESPERA", estacion: 1 });
  assert.equal((await estado()).control.puede_iniciar, true);

  const respuestas = await Promise.all([iniciar(), iniciar()]);
  assert.deepEqual(respuestas.map(({ status }) => status).sort(), [202, 409]);
  assert.deepEqual(comandos, ["START;BUE01"]);
  assert.equal((await estado()).control.arranque_pendiente, true);
  recibir("rechazado", { motivo: "línea ocupada" });
  assert.deepEqual((await estado()).control, {
    puede_iniciar: true, arranque_pendiente: false, error_arranque: "línea ocupada",
  });
  assert.equal((await post("stop", {}, { Origin: "https://otro.example" })).status, 403);
  assert.equal((await post("stop", {})).status, 202);
  assert.deepEqual(comandos, ["START;BUE01", "STOP"]);
});

test("la instantánea conserva resultados y posición de un ciclo interrumpido", async (t) => {
  const { recibir, abrir, cerrar, estado, docGuardados } = await montarPanel(t);
  abrir();
  recibir("hola", { version: "0.4-uno" });
  recibir("config", { t_e1: 250, t_e2: 1200, modo_posicion: 0 });
  recibir("cfg", { clave: "t_e2", valor: 1400, ok: true });
  recibir("base", { luz_mv: 2000, gas_mv: 670 });
  recibir("inicio", { placa: "BUE01" });
  recibir("estado", { fase: "MIDIENDO", estacion: 1 });
  recibir("prueba", { tipo: "temp", valor: 25, ok: true });
  recibir("estado", { fase: "AVANZANDO", estacion: 2 });
  const avance = await estado();
  assert.equal(avance.ciclo.fase, "AVANZANDO");
  assert.equal(avance.ciclo.estacion, 2);
  assert.equal(avance.ciclo.config.t_e2, 1400);
  assert.equal(avance.ciclo.pruebas[0].valor, 25);
  assert.ok(avance.hora_servidor >= Date.parse(avance.ciclo.fase_desde));
  cerrar();

  const detenido = await estado();
  assert.equal(detenido.conexion.conectado, false);
  assert.equal(detenido.actual, null);
  assert.equal(detenido.ciclo.resultado, "detenida");
  assert.equal(detenido.ciclo.fase_desde, avance.ciclo.fase_desde);
  assert.equal(detenido.ciclo.detenido_en, detenido.ciclo.fin);
  assert.equal(detenido.ciclo.guardado, true);
  assert.equal(docGuardados.length, 1);
  abrir();
  recibir("hola", { version: "0.4-uno" });
  recibir("estado", { fase: "ESPERA", estacion: 1 });
  assert.equal((await estado()).ciclo.id, detenido.ciclo.id);

  recibir("inicio", { placa: "BUE02" });
  recibir("estado", { fase: "SALIENDO", estacion: 3 });
  recibir("fin", { aprobada: true, duracion_ms: 17311 });
  recibir("estado", { fase: "FIN", estacion: 3 });
  const terminado = await estado();
  assert.equal(terminado.ciclo.resultado, "aprobada");
  assert.equal(terminado.ciclo.fase, "SALIENDO");
  assert.equal(terminado.ciclo.detenido_en, null);
  assert.equal(docGuardados.length, 2);
});

test("la API persiste los umbrales y refleja los valores confirmados por el Arduino", async (t) => {
  const { abrir, recibir, post, estado, comandos, url } = await montarPanel(t);
  abrir();
  recibir("config", { temp_max: 60, gas_min: 1.15 });
  const temperatura = await post("config", { clave: "temp_max", valor: 65 });
  const gas = await post("config", { clave: "gas_min", valor: 1.35 });
  assert.equal(temperatura.status, 202);
  assert.equal(gas.status, 202);
  assert.deepEqual(comandos, ["CFG;temp_max=65", "CFG;gas_min=1.35"]);
  assert.deepEqual((await estado()).config, { temp_max: 60, gas_min: 1.15 });

  recibir("cfg", { clave: "temp_max", valor: 65, ok: true });
  recibir("cfg", { clave: "gas_min", valor: 1.35, ok: true });
  const { guardada, dispositivo } = await (await fetch(`${url}/api/config`)).json();
  assert.deepEqual(guardada, { temp_max: 65, gas_min: 1.35 });
  assert.deepEqual(dispositivo, guardada);
});
