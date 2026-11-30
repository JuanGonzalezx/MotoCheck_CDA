// Panel web de MotoCheck Lab. Habla con el puente por REST (/api) y Socket.IO.
const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const num = (v, d = 0) => (Number.isFinite(v) ? v.toLocaleString("es-CO", { minimumFractionDigits: d, maximumFractionDigits: d }) : "—");
const fecha = (f) => new Date(f).toLocaleString("es-CO", { dateStyle: "short", timeStyle: "short" });
const hoyISO = () => new Date().toISOString().slice(0, 10);

const ICONOS = {
  luz: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  temp: '<svg viewBox="0 0 24 24"><path d="M14 14.8V5a2 2 0 10-4 0v9.8a4 4 0 104 0z"/><path d="M12 9v7"/></svg>',
  gas: '<svg viewBox="0 0 24 24"><path d="M3 8h11a3 3 0 10-3-3M3 12h15a3 3 0 11-3 3M3 16h7"/></svg>',
};
const ESTACIONES = [
  { tipo: "temp", nombre: "Temperatura", sensor: "DS18B20" },
  { tipo: "luz", nombre: "Faro", sensor: "Fotocelda + servo" },
  { tipo: "gas", nombre: "Gases", sensor: "MQ-2 + servo" },
];
const FASES = {
  CALENTANDO: "Calentando sensor de gases", ESPERA: "Lista para inspeccionar", AVANZANDO: "Banda avanzando",
  DESPLEGANDO: "Desplegando brazo", MIDIENDO: "Midiendo", RETIRANDO: "Retirando brazo",
  SALIENDO: "Moto saliendo", FIN: "Inspección terminada", ERROR: "Error en la línea",
};
const EN_PROCESO = ["AVANZANDO", "DESPLEGANDO", "MIDIENDO", "RETIRANDO", "SALIENDO"];
const VISTAS = {
  vivo: { grupo: "Operación", titulo: "Inspección en vivo", descripcion: "Controla la línea y sigue el vehículo y sus mediciones en tiempo real." },
  historial: { grupo: "Operación", titulo: "Historial", descripcion: "Consulta las inspecciones guardadas, abre su reporte y descarga los datos para el artículo." },
  estadisticas: { grupo: "Análisis", titulo: "Estadísticas", descripcion: "Tasa de aprobación, tiempo de ciclo y repetibilidad de cada prueba (media, desviación y CV)." },
  config: { grupo: "Configuración", titulo: "Umbrales y sensores", descripcion: "Ajusta los criterios de cada prueba, los ángulos de los servos y la velocidad de los motores." },
};
const ETIQUETAS_CFG = {
  temp_min: "E1 temperatura mínima (°C)", temp_max: "E1 temperatura máxima (°C)",
  luz_min: "E2 faro: contraste mínimo (mV)", gas_min: "E3 gases: relación mínima (× base)",
  luz_reposo: "Servo luz: reposo (°)", luz_medida: "Servo luz: medida (°)",
  gas_reposo: "Servo gases: reposo (°)", gas_medida: "Servo gases: medida (°)",
  pwm_banda1: "PWM banda 1 (0–255)", pwm_banda2: "PWM banda 2 (0–255)",
  modo_posicion: "Parada: 0 tiempo · 1 IR · 2 PIR", t_e1: "Tiempo hasta E1 (ms)", t_e2: "Tiempo E1 → E2 (ms)",
  t_e3: "Tiempo E2 → E3 (ms)", t_salida: "Tiempo de salida (ms)", timeout: "Tiempo máximo con sensor (ms)",
};
const FALLAS = { temp: "Motor recalentado", faro: "Faro débil", gas: "Gases insuficientes", atasco: "Atasco antes de E3" };

let estado = null;
let maqueta;
let puenteConectado = false;
let arranqueEnviando = false;
let detencionPendiente = null;
let reloj = null;
let cicloGuardado = null;
let errorArranque = null;
const enLinea = () => puenteConectado && Boolean(estado?.conexion?.conectado);

