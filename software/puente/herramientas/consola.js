// Consola serial para probar el Arduino sin el monitor del IDE (la usan el equipo y Codex).
//
//   node herramientas/consola.js --puertos
//       lista los puertos serie (el Arduino aparece como CH340 / wch)
//   node herramientas/consola.js COM10 s@3000 s l@4000 z
//       abre COM10 a 115200, espera el arranque y envía cada comando;
//       "@ms" = cuánto escuchar después de ese comando (por defecto 1500 ms)
//   node herramientas/consola.js COM10
//       modo interactivo: lo que se escribe se envía, Ctrl+C para salir
//
// Todo lo que responde el Arduino se imprime tal cual. Código de salida 1 si no se pudo abrir el puerto.
import readline from "node:readline";
import { SerialPort } from "serialport";
import { ReadlineParser } from "@serialport/parser-readline";

const args = process.argv.slice(2);
const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));
const hora = () => new Date().toLocaleTimeString("es-CO", { hour12: false });

if (!args.length || args[0] === "--ayuda") {
  console.log("Uso: node herramientas/consola.js --puertos | <PUERTO> [comando[@ms] ...]");
  process.exit(args.length ? 0 : 1);
}

if (args[0] === "--puertos") {
  const puertos = await SerialPort.list();
  if (!puertos.length) console.log("No hay puertos serie. ¿Está conectado el Arduino con un cable de datos?");
  for (const p of puertos) {
    const arduino = /wch|ch340|1a86|arduino/i.test(`${p.manufacturer} ${p.vendorId} ${p.friendlyName ?? ""}`);
    console.log(`${p.path}\t${p.manufacturer ?? ""}${arduino ? "\t<- probablemente el Arduino" : ""}`);
  }
  process.exit(0);
}

const [ruta, ...comandos] = args;
const puerto = new SerialPort({ path: ruta, baudRate: 115200, autoOpen: false });
puerto.pipe(new ReadlineParser({ delimiter: "\n" })).on("data", (l) => console.log(`[${hora()}] ← ${l.trimEnd()}`));
puerto.on("error", (e) => console.error(`Error serial: ${e.message}`));

try {
  await new Promise((ok, mal) => puerto.open((e) => (e ? mal(e) : ok())));
} catch (e) {
  console.error(`No se pudo abrir ${ruta}: ${e.message}`);
  console.error("Revise: puerto correcto, monitor serie del IDE cerrado, DIP 3 y 4 en ON, cable de datos.");
  process.exit(1);
}
console.log(`[${hora()}] Abierto ${ruta} a 115200. Esperando el arranque del Arduino…`);
await dormir(2500);  // al abrir el puerto el Arduino se reinicia

const enviar = (c) => {
  console.log(`[${hora()}] → ${c}`);
  puerto.write(`${c}\n`);
};

if (comandos.length) {
  for (const item of comandos) {
    const [c, ms] = item.split("@");
    enviar(c);
    await dormir(Number(ms) || 1500);
  }
  puerto.close(() => process.exit(0));
} else {
  console.log("Modo interactivo: escriba un comando y Enter (Ctrl+C para salir).");
  const rl = readline.createInterface({ input: process.stdin });
  rl.on("line", (l) => enviar(l.trim()));
  rl.on("close", () => puerto.close(() => process.exit(0)));
}
