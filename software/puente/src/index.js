// MotoCheck Lab — puente PC.
//   npm start            usa SERIAL_PORT del archivo .env
//   npm run simular      Arduino virtual, sin hardware
//   npm run puertos      lista los puertos serie disponibles
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { cmd, validarCfg } from "./protocolo.js";
import { Agregador } from "./agregador.js";
import { ConexionSerial, listarPuertos } from "./conexion.js";
import { Simulador } from "./simulador.js";
import { AlmacenArchivo, AlmacenMongo } from "./almacen.js";
import { crearServidor } from "./servidor.js";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: path.join(RAIZ, ".env") });

const args = process.argv.slice(2);
const hora = () => new Date().toLocaleTimeString("es-CO", { hour12: false });
const log = (...m) => console.log(`[${hora()}]`, ...m);

if (args.includes("--puertos")) {
  const puertos = await listarPuertos();
  if (!puertos.length) console.log("No se encontró ningún puerto serie. ¿Está conectado el Arduino con un cable de datos? (DIP 3 y 4 en ON)");
  for (const p of puertos) console.log(`${p.ruta}\t${p.fabricante}`);
  process.exit(0);
}

const modoSimulado = args.includes("--simular") || (process.env.SERIAL_PORT ?? "simulado") === "simulado";
const simulador = modoSimulado ? new Simulador({ velocidad: process.env.SIM_VELOCIDAD }) : null;
const conexion = simulador ?? new ConexionSerial({ ruta: process.env.SERIAL_PORT, baudios: Number(process.env.SERIAL_BAUD) || 115200 });

const dirDatos = path.join(RAIZ, "datos");
const almacen = process.env.MONGODB_URI
  ? new AlmacenMongo({ uri: process.env.MONGODB_URI, db: process.env.MONGODB_DB || "motocheck", dirLocal: dirDatos })
  : new AlmacenArchivo(dirDatos);
await almacen.conectar();
const ea = almacen.estado();
log(`Almacenamiento: ${ea.tipo}${ea.tipo === "mongodb" ? (ea.conectado ? " (conectado)" : ` (SIN CONEXIÓN: ${ea.error}; se guarda local y se sincroniza después)`) : ` en ${dirDatos}`}`);

const agregador = new Agregador({ origen: simulador ? "simulador" : "controlador" });
const dirWeb = path.resolve(RAIZ, "..", "web");
const { server } = crearServidor({ conexion, agregador, almacen, dirWeb, simulador, registrar: log });

conexion.on("abierto", () => log(`Conectado a ${conexion.descripcion}`));
conexion.on("cerrado", () => log("Conexión con el Arduino cerrada; reintentando…"));
conexion.on("aviso", (m) => log(m));

// Al reiniciar el Arduino se pierden los umbrales: se reenvían los guardados.
let generacion = 0;
conexion.on("cerrado", () => { generacion++; });
agregador.on("hola", async (msg) => {
  const actual = ++generacion;
  log(`Arduino listo (firmware ${msg.version})`);
  try {
    const guardada = await almacen.leerConfig();
    let retraso = 200;
    for (const [clave, valor] of Object.entries(guardada)) {
      const validada = validarCfg(clave, valor);
      if (validada.error) continue;
      setTimeout(() => {
        if (actual === generacion) conexion.escribir(cmd.cfg(clave, validada.valor));
      }, retraso);
      retraso += 60;
    }
  } catch (error) {
    log(`No se pudo recuperar la configuración guardada: ${error.message}`);
  }
});

const PUERTO_WEB = Number(process.env.PORT) || 3000;
const HOST_WEB = simulador ? undefined : "127.0.0.1";
server.listen(PUERTO_WEB, HOST_WEB, () => {
  log(`Panel web: http://${HOST_WEB ?? "localhost"}:${PUERTO_WEB}`);
  log(simulador ? `Modo SIMULADO (velocidad ×${simulador.velocidad})` : `Abriendo ${conexion.descripcion}…`);
  conexion.abrir();
});

const salir = () => { conexion.cerrar(); server.close(); process.exit(0); };
process.on("SIGINT", salir);
process.on("SIGTERM", salir);