// ---------- utilidades ----------
function describirPrueba(p) {
  switch (p.tipo) {
    case "luz": return { valor: `${num(Math.abs(p.valor - p.base))} mV`, criterio: `Contraste ≥ ${num(p.min)} mV · ambiente ${num(p.base)} mV` };
    case "temp": return { valor: p.valor <= -999 ? "Sin sensor" : `${num(p.valor, 1)} °C`, criterio: `Entre ${num(p.min)} y ${num(p.max)} °C` };
    case "gas": {
      const limite = p.min == null ? `≤ ×${num(p.max, 2)}` : `≥ ×${num(p.min, 2)}`;
      return { valor: `×${num(p.valor, 2)}`, criterio: `${limite} de la línea base (${num(p.base_mv)} mV)` };
    }
    default: return { valor: String(p.valor), criterio: "" };
  }
}

function api(ruta, opciones = {}) {
  return fetch(ruta, {
    headers: { "Content-Type": "application/json" },
    ...opciones,
    body: opciones.body ? JSON.stringify(opciones.body) : undefined,
  }).then(async (r) => {
    const datos = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(datos.error || `Error ${r.status}`);
    return datos;
  });
}

function aviso(texto, error = false) {
  const m = $("#mensaje");
  m.textContent = texto;
  m.classList.toggle("error", error);
}

const esqueleto = (columnas, filas = 5) =>
  Array.from({ length: filas }, () => `<tr class="esqueleto">${"<td><span></span></td>".repeat(columnas)}</tr>`).join("");

// ---------- navegación ----------
function irA(vista) {
  document.querySelectorAll(".nav-item").forEach((b) => {
    const activa = b.dataset.vista === vista;
    b.classList.toggle("activa", activa);
    if (activa) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  });
  document.querySelectorAll(".vista").forEach((v) => v.classList.toggle("activa", v.id === `vista-${vista}`));
  const v = VISTAS[vista];
  $("#miga").innerHTML = `${esc(v.grupo)} / <b>${esc(v.titulo)}</b>`;
  $("#titulo").textContent = v.titulo;
  $("#descripcion").textContent = v.descripcion;
  const acciones = $("#acciones-encabezado");
  acciones.innerHTML = "";
  if (vista === "historial") {
    acciones.innerHTML = `<button class="boton" id="btn-csv"><svg viewBox="0 0 24 24"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>Descargar CSV</button>`;
    $("#btn-csv").addEventListener("click", descargarCsv);
    cargarHistorial();
  }
  if (vista === "estadisticas") {
    acciones.innerHTML = `<button class="boton" id="btn-actualizar"><svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 11-2.3-5.7M20 4v5h-5"/></svg>Actualizar</button>`;
    $("#btn-actualizar").addEventListener("click", cargarEstadisticas);
    cargarEstadisticas();
  }
  if (vista === "config") cargarConfig();
}
document.querySelectorAll(".nav-item").forEach((b) => b.addEventListener("click", () => irA(b.dataset.vista)));

