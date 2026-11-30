// Arduino virtual: responde a los mismos comandos y emite los mismos eventos que
// firmware/motocheck_uno (docs/specs/protocolo_serial.md), con tiempos reales
// divididos por `velocidad`. Sirve para desarrollar el panel sin hardware.
// Estaciones: E1 temperatura (sin servo), E2 faro (servo de luz), E3 gases (servo de gases).
import { EventEmitter } from "node:events";
import { configPorDefecto, validarCfg } from "./protocolo.js";

const T = { servo: 700, medida: [4000, 1500, 4000], calentamiento: 3000 };
const TRAMOS = ["t_e1", "t_e2", "t_e3"];

const azar = (media, desv) => {
  // Box-Muller
  const u = 1 - Math.random(), v = Math.random();
  return media + desv * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};
const r = (x, d = 0) => Number(x.toFixed(d));

export class Simulador extends EventEmitter {
  constructor({ velocidad = 1 } = {}) {
    super();
    this.velocidad = Math.max(0.1, Number(velocidad) || 1);
    this.cfg = configPorDefecto();
    this.fallas = { faro: false, temp: false, gas: false, atasco: false };
    this.fase = "CALENTANDO";
    this.estacion = 1;
    this.ciclo = 0;          // cambia con cada START/STOP para cancelar el ciclo anterior
    this.abierto = false;
  }

  get descripcion() { return "simulado"; }

  abrir() {
    this.abierto = true;
    setTimeout(() => {
      this.enviar({ evt: "hola", equipo: "MotoCheck Lab", version: "0.4-sim" });
      this.enviarConfig();
      this.estado("CALENTANDO", 1);
      setTimeout(() => this.fase === "CALENTANDO" && this.estado("ESPERA", 1), T.calentamiento / this.velocidad);
    }, 50);
    this.emit("abierto");
  }

  cerrar() { this.abierto = false; this.ciclo++; }

  enviar(obj) { if (this.abierto) this.emit("linea", JSON.stringify(obj)); }

  estado(fase, estacion) {
    this.fase = fase;
    this.estacion = estacion;
    this.enviar({ evt: "estado", fase, estacion });
  }

  enviarConfig() { this.enviar({ evt: "config", ...this.cfg }); }

  escribir(linea) {
    const c = String(linea).trim();
    if (c.startsWith("START;")) {
      if (["ESPERA", "FIN", "ERROR"].includes(this.fase)) this.inspeccionar(c.slice(6));
      else this.enviar({ evt: "rechazado", motivo: `linea ocupada (${this.fase})` });
    } else if (c === "STOP") {
      this.ciclo++;
      this.enviar({ evt: "detenido" });
      this.estado("ESPERA", this.estacion);
    } else if (c.startsWith("CFG;")) {
      const [clave, valor] = c.slice(4).split("=");
      const v = validarCfg(clave, valor);
      if (v.error) this.enviar({ evt: "cfg", ok: false, clave });
      else {
        this.cfg[clave] = v.valor;
        this.enviar({ evt: "cfg", ok: true, clave, valor: v.valor });
      }
    } else if (c === "CONFIG") {
      this.enviarConfig();
    } else if (c === "PING") {
      this.enviar({ evt: "pong", estado: this.fase });
    } else if (c === "LEER") {
      this.enviar({ evt: "lecturas", luz_mv: r(azar(1800, 20)), gas_mv: r(azar(410, 10)), temp_c: r(azar(23, 0.3), 2), pos: [0, 0, 0], boton: false });
    } else if (c) {
      this.enviar({ evt: "rechazado", motivo: "comando desconocido" });
    }
    return this.abierto;
  }

  async inspeccionar(placa) {
    const ciclo = ++this.ciclo;
    const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms / this.velocidad));
    const vivo = () => ciclo === this.ciclo && this.abierto;
    const t0 = Date.now();
    const base = { luz_mv: r(azar(1800, 20)), gas_mv: r(azar(410, 12)) };
    const resultados = [];

    await esperar(1100);
    if (!vivo()) return;
    this.enviar({ evt: "base", ...base });
    this.enviar({ evt: "inicio", placa });

    for (let e = 1; e <= 3; e++) {
      this.estado("AVANZANDO", e);
      if (this.fallas.atasco && e === 3) {
        await esperar(this.cfg.timeout);
        if (!vivo()) return;
        this.enviar({ evt: "error", estacion: e, motivo: "el carro no llego a la estacion" });
        this.estado("ERROR", e);
        return;
      }
      await esperar(this.cfg[TRAMOS.at(e - 1)]);
      if (!vivo()) return;
      const conServo = e > 1;
      if (conServo) {
        this.estado("DESPLEGANDO", e);
        await esperar(T.servo);
        if (!vivo()) return;
      }
      this.estado("MIDIENDO", e);
      await esperar(T.medida.at(e - 1));
      if (!vivo()) return;
      const msg = this.medir(e, base);
      this.enviar({ evt: "prueba", ...msg });
      resultados.push(msg.ok);
      if (conServo) {
        this.estado("RETIRANDO", e);
        await esperar(T.servo);
        if (!vivo()) return;
      }
    }
    this.estado("SALIENDO", 3);
    await esperar(this.cfg.t_salida);
    if (!vivo()) return;
    this.enviar({
      evt: "fin", placa, aprobada: resultados.every(Boolean), pruebas: resultados,
      duracion_ms: Math.round((Date.now() - t0) * this.velocidad),
    });
    this.estado("FIN", 3);
  }

  medir(e, base) {
    const c = this.cfg, f = this.fallas;
    if (e === 1) {
      const valor = r(f.temp ? azar(72, 1) : azar(28, 2), 2);
      return { tipo: "temp", valor, unidad: "C", min: c.temp_min, max: c.temp_max, ok: valor >= c.temp_min && valor <= c.temp_max };
    }
    if (e === 2) {
      // El módulo de la fotocelda baja su voltaje con más luz: el faro resta
      const valor = r(base.luz_mv - (f.faro ? azar(60, 20) : azar(900, 60)));
      return { tipo: "luz", valor, base: base.luz_mv, unidad: "mV", min: c.luz_min, ok: Math.abs(valor - base.luz_mv) >= c.luz_min, n: 30 };
    }
    const valor = r(f.gas ? azar(1.10, 0.02) : azar(1.51, 0.02), 2);
    return { tipo: "gas", valor, base_mv: base.gas_mv, unidad: "rel", min: c.gas_min, ok: base.gas_mv > 0 && valor >= c.gas_min, n: 80 };
  }
}
