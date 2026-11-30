// API REST + Socket.IO + archivos del panel web (docs/specs/puente.md).
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { Server } from "socket.io";
import { FASES_LIBRES, cmd, normalizarPlaca, parsearLinea, validarCfg, CLAVES_CFG } from "./protocolo.js";
import { listarPuertos } from "./conexion.js";

const DIR_THREE = fileURLToPath(new URL("../node_modules/three/build/", import.meta.url));

export function crearServidor({ conexion, agregador, almacen, dirWeb, simulador, registrar = () => {} }) {
  const app = express();
  const server = http.createServer(app);
  const io = new Server(server);
  const velocidad = simulador?.velocidad ?? 1;
  let arranquePendiente = null;
  let errorArranque = null;
  let sondeoConexion = null;

  app.use(express.json());
  app.use("/api", (req, res, next) => {
    const origen = req.get("origin");
    const hostAjeno = !simulador && !["localhost", "127.0.0.1"].includes(req.hostname);
    if (req.method === "POST" && (hostAjeno || req.get("sec-fetch-site") === "cross-site" ||
        (origen && origen !== `${req.protocol}://${req.get("host")}`))) {
      return res.status(403).json({ error: "Abra el panel del puente para enviar órdenes" });
    }
    next();
  });
  for (const archivo of ["three.module.js", "three.core.js"]) {
    app.get(`/vendor/three/${archivo}`, (_req, res) => res.sendFile(archivo, { root: DIR_THREE }));
  }
  app.use(express.static(dirWeb));

  const puedeIniciar = () => conexion.abierto && !arranquePendiente &&
    !agregador.actual && FASES_LIBRES.includes(agregador.linea.fase);

  const estado = () => ({
    hora_servidor: Date.now(),
    conexion: { modo: simulador ? "simulado" : "serial", descripcion: conexion.descripcion, conectado: conexion.abierto, velocidad },
    almacen: almacen.estado(),
    ...agregador.instantanea(),
    control: { puede_iniciar: puedeIniciar(), arranque_pendiente: Boolean(arranquePendiente), error_arranque: errorArranque },
    fallas: simulador?.fallas ?? null,
  });

  const publicarEstado = () => io.emit("estado", estado());

  const liberarArranque = (error = null) => {
    clearTimeout(arranquePendiente);
    arranquePendiente = null;
    errorArranque = error;
  };

  const enviar = (res, linea) => {
    if (!conexion.escribir(linea)) return res.status(503).json({ error: "El Arduino no está conectado" });
    res.status(202).json({ enviado: linea });
  };

  conexion.on("abierto", () => {
    publicarEstado();
    // Recupera el estado si la placa conserva la sesión y no envía un nuevo hola.
    sondeoConexion = setTimeout(() => {
      if (!agregador.linea.fase) conexion.escribir(cmd.ping());
      if (!agregador.config) conexion.escribir(cmd.config());
    }, 3000);
  });
  conexion.on("cerrado", () => {
    clearTimeout(sondeoConexion);
    liberarArranque();
    agregador.desconectar();
    publicarEstado();
  });
  conexion.on("linea", (linea) => {
    const ts = new Date();
    const { msg, texto } = parsearLinea(linea);
    if (!msg) {
      if (texto) io.emit("log", { ts, texto });
      return;
    }

    if (["inicio", "hola", "detenido"].includes(msg.evt)) liberarArranque();
    if (msg.evt === "rechazado" && arranquePendiente) liberarArranque(msg.motivo || "Arranque rechazado");
    agregador.procesar(msg, ts);
    io.emit("evento", { ...msg, ts });
    if (msg.evt !== "cfg" || msg.ok) publicarEstado();
    if (msg.evt === "error" || msg.evt === "rechazado") registrar(`Arduino: ${msg.evt} — ${msg.motivo}`);
  });
  agregador.on("inspeccion", async (doc) => {
    try {
      await almacen.guardarInspeccion(doc);
      agregador.confirmarGuardado(doc.id);
      registrar(`Inspección ${doc.placa}: ${doc.resultado.toUpperCase()} (${(doc.duracion_ms / 1000).toFixed(1)} s)`);
      io.emit("inspeccion", doc);
      publicarEstado();
    } catch (error) {
      registrar(`No se guardó la inspección ${doc.placa}: ${error.message}`);
    }
  });
  server.on("close", () => {
    clearTimeout(sondeoConexion);
    liberarArranque();
  });

  app.get("/api/estado", (_req, res) => res.json(estado()));

  app.post("/api/inspecciones", (req, res) => {
    const placa = normalizarPlaca(req.body?.placa);
    if (!placa) return res.status(400).json({ error: "Placa inválida: use de 1 a 10 letras, números o guiones" });
    if (!conexion.abierto) return res.status(503).json({ error: "El Arduino no está conectado" });
    if (!puedeIniciar()) {
      const detalle = arranquePendiente ? "arranque pendiente" : agregador.linea.fase ?? "estado sin confirmar";
      return res.status(409).json({ error: `La línea aún no puede iniciar (${detalle})` });
    }
    errorArranque = null;
    arranquePendiente = setTimeout(() => {
      liberarArranque("El controlador no confirmó el arranque");
      publicarEstado();
    }, Math.max(4000, 2000 + 1100 / velocidad));
    const linea = cmd.start(placa);
    if (!conexion.escribir(linea)) {
      liberarArranque();
      return res.status(503).json({ error: "El Arduino no está conectado" });
    }
    publicarEstado();
    res.status(202).json({ enviado: linea });
  });

  app.post("/api/stop", (_req, res) => enviar(res, cmd.stop()));
  app.post("/api/leer", (_req, res) => enviar(res, cmd.leer()));

  app.get("/api/config", async (_req, res) => {
    res.json({ guardada: await almacen.leerConfig(), dispositivo: agregador.config, claves: CLAVES_CFG });
  });

  app.post("/api/config", async (req, res) => {
    const { clave, valor } = req.body ?? {};
    const v = validarCfg(clave, valor);
    if (v.error) return res.status(400).json({ error: v.error });
    await almacen.guardarConfig({ [clave]: v.valor });
    enviar(res, cmd.cfg(clave, v.valor));
  });

  app.get("/api/inspecciones", async (req, res) => {
    res.json(await almacen.listar({ placa: req.query.placa, limite: req.query.limite }));
  });

  app.get("/api/inspecciones/:id", async (req, res) => {
    const doc = await almacen.obtener(req.params.id);
    if (!doc) return res.status(404).json({ error: "No existe esa inspección" });
    res.json(doc);
  });

  app.get("/api/estadisticas", async (_req, res) => res.json(await almacen.estadisticas()));

  app.get("/api/puertos", async (_req, res) => {
    try { res.json(await listarPuertos()); } catch (e) { res.status(500).json({ error: e.message }); }
  });

  if (simulador) {
    app.post("/api/simulador/fallas", (req, res) => {
      for (const k of Object.keys(simulador.fallas)) {
        if (typeof req.body?.[k] === "boolean") simulador.fallas[k] = req.body[k];
      }
      io.emit("estado", estado());
      res.json(simulador.fallas);
    });
  }

  app.get(/^\/(?!api|socket\.io).*/, (_req, res) => res.sendFile(path.join(dirWeb, "index.html")));

  io.on("connection", (socket) => socket.emit("estado", estado()));

  return { app, server, io, estado };
}