// ---------- en vivo ----------
function pintarEstaciones(ciclo) {
  const estaciones = ESTACIONES.map((e, i) => {
    const prueba = ciclo?.pruebas?.find((p) => p.tipo === e.tipo);
    if (prueba) {
      const datos = describirPrueba(prueba);
      if (e.tipo === "luz") {
        datos.valor = `${num(prueba.valor)} mV`;
        datos.criterio = `Contraste ${num(Math.abs(prueba.valor - prueba.base))} mV · mínimo ${num(prueba.min)} mV`;
      }
      return { clase: prueba.ok ? "ok" : "falla", chip: prueba.ok ? "Pasa" : "No pasa", ...datos };
    }
    const activa = !ciclo?.resultado && ciclo?.estacion === i + 1 && EN_PROCESO.includes(ciclo.fase) && ciclo.fase !== "SALIENDO";
    return activa
      ? { clase: enLinea() ? "proceso" : "", chip: enLinea() ? FASES[ciclo.fase] : "Sin conexión", valor: "—", criterio: enLinea() ? "Prueba en curso" : "Seguimiento en pausa" }
      : { clase: "", chip: ciclo?.resultado ? "Sin prueba" : "Pendiente", valor: "—", criterio: ciclo?.resultado ? "Prueba sin registro" : "Esperando el vehículo" };
  });
  $("#progreso").innerHTML = estaciones.map((s) => `<div class="paso ${s.clase}"></div>`).join("");
  $("#estaciones").innerHTML = ESTACIONES.map((e, i) => {
    const s = estaciones[i];
    return `<article class="estacion ${s.clase}">
      <div class="estacion-cabeza">
        <span class="icono" aria-hidden="true">${ICONOS[e.tipo]}</span>
        <div><span class="num">E${i + 1} · ${esc(e.sensor)}</span><h3 class="nombre">${esc(e.nombre)}</h3></div>
        <span class="chip">${esc(s.chip)}</span>
      </div>
      <span class="valor">${esc(s.valor)}</span>
      <span class="criterio">${esc(s.criterio)}</span>
    </article>`;
  }).join("");
}

function actualizarMandos() {
  const fase = estado?.linea?.fase;
  const arranquePendiente = estado?.control?.arranque_pendiente;
  const libre = estado?.control?.puede_iniciar ?? ["ESPERA", "FIN", "ERROR"].includes(fase);
  $("#btn-iniciar").disabled = !enLinea() || !libre || arranqueEnviando || Boolean(detencionPendiente);
  $("#btn-detener").disabled = !enLinea() || (!EN_PROCESO.includes(fase) && !arranquePendiente && !estado?.actual)
    || Boolean(detencionPendiente);
}

function pintarFase() {
  const { fase, estacion } = estado?.linea ?? {};
  const texto = !puenteConectado ? "Sin conexión al puente"
    : !enLinea() ? "Controlador desconectado"
    : estado.control?.arranque_pendiente ? "Iniciando inspección"
    : FASES[fase] ?? "Sincronizando controlador";
  $("#fase").textContent = texto;
  $("#fase-detalle").textContent = enLinea() && estacion && EN_PROCESO.includes(fase) && fase !== "SALIENDO" ? `· E${estacion}` : "";
  const chip = $("#chip-fase");
  chip.textContent = enLinea() ? texto : "Sin conexión";
  chip.className = `chip-fase ${!enLinea() || fase === "ERROR" ? "falla" : EN_PROCESO.includes(fase) ? "proceso" : ["ESPERA", "FIN"].includes(fase) ? "ok" : ""}`;
  actualizarMandos();
}

function pintarIndicadores() {
  const c = estado?.conexion, a = estado?.almacen;
  $("#ind-ctrl").textContent = !puenteConectado ? "Puente desconectado"
    : !enLinea() ? "Arduino desconectado" : c.modo === "simulado" ? "Simulador activo" : `Arduino · ${c.descripcion}`;
  $("#punto-ctrl").className = `punto ${enLinea() ? (c.modo === "simulado" ? "aviso" : "ok") : "falla"}`;
  $("#maqueta-origen").textContent = !enLinea() ? "Visualización en pausa · sin conexión"
    : c.modo === "simulado" ? "Datos del simulador" : "Datos del Arduino · recorrido estimado";
  if (a?.tipo === "mongodb") {
    $("#ind-nube").textContent = a.conectado ? `MongoDB Atlas${a.pendientes ? ` · ${a.pendientes} pendientes` : ""}` : "Atlas sin conexión (guardando local)";
    $("#punto-nube").className = `punto ${a.conectado ? "ok" : "falla"}`;
  } else {
    $("#ind-nube").textContent = "Datos en archivo local";
    $("#punto-nube").className = "punto aviso";
  }
}

