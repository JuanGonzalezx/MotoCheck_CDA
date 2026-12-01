// Genera los diagramas SVG del informe final (3 estaciones, 2 bandas, Arduino UNO).
// Uso: node generar_figuras.cjs && for f in fig_*.svg; do rsvg-convert -z 2 "$f" -o "${f%.svg}.png"; done
const fs = require("fs");
const path = require("path");

const C = {
  tinta: "#1f2933", gris: "#52606d", suave: "#9aa5b1", linea: "#3e4c59",
  ent: "#e8f1fb", entB: "#2b6cb0", sal: "#eaf7ee", salB: "#2f855a",
  ctl: "#fff4e5", ctlB: "#c05621", sup: "#f3effa", supB: "#6b46c1",
  pot: "#fdecec", potB: "#c53030", b1: "#2c6e9b", b2: "#7b2d3b",
};
const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const svg = (w, h, cuerpo) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="Arial, Helvetica, sans-serif">
<defs>
  <marker id="f" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${C.linea}"/></marker>
  <marker id="fr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${C.potB}"/></marker>
</defs>
<rect width="${w}" height="${h}" fill="#fff"/>
${cuerpo}
</svg>`;
const texto = (x, y, t, o = {}) => `<text x="${x}" y="${y}" font-size="${o.s ?? 18}" fill="${o.c ?? C.tinta}"${o.b ? ' font-weight="bold"' : ""}${o.a ? ` text-anchor="${o.a}"` : ""}${o.i ? ' font-style="italic"' : ""}>${esc(t)}</text>`;
const caja = (x, y, w, h, fill, stroke, o = {}) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.r ?? 10}" fill="${fill}" stroke="${stroke}" stroke-width="${o.sw ?? 2}"${o.d ? ' stroke-dasharray="7 5"' : ""}/>`;
const flecha = (x1, y1, x2, y2, o = {}) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${o.c ?? C.linea}" stroke-width="${o.w ?? 2.2}" marker-end="url(#${o.m ?? "f"})"${o.both ? ` marker-start="url(#${o.m ?? "f"})"` : ""}${o.d ? ' stroke-dasharray="7 5"' : ""}/>`;
const ruta = (d, o = {}) => `<path d="${d}" fill="none" stroke="${o.c ?? C.linea}" stroke-width="${o.w ?? 2.2}" marker-end="url(#${o.m ?? "f"})"${o.d ? ' stroke-dasharray="7 5"' : ""}/>`;
// Burbuja ISA-5.1 de instrumento en campo (círculo sin línea)
const isa = (x, y, letras, num, o = {}) => `<circle cx="${x}" cy="${y}" r="${o.r ?? 30}" fill="#fff" stroke="${o.c ?? C.tinta}" stroke-width="2"/>${o.panel ? `<line x1="${x - 30}" y1="${y}" x2="${x + 30}" y2="${y}" stroke="${C.tinta}" stroke-width="1.5"/>` : ""}${texto(x, y - 3, letras, { s: 15, b: true, a: "middle" })}${texto(x, y + 16, num, { s: 13, a: "middle" })}`;

const out = {};

// ---------------- Figura: arquitectura ----------------
{
  const item = (x, y, w, tag, nombre, pin, borde) => caja(x, y, w, 50, "#fff", borde, { r: 8, sw: 1.5 }) +
    texto(x + 14, y + 22, tag, { s: 14, b: true, c: borde }) + texto(x + 14, y + 41, nombre, { s: 15 }) + texto(x + w - 12, y + 31, pin, { s: 14, c: C.gris, a: "end" });
  let s = texto(700, 40, "Arquitectura de MotoCheck Lab", { s: 26, b: true, a: "middle" });
  // Entradas
  s += caja(30, 70, 360, 390, C.ent, C.entB);
  s += texto(210, 102, "ENTRADAS · sensores", { s: 19, b: true, c: C.entB, a: "middle" });
  const ent = [["TT-101", "DS18B20 · temperatura (E1)", "D7"], ["XT-201", "Fotocelda LDR · faro (E2)", "A0"], ["AT-301", "MQ-2 · gases (E3)", "A1"],
    ["ZS-101…301", "PIR HC-SR501 ×3 · presencia", "D2–D4"], ["HS-001", "Pulsador de inicio (opcional)", "A5"]];
  ent.forEach(([t, n, p], i) => { s += item(48, 120 + i * 62, 324, t, n, p, C.entB); });
  s += texto(48, 446, "2 analógicas (ADC 10 bits) · 1-Wire · 4 digitales", { s: 13, c: C.gris });
  // Controlador
  s += caja(500, 140, 400, 250, C.ctl, C.ctlB, { sw: 3 });
  s += texto(700, 176, "UC-001 · Arduino UNO+WiFi R3", { s: 20, b: true, c: C.ctlB, a: "middle" });
  s += texto(700, 199, "ATmega328P a 16 MHz · firmware v0.4-uno", { s: 14, c: C.gris, a: "middle" });
  ["Máquina de estados no bloqueante", "3 estaciones secuenciales, 2 bandas", "Línea base + promedio de muestras", "Decisión ON-OFF por umbral", "Paradas por tiempo calibrado", "Retorno seguro: STOP y timeout"].forEach((t, i) => { s += texto(700, 232 + i * 25, t, { s: 16, a: "middle" }); });
  // Salidas
  s += caja(1010, 70, 360, 390, C.sal, C.salB);
  s += texto(1190, 102, "SALIDAS · actuadores", { s: 19, b: true, c: C.salB, a: "middle" });
  const sal = [["SY-001 + M-001", "L298N canal A · banda 1", "D5"], ["SY-001 + M-002", "L298N canal B · banda 2", "D6"], ["ZY-201 / ZY-301", "Servos SG90 · faro / gases", "D9, D10"],
    ["XL-101…302", "LEDs verde/rojo ×3", "D8 D11 D12 D13 A2 A3"], ["XA-001", "Buzzer · resultado global", "A4"]];
  sal.forEach(([t, n, p], i) => { s += item(1028, 120 + i * 62, 324, t, n, p.length > 8 ? "" : p, C.salB); if (p.length > 8) s += texto(1340, 142 + i * 62, p, { s: 13, c: C.gris, a: "end" }); });
  s += texto(1028, 446, "PWM ≈ 980 Hz en D5–D6 · servos a 50 Hz", { s: 13, c: C.gris });
  s += flecha(390, 265, 498, 265) + flecha(902, 265, 1008, 265);
  // Supervisión
  s += caja(30, 520, 1340, 190, C.sup, C.supB);
  s += texto(1350, 552, "SUPERVISIÓN Y NUBE (PC del laboratorio)", { s: 19, b: true, c: C.supB, a: "end" });
  s += caja(60, 575, 360, 110, "#fff", C.supB, { sw: 1.5 });
  s += texto(240, 605, "Puente Node.js", { s: 18, b: true, a: "middle" }) + texto(240, 630, "serialport · Express · Socket.IO", { s: 14, c: C.gris, a: "middle" }) + texto(240, 653, "valida placas, guarda y reenvía", { s: 14, c: C.gris, a: "middle" }) + texto(240, 673, "los umbrales al reiniciar", { s: 14, c: C.gris, a: "middle" });
  s += caja(520, 575, 360, 110, "#fff", C.supB, { sw: 1.5 });
  s += texto(700, 605, "Panel web (tipo SCADA)", { s: 18, b: true, a: "middle" }) + texto(700, 630, "maqueta 3D en Three.js, lecturas", { s: 14, c: C.gris, a: "middle" }) + texto(700, 653, "por estación, historial, umbrales", { s: 14, c: C.gris, a: "middle" }) + texto(700, 673, "y estadísticas", { s: 14, c: C.gris, a: "middle" });
  s += caja(980, 575, 360, 110, "#fff", C.supB, { sw: 1.5 });
  s += texto(1160, 605, "MongoDB Atlas (nube)", { s: 18, b: true, a: "middle" }) + texto(1160, 630, "colección de inspecciones", { s: 14, c: C.gris, a: "middle" }) + texto(1160, 653, "respaldo en archivo local y", { s: 14, c: C.gris, a: "middle" }) + texto(1160, 673, "sincronización al reconectar", { s: 14, c: C.gris, a: "middle" });
  s += flecha(420, 630, 518, 630, { both: true }) + flecha(880, 630, 978, 630, { both: true });
  s += `<path d="M 700 394 V 480 H 240 V 571" fill="none" stroke="${C.linea}" stroke-width="2.2" marker-start="url(#f)" marker-end="url(#f)"/>`;
  s += texto(716, 436, "USB serial · 115 200 baudios", { s: 15, b: true, c: C.supB });
  s += texto(716, 456, "JSON por línea · START / STOP / CFG", { s: 14, c: C.gris });
  // Alimentación
  s += caja(30, 728, 1340, 52, C.pot, C.potB, { sw: 1.5 });
  s += texto(50, 760, "Alimentación: adaptador Techman AD-2515 en 9 V → L298N (12V/GND) · 5 V del L298N → servos · 5 V del Arduino (USB) → sensores · tierra común", { s: 15, c: C.potB });
  out.fig_arquitectura = svg(1400, 800, s);
}

// ---------------- Figura: plano de la línea (ISA-5.1) ----------------
{
  let s = texto(700, 38, "Plano de la línea de preinspección (vista superior, sin escala)", { s: 24, b: true, a: "middle" });
  // Bandas
  s += `<rect x="90" y="250" width="760" height="90" rx="45" fill="${C.b1}" opacity="0.88"/>`;
  s += `<rect x="760" y="262" width="560" height="66" rx="33" fill="${C.b2}" opacity="0.88"/>`;
  s += texto(470, 302, "BANDA 1 · M-001 (D5)", { s: 17, b: true, c: "#fff", a: "middle" });
  s += texto(1100, 302, "BANDA 2 · M-002 (D6)", { s: 17, b: true, c: "#fff", a: "middle" });
  s += texto(805, 365, "empalme", { s: 14, c: C.gris, a: "middle", i: true });
  // Motores
  s += caja(40, 268, 40, 54, "#f6c343", C.tinta, { r: 6 }) + texto(60, 360, "M-001", { s: 13, b: true, a: "middle" });
  s += caja(1330, 268, 40, 54, "#f6c343", C.tinta, { r: 6 }) + texto(1350, 360, "M-002", { s: 13, b: true, a: "middle" });
  // Carro
  s += `<rect x="112" y="280" width="64" height="30" rx="8" fill="#f28c28" stroke="#7a3e00" stroke-width="2"/>` + texto(144, 268, "moto", { s: 13, c: "#fff", a: "middle", b: true });
  // Estaciones: x
  const E = [{ x: 250, n: "E1 · Temperatura", tag: ["TT", "101"], servo: null, led: "101" },
    { x: 610, n: "E2 · Faro", tag: ["XT", "201"], servo: ["ZY", "201"], led: "201" },
    { x: 1080, n: "E3 · Gases", tag: ["AT", "301"], servo: ["ZY", "301"], led: "301" }];
  E.forEach((e, k) => {
    s += `<line x1="${e.x}" y1="230" x2="${e.x}" y2="360" stroke="${C.tinta}" stroke-width="2" stroke-dasharray="5 4"/>`;
    s += texto(e.x, 82, e.n, { s: 18, b: true, a: "middle" });
    s += isa(e.x - 40, 140, e.tag[0], e.tag[1]);
    s += isa(e.x + 40, 140, "ZS", `${k + 1}01`, { c: C.gris });
    s += `<line x1="${e.x - 40}" y1="170" x2="${e.x}" y2="250" stroke="${C.tinta}" stroke-width="1.5"/>`;
    if (e.servo) {
      s += isa(e.x, 430, e.servo[0], e.servo[1], { c: C.salB });
      s += `<line x1="${e.x}" y1="400" x2="${e.x}" y2="340" stroke="${C.salB}" stroke-width="1.5" stroke-dasharray="4 3"/>`;
      s += texto(e.x, 482, "brazo: reposo 90° / medida 0°", { s: 13, c: C.gris, a: "middle" });
    } else s += texto(e.x, 420, "sonda fija (sin servo)", { s: 13, c: C.gris, a: "middle" });
    s += `<circle cx="${e.x + 95}" cy="210" r="9" fill="#2f9e44"/><circle cx="${e.x + 118}" cy="210" r="9" fill="#e03131"/>` + texto(e.x + 106, 192, `XL-${e.led}`, { s: 12, a: "middle", c: C.gris });
  });
  // Salida y buzzer
  s += texto(1270, 82, "Salida", { s: 18, b: true, a: "middle" });
  s += isa(1270, 140, "XA", "001", { c: C.salB });
  s += flecha(1250, 380, 1320, 380);
  // Tramos
  const T = [[100, 250, "t_e1 = 250 ms"], [250, 610, "t_e2 = 1200 ms"], [610, 1080, "t_e3 = 2550 ms"], [1080, 1320, "t_salida = 1000 ms"]];
  T.forEach(([a, b, t]) => { s += flecha(a + 4, 540, b - 4, 540, { both: true }) + texto((a + b) / 2, 530, t, { s: 15, b: true, a: "middle" }); });
  s += texto(700, 580, "Bandas a PWM 115/255 con el adaptador en 9 V · parada por tiempo (modo_posicion = 0) · avance de izquierda a derecha", { s: 15, c: C.gris, a: "middle" });
  s += texto(60, 610, "Nomenclatura ANSI/ISA-5.1: TT transmisor de temperatura · XT transductor de luz · AT analizador de gases · ZS interruptor de posición/presencia (PIR) · ZY actuador de posición (servo) · XL luz piloto · XA alarma", { s: 13, c: C.gris });
  out.fig_planta = svg(1400, 630, s);
}

// ---------------- Figura: máquina de estados ----------------
{
  const W = 270, H = 78;
  const est = (x, y, nombre, sub, fill = "#fff", borde = C.linea) => caja(x, y, W, H, fill, borde, { r: 39, sw: 2.5 }) + texto(x + W / 2, y + 34, nombre, { s: 19, b: true, a: "middle" }) + texto(x + W / 2, y + 58, sub, { s: 14, c: C.gris, a: "middle" });
  let s = texto(700, 38, "Máquina de estados del controlador (k = estación 1…3)", { s: 24, b: true, a: "middle" });
  s += est(60, 80, "CALENTANDO", "30 s · estabiliza el MQ-2", "#fff7e6", C.ctlB);
  s += est(60, 310, "ESPERA", "brazos en reposo · LEDs apagados", "#eef2f7");
  s += est(60, 560, "FIN", "LEDs por estación + buzzer", "#eaf7ee", C.salB);
  s += est(450, 80, "ERROR", "motores off · brazos retirados", "#fdecec", C.potB);
  s += est(450, 310, "AVANZANDO (k)", "bandas a PWM · t_ek", C.ent, C.entB);
  s += est(450, 560, "SALIENDO", "t_salida = 1000 ms", C.ent, C.entB);
  s += est(840, 180, "DESPLEGANDO", "servo a 0° · 700 ms", C.sal, C.salB);
  s += est(1100, 310, "MIDIENDO", "4000 / 1500 / 4000 ms", "#fff7e6", C.ctlB);
  s += est(840, 450, "RETIRANDO", "servo a 90° · 700 ms", C.sal, C.salB);
  s += flecha(195, 158, 195, 308) + texto(210, 238, "fin del calentamiento", { s: 14, c: C.gris });
  s += flecha(330, 349, 448, 349) + texto(389, 336, "START;placa", { s: 14, b: true, a: "middle" }) + texto(389, 372, "k = 1, línea base", { s: 13, c: C.gris, a: "middle" });
  s += flecha(690, 310, 838, 240) + texto(700, 262, "t_ek cumplido", { s: 14, c: C.gris });
  s += flecha(1070, 258, 1160, 308);
  s += flecha(1160, 388, 1070, 452) + texto(1125, 440, "valor vs umbral", { s: 14, c: C.gris });
  s += flecha(838, 470, 690, 390) + texto(640, 450, "k < 3: k ← k + 1", { s: 14, b: true });
  s += ruta("M 975 528 C 975 600, 800 600, 722 598") + texto(905, 615, "k = 3", { s: 14, b: true });
  s += flecha(448, 599, 332, 599) + texto(390, 588, "fin", { s: 14, c: C.gris, a: "middle" });
  s += flecha(195, 558, 195, 390) + texto(210, 480, "nueva placa", { s: 14, c: C.gris });
  s += flecha(585, 308, 585, 160, { d: true, m: "fr", c: C.potB }) + texto(600, 230, "timeout 15 s", { s: 14, c: C.potB }) + texto(600, 248, "(solo modo sensor)", { s: 13, c: C.potB });
  s += flecha(448, 140, 300, 312, { d: true, m: "fr", c: C.potB }) + texto(330, 200, "STOP", { s: 14, b: true, c: C.potB });
  s += texto(60, 690, "En E1 la sonda es fija: DESPLEGANDO y RETIRANDO se omiten (0 ms). STOP desde cualquier estado apaga motores, retira brazos y vuelve a ESPERA.", { s: 14, c: C.gris });
  out.fig_estados = svg(1400, 710, s);
}

// ---------------- Figura: conexiones ----------------
{
  let s = texto(700, 38, "Diagrama de conexiones (Arduino UNO+WiFi R3, DIP 3 y 4 en ON)", { s: 24, b: true, a: "middle" });
  // Arduino
  s += caja(520, 80, 360, 640, "#0f5b78", "#0b3d52", { r: 14, sw: 3 });
  s += texto(700, 120, "Arduino UNO+WiFi R3", { s: 20, b: true, c: "#fff", a: "middle" }) + texto(700, 144, "ATmega328P · CH340 · ESP8266 (sin uso)", { s: 13, c: "#cfe8f3", a: "middle" });
  const pinIzq = (y, p) => `<rect x="512" y="${y - 9}" width="16" height="18" fill="#d9d9d9" stroke="#333"/>` + texto(538, y + 6, p, { s: 15, b: true, c: "#fff" });
  const pinDer = (y, p) => `<rect x="872" y="${y - 9}" width="16" height="18" fill="#d9d9d9" stroke="#333"/>` + texto(862, y + 6, p, { s: 15, b: true, c: "#fff", a: "end" });
  const dispI = (y, nombre, det, color) => caja(70, y - 26, 330, 52, "#fff", color, { r: 8, sw: 1.8 }) + texto(84, y - 4, nombre, { s: 16, b: true }) + texto(84, y + 16, det, { s: 13, c: C.gris });
  const dispD = (y, nombre, det, color) => caja(1000, y - 26, 340, 52, "#fff", color, { r: 8, sw: 1.8 }) + texto(1014, y - 4, nombre, { s: 16, b: true }) + texto(1014, y + 16, det, { s: 13, c: C.gris });
  const cable = (x1, y1, x2, y2, color) => `<polyline points="${x1},${y1} ${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}" fill="none" stroke="${color}" stroke-width="2.6"/>`;
  const izq = [[200, "D2 D3 D4", "PIR E1, E2, E3 (OUT)", "HC-SR501 · VCC 5 V Arduino", "#8e44ad"], [270, "D7", "DS18B20 (DATA)", "módulo KY-001 · pull-up 4,7 kΩ", "#d35400"],
    [340, "A0", "Fotocelda LDR (AO)", "módulo con divisor 10 kΩ", "#b7950b"], [410, "A1", "MQ-2 (AO)", "calentador 5 V · ~150 mA", "#7f8c8d"], [480, "A5", "Pulsador de inicio", "a GND · INPUT_PULLUP", "#34495e"]];
  izq.forEach(([y, p, n, d, c]) => { s += dispI(y, n, d, c) + cable(400, y, 512, y, c) + pinIzq(y, p); });
  s += pinIzq(580, "5V") + pinIzq(640, "GND");
  s += dispI(580, "Riel + de sensores", "PIR, DS18B20, LDR, MQ-2", C.potB) + cable(400, 580, 512, 580, C.potB);
  s += dispI(640, "Tierra común", "Arduino + L298N + sensores", "#111") + cable(400, 640, 512, 640, "#111");
  const der = [[200, "D5 / D6", "L298N ENA / ENB", "IN1, IN3 → 5V · IN2, IN4 → GND", "#2c6e9b"], [270, "D9", "Servo SG90 · faro (E2)", "rojo → 5V del L298N", "#2f855a"],
    [340, "D10", "Servo SG90 · gases (E3)", "rojo → 5V del L298N", "#2f855a"], [410, "D8 / D11", "LED verde / rojo · E1", "330 Ω en serie (~9 mA)", "#2f9e44"],
    [480, "D12 / D13", "LED verde / rojo · E2", "330 Ω en serie", "#2f9e44"], [550, "A2 / A3", "LED verde / rojo · E3", "330 Ω en serie", "#2f9e44"], [620, "A4", "Buzzer activo (+)", "tone() · negativo a GND", "#c0392b"]];
  der.forEach(([y, p, n, d, c]) => { s += dispD(y, n, d, c) + cable(888, y, 1000, y, c) + pinDer(y, p); });
  s += pinDer(690, "USB") + dispD(690, "PC · puente Node.js", "COM11 · 115 200 baudios", C.supB) + cable(888, 690, 1000, 690, C.supB);
  // Potencia
  s += caja(70, 740, 1270, 110, C.pot, C.potB, { sw: 1.5 });
  s += texto(90, 770, "Potencia", { s: 17, b: true, c: C.potB });
  s += texto(90, 796, "Adaptador AD-2515 en 9 V (+ → 12V, − → GND del L298N) · jumper 5V-EN puesto → borne 5V alimenta solo los 2 servos", { s: 15 });
  s += texto(90, 820, "M-001 → OUT1/OUT2 · M-002 → OUT3/OUT4 · El Arduino se alimenta por USB · nunca unir el 5V del L298N con el 5V del Arduino", { s: 15 });
  s += texto(90, 842, "Todas las tierras unidas (Arduino, L298N, adaptador y sensores)", { s: 15, c: C.gris });
  out.fig_conexiones = svg(1400, 870, s);
}

// ---------------- Figura: lecturas por ciclo frente a los umbrales ----------------
{
  // Datos de docs/bitacora.md (ciclos calibrados, PWM 115, tramos 250/1200/2550/1000 ms)
  const ciclos = ["C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8"];
  const temp = [null, null, 51.69, 61.19, 53.75, 61.19, 51.31, 43.88];
  const luz = [2, 30, 388, 453, 818, 486, 526, 957];
  const gas = [1.22, 1.49, 1.04, 1.09, 1.51, 1.22, 1.10, null];
  const panel = (x0, oy, titulo, unidad, datos, ymin, ymax, umbral, etqUmbral, fmt, notas = []) => {
    const w = 860, h = 250, y0 = oy + 62, x = x0 + 70, pw = w - 90, ph = h - 80;
    const Y = (v) => y0 + ph - ((v - ymin) / (ymax - ymin)) * ph;
    let s = texto(x0 + 10, oy + 26, titulo, { s: 19, b: true });
    for (let k = 0; k <= 4; k++) {
      const v = ymin + (k * (ymax - ymin)) / 4, yy = Y(v);
      s += `<line x1="${x}" y1="${yy}" x2="${x + pw}" y2="${yy}" stroke="#e4e7eb" stroke-width="1"/>` + texto(x - 8, yy + 5, fmt(v), { s: 15, c: C.gris, a: "end" });
    }
    s += texto(x0 + 20, y0 - 12, unidad, { s: 15, c: C.gris });
    const bw = pw / datos.length;
    datos.forEach((v, i) => {
      const cx = x + bw * i + bw / 2;
      if (v == null) s += texto(cx, Y(ymin) - 8, "s/d", { s: 15, c: C.gris, a: "middle", i: true });
      else {
        const yy = Y(Math.min(Math.max(v, ymin), ymax)), hb = Y(ymin) - yy;
        if (hb > 6) s += `<path d="M${cx - bw * 0.28},${Y(ymin)} V${yy + 4} q0,-4 4,-4 H${cx + bw * 0.28 - 4} q4,0 4,4 V${Y(ymin)} Z" fill="#3b6ea5"/>`;
        else s += `<rect x="${cx - bw * 0.28}" y="${Y(ymin) - Math.max(hb, 2.5)}" width="${bw * 0.56}" height="${Math.max(hb, 2.5)}" fill="#3b6ea5"/>`;
        s += hb > 40 ? texto(cx, yy + 28, fmt(v), { s: 15, c: "#fff", a: "middle", b: true }) : texto(cx, yy - 6, fmt(v), { s: 15, c: C.tinta, a: "middle" });
      }
      s += texto(cx, Y(ymin) + 20, ciclos[i], { s: 16, c: C.gris, a: "middle" });
      if (notas[i]) s += texto(cx, Y(ymin) + 38, notas[i], { s: 14, c: C.gris, a: "middle", i: true });
    });
    s += `<line x1="${x}" y1="${Y(ymin)}" x2="${x + pw}" y2="${Y(ymin)}" stroke="${C.linea}" stroke-width="1.5"/>`;
    s += `<line x1="${x}" y1="${Y(umbral)}" x2="${x + pw}" y2="${Y(umbral)}" stroke="#c53030" stroke-width="2" stroke-dasharray="8 5"/>`;
    s += texto(x + pw, oy + 26, `- - ${etqUmbral}`, { s: 16, b: true, c: "#c53030", a: "end" });
    return s;
  };
  let s = texto(450, 30, "Lecturas de los ciclos calibrados frente a los umbrales finales", { s: 22, b: true, a: "middle" });
  s += panel(20, 50, "E1 · Temperatura (DS18B20)", "°C", temp, 0, 80, 55, "mínimo 55 °C", (v) => v.toFixed(v % 1 ? 1 : 0).replace(".", ","));
  s += panel(20, 320, "E2 · Contraste del faro |ΔV|", "mV", luz, 0, 1600, 1200, "mínimo 1200 mV", (v) => Math.round(v).toString());
  s += panel(20, 590, "E3 · Relación MQ-2 / línea base", "×", gas, 0.8, 1.6, 1.35, "mínimo ×1,35", (v) => v.toFixed(2).replace(".", ","),
    ["", "", "", "aire", "gas", "aire", "aire", ""]);
  s += texto(450, 885, "s/d: lectura inválida (−999) o no registrada. «aire»: aire ambiente confirmado; «gas»: exposición de prueba.", { s: 15, c: C.gris, a: "middle" });
  out.fig_lecturas = svg(900, 905, s);
}

for (const [k, v] of Object.entries(out)) fs.writeFileSync(path.join(__dirname, `${k}.svg`), v);
console.log("SVG:", Object.keys(out).join(", "));