function pintarFallas() {
  const panel = $("#panel-fallas");
  panel.hidden = !estado?.fallas;
  if (!estado?.fallas) return;
  if (!$("#fallas").children.length) {
    $("#fallas").innerHTML = Object.entries(FALLAS).map(([k, t]) =>
      `<label class="interruptor">${esc(t)}<input type="checkbox" data-falla="${k}"></label>`).join("");
  }
  document.querySelectorAll("[data-falla]").forEach((input) => {
    input.checked = Boolean(estado.fallas[input.dataset.falla]);
    input.disabled = !enLinea();
  });
}
$("#fallas").addEventListener("change", (ev) => {
  const k = ev.target.dataset.falla;
  if (k) api("/api/simulador/fallas", { method: "POST", body: { [k]: ev.target.checked } }).catch((e) => {
    pintarFallas();
    aviso(e.message, true);
  });
});

function mostrarResultado(doc) {
  const textos = { aprobada: "Aprobada", rechazada: "Rechazada", error: "Error en la línea", detenida: "Detenida" };
  const r = $("#resultado");
  if (!Object.hasOwn(textos, doc?.resultado)) {
    r.className = "resultado oculto";
    return;
  }
  r.className = `resultado ${doc.resultado}`;
  const resumen = `${doc.placa} · ${textos[doc.resultado]}${doc.motivo ? ` — ${doc.motivo}` : ""}`;
  if ($("#resultado-texto").textContent !== resumen) $("#resultado-texto").textContent = resumen;
  $("#btn-reporte-ciclo").hidden = !(doc.guardado || (doc.id && doc.id === cicloGuardado?.id));
}
$("#btn-reporte-ciclo").addEventListener("click", () => {
  const ciclo = estado?.ciclo ?? cicloGuardado;
  if (ciclo?.id) abrirCertificado(ciclo.id).catch((e) => aviso(e.message, true));
});

function registrarEvento(ev) {
  const li = document.createElement("li");
  const { evt, ts, ...resto } = ev;
  li.innerHTML = `<time>${new Date(ts).toLocaleTimeString("es-CO", { hour12: false })}</time><span><b>${esc(evt)}</b> ${esc(JSON.stringify(resto))}</span>`;
  const lista = $("#eventos");
  lista.prepend(li);
  while (lista.children.length > 60) lista.lastChild.remove();
}

$("#form-inicio").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  if ($("#btn-iniciar").disabled) return;
  arranqueEnviando = true;
  actualizarMandos();
  aviso("Esperando confirmación del controlador…");
  try {
    await api("/api/inspecciones", { method: "POST", body: { placa: $("#placa").value } });
  } catch (e) {
    aviso(e.message, true);
  } finally {
    arranqueEnviando = false;
    actualizarMandos();
  }
});

function terminarDetencion() {
  clearTimeout(detencionPendiente?.espera);
  detencionPendiente = null;
  actualizarMandos();
}

$("#btn-detener").addEventListener("click", async () => {
  if ($("#btn-detener").disabled) return;
  const solicitud = { espera: setTimeout(() => {
    terminarDetencion();
    aviso("El controlador aún no confirma la parada.", true);
  }, 4000) };
  detencionPendiente = solicitud;
  actualizarMandos();
  aviso("Esperando confirmación de parada…");
  try {
    await api("/api/stop", { method: "POST" });
  } catch (e) {
    if (detencionPendiente === solicitud) {
      terminarDetencion();
      aviso(e.message, true);
    }
  }
});

// ---------- historial ----------
let historial = [];
async function cargarHistorial() {
  $("#tabla-historial").innerHTML = esqueleto(7);
  historial = await api(`/api/inspecciones?limite=1000&placa=${encodeURIComponent($("#buscar").value)}`);
  pintarHistorial();
}

function filtrarHistorial() {
  const res = $("#filtro-resultado").value, desde = $("#desde").value, hasta = $("#hasta").value;
  return historial.filter((d) => {
    const dia = new Date(d.inicio).toLocaleDateString("en-CA");  // AAAA-MM-DD en hora local
    return (!res || d.resultado === res) && (!desde || dia >= desde) && (!hasta || dia <= hasta);
  });
}

function pintarHistorial() {
  const celda = (d, tipo) => {
    const p = d.pruebas.find((x) => x.tipo === tipo);
    if (!p) return "<td>—</td>";
    return `<td class="${p.ok ? "marca-ok" : "marca-falla"}">${esc(describirPrueba(p).valor)}</td>`;
  };
  const filas = filtrarHistorial();
  $("#tabla-historial").innerHTML = filas.map((d) => `<tr data-id="${esc(d.id)}">
    <td>${fecha(d.inicio)}</td><td class="placa">${esc(d.placa)}</td>
    <td><span class="insignia ${d.resultado}">${esc(d.resultado)}</span></td>
    ${celda(d, "temp")}${celda(d, "luz")}${celda(d, "gas")}
    <td>${num(d.duracion_ms / 1000, 1)} s</td></tr>`).join("")
    || `<tr><td colspan="7" class="vacio">No hay inspecciones con estos filtros.</td></tr>`;
}

let temporizadorBusqueda;
$("#buscar").addEventListener("input", () => { clearTimeout(temporizadorBusqueda); temporizadorBusqueda = setTimeout(cargarHistorial, 250); });
["#filtro-resultado", "#desde", "#hasta"].forEach((s) => $(s).addEventListener("change", pintarHistorial));
$("#btn-todas").addEventListener("click", () => { $("#desde").value = ""; $("#hasta").value = ""; pintarHistorial(); });
$("#tabla-historial").addEventListener("click", (ev) => {
  const tr = ev.target.closest("tr[data-id]");
  if (tr) abrirCertificado(tr.dataset.id);
});

async function descargarCsv() {
  const docs = await api("/api/inspecciones?limite=1000");
  const n = (v) => (Number.isFinite(v) ? String(v).replace(".", ",") : "");
  const cab = ["id", "placa", "resultado", "inicio", "duracion_s", "temp_c", "temp_ok", "luz_mv", "luz_base_mv", "luz_ok",
    "gas_rel", "gas_ok", "motivo", "origen", "firmware"];
  const filas = docs.map((d) => {
    const p = Object.fromEntries(d.pruebas.map((x) => [x.tipo, x]));
    return [d.id, d.placa, d.resultado, new Date(d.inicio).toISOString(), n(d.duracion_ms / 1000),
      n(p.temp?.valor), p.temp?.ok ?? "", n(p.luz?.valor), n(p.luz?.base), p.luz?.ok ?? "",
      n(p.gas?.valor), p.gas?.ok ?? "",
      d.motivo ?? "", d.origen, d.firmware ?? ""].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";");
  });
  const blob = new Blob(["﻿" + [cab.join(";"), ...filas].join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `motocheck_inspecciones_${hoyISO()}.csv` });
  a.click();
  URL.revokeObjectURL(a.href);
}

// ---------- reporte ----------
async function abrirCertificado(id) {
  const d = await api(`/api/inspecciones/${encodeURIComponent(id)}`);
  const titulo = { aprobada: "Aprobada", rechazada: "Rechazada", error: "No concluida (error)", detenida: "No concluida (detenida)" }[d.resultado];
  $("#certificado").innerHTML = `
    <div class="cert-cabeza">
      <div><h2>Reporte de preinspección</h2><p class="sutil">MotoCheck Lab · Universidad de Caldas</p>
        <p class="sutil">${fecha(d.inicio)} · ${num(d.duracion_ms / 1000, 1)} s · origen ${esc(d.origen)} · firmware ${esc(d.firmware ?? "—")}</p></div>
      <span class="cert-placa">${esc(d.placa)}</span>
    </div>
    <div class="resultado ${d.resultado}">Resultado: ${titulo}${d.motivo ? ` — ${esc(d.motivo)}` : ""}</div>
    <div class="tabla-tarjeta"><table class="tabla"><thead><tr><th>Estación</th><th>Medida</th><th>Criterio</th><th>Resultado</th></tr></thead><tbody>
    ${ESTACIONES.map((e) => {
      const p = d.pruebas.find((x) => x.tipo === e.tipo);
      if (!p) return `<tr><td>${esc(e.nombre)}</td><td>—</td><td>—</td><td>No evaluada</td></tr>`;
      const t = describirPrueba(p);
      return `<tr><td>${esc(e.nombre)}</td><td>${esc(t.valor)}</td><td style="white-space:normal">${esc(t.criterio)}</td><td class="${p.ok ? "marca-ok" : "marca-falla"}">${p.ok ? "Pasa" : "No pasa"}</td></tr>`;
    }).join("")}</tbody></table></div>
    <p class="cert-aviso">Prototipo académico. Resultado indicativo con umbrales experimentales; no reemplaza la Revisión Técnico-Mecánica y de Emisiones Contaminantes, que solo realizan los CDA acreditados por ONAC.</p>`;
  $("#dialogo-certificado").showModal();
}

// ---------- estadísticas ----------
async function cargarEstadisticas() {
  $("#tabla-pruebas").innerHTML = esqueleto(7, 4);
  const e = await api("/api/estadisticas");
  const kpi = (t, v, destacado = false) => `<div class="kpi ${destacado ? "destacado" : ""}"><span>${t}</span><strong>${v}</strong></div>`;
  $("#kpis").innerHTML = [
    kpi("Inspecciones", num(e.total)),
    kpi("Tasa de aprobación", e.tasa_aprobacion == null ? "—" : `${num(e.tasa_aprobacion * 100, 1)} %`, true),
    kpi("Tiempo de ciclo medio", e.duracion_media_ms == null ? "—" : `${num(e.duracion_media_ms / 1000, 1)} s`),
    kpi("Rechazadas", num(e.rechazadas)),
    kpi("Errores / detenidas", `${num(e.errores)} / ${num(e.detenidas)}`),
  ].join("");
  const dec = { luz: 0, temp: 2, gas: 2 };
  const unidad = { luz: " mV", temp: " °C", gas: "" };
  $("#tabla-pruebas").innerHTML = ESTACIONES.map(({ tipo, nombre }) => {
    const p = e.por_prueba[tipo];
    if (!p) return `<tr><td>${nombre}</td><td colspan="6" class="sutil">Sin datos</td></tr>`;
    return `<tr><td><b>${nombre}</b></td><td>${num(p.total)}</td><td>${num(p.fallas)}</td><td>${num((100 * p.fallas) / p.total, 1)} %</td>
      <td>${num(p.media, dec[tipo])}${unidad[tipo]}</td><td>${num(p.desviacion, dec[tipo])}</td><td>${num(p.cv_pct, 1)} %</td></tr>`;
  }).join("");
}

// ---------- configuración ----------
async function cargarConfig() {
  const c = await api("/api/config");
  $("#form-config").innerHTML = Object.entries(c.claves).map(([k, def]) => {
    const v = c.guardada[k] ?? c.dispositivo?.[k] ?? def.defecto;
    return `<div class="campo"><label for="cfg-${k}">${esc(ETIQUETAS_CFG[k] ?? k)}</label>
      <div class="fila-input"><input id="cfg-${k}" type="number" step="any" min="${def.min}" max="${def.max}" value="${esc(v)}">
      <button type="button" class="boton" data-guardar="${k}">Guardar</button></div></div>`;
  }).join("");
  api("/api/puertos").then((p) => { $("#puertos").textContent = p.map((x) => `${x.ruta}  ${x.fabricante}`).join("\n") || "Ninguno"; })
    .catch((e) => { $("#puertos").textContent = e.message; });
}
$("#form-config").addEventListener("click", async (ev) => {
  const boton = ev.target.closest("[data-guardar]");
  if (!boton) return;
  const k = boton.dataset.guardar;
  try {
    await api("/api/config", { method: "POST", body: { clave: k, valor: $(`#cfg-${k}`).value } });
    boton.textContent = "✓ Guardado";
    setTimeout(() => { boton.textContent = "Guardar"; }, 1400);
  } catch (e) { alert(e.message); }
});
$("#btn-leer").addEventListener("click", () => api("/api/leer", { method: "POST" }).catch((e) => { $("#lecturas").textContent = e.message; }));

// ---------- tiempo real ----------
function mostrarTiempo() {
  const ciclo = estado?.ciclo ?? estado?.actual;
  if (!ciclo?.inicio || !reloj) {
    $("#duracion-ciclo").textContent = "0,0 s";
    return;
  }
  if (!ciclo.resultado && !enLinea()) return;
  const escala = estado.conexion?.velocidad ?? 1;
  const transcurrido = ciclo.fin
    ? Date.parse(ciclo.fin) - Date.parse(ciclo.inicio)
    : reloj.servidor + performance.now() - reloj.recepcion - Date.parse(ciclo.inicio);
  const lapso = ciclo.duracion_ms ?? Math.max(0, transcurrido) * escala;
  $("#duracion-ciclo").textContent = `${num(lapso / 1000, 1)} s`;
}

function pintarVivo() {
  const ciclo = estado?.ciclo ?? estado?.actual;
  pintarFase();
  pintarIndicadores();
  pintarFallas();
  pintarEstaciones(ciclo);
  $("#placa-en-ciclo").textContent = ciclo?.placa ?? "—";
  mostrarTiempo();
  mostrarResultado(ciclo ?? cicloGuardado);
  if (estado?.lecturas) $("#lecturas").textContent = JSON.stringify(estado.lecturas, null, 2);
  if (estado) maqueta?.actualizar({ ...estado, enLinea: enLinea() });
}

import("./maqueta.js")
  .then(({ montarMaqueta }) => {
    maqueta = montarMaqueta($("#maqueta-3d"));
    if (estado) maqueta.actualizar({ ...estado, enLinea: enLinea() });
  })
  .catch(() => {
    const mensaje = document.createElement("p");
    mensaje.className = "maqueta-espera";
    mensaje.textContent = "La vista 3D no está disponible. Puedes seguir el ciclo en las lecturas de cada estación.";
    $("#maqueta-3d").replaceChildren(mensaje);
  });

// El panel se sirve desde el puente junto con la conexión en tiempo real.
const socket = typeof io === "undefined" ? { on() {} } : io();
socket.on("estado", (s) => {
  puenteConectado = true;
  estado = s;
  reloj = { servidor: s.hora_servidor ?? Date.now(), recepcion: performance.now() };
  if (!enLinea() && detencionPendiente) {
    terminarDetencion();
    aviso("Se perdió la conexión antes de confirmar la parada.", true);
  }
  if (s.control?.error_arranque !== errorArranque) {
    errorArranque = s.control?.error_arranque;
    if (errorArranque) aviso(errorArranque, true);
  }
  pintarVivo();
});
socket.on("evento", (ev) => {
  registrarEvento(ev);
  if (ev.evt === "inicio") aviso(`Inspección de ${ev.placa} iniciada.`);
  if (ev.evt === "detenido") {
    terminarDetencion();
    aviso("El controlador confirmó la parada.");
  }
  if (ev.evt === "rechazado") aviso(`El Arduino rechazó el comando: ${ev.motivo}`, true);
});
socket.on("inspeccion", (doc) => {
  cicloGuardado = doc;
  mostrarResultado(estado?.ciclo ?? estado?.actual ?? doc);
  if ($("#vista-historial").classList.contains("activa")) cargarHistorial();
});
socket.on("disconnect", () => {
  puenteConectado = false;
  maqueta?.conectar(false);
  if (detencionPendiente) {
    terminarDetencion();
    aviso("Se perdió la conexión antes de confirmar la parada.", true);
  }
  pintarVivo();
});

pintarEstaciones();
irA("vivo");
setInterval(mostrarTiempo, 125);
