// Genera Informe_Final_MotoCheck_Rendon_Ocampo.docx (APA 7, estructura de la guía "Cómo hacer informes").
// Uso: NODE_PATH=<carpeta con node_modules/docx@9> node generar_informe.cjs
// Figuras: figuras/generar_figuras.cjs (SVG -> PNG con rsvg-convert) y preparar_fotos.py.
const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, Table, TableRow, TableCell, WidthType, ShadingType,
  ImageRun, PageBreak, Header, PageNumber, LevelFormat, Tab, TabStopType, BorderStyle, TableOfContents, StyleLevel,
  VerticalAlign, ExternalHyperlink,
} = require("docx");
let estimador = null;
try { estimador = require("docx/layout").estimatePageNumbers; } catch { /* sin estimador: Word actualiza los campos */ }
const T = require("./informe_texto.cjs");

const FIG = (f) => path.join(__dirname, "figuras", f);
const FONT = "Times New Roman";
const DOBLE = { line: 480, before: 0, after: 0 };
const SENCILLO = { line: 240, before: 20, after: 20 };
const NB = T.NB;

// ---------- numeración de figuras, tablas y ecuaciones (en orden de aparición) ----------
const ORDEN = {
  F: ["arquitectura", "planta", "estados", "conexiones", "panel3d", "umbrales", "evid1", "evid2", "evid3", "evid4", "lecturas"],
  T: ["glosario", "titulos", "fases", "estaciones", "isa", "componentes", "herramientas", "corriente", "parametros", "protocolo", "ciclos", "tiempos", "fallas"],
  E: ["luz", "gas", "temp", "adc", "led", "pwm", "ciclo", "produccion"],
};
const num = (tipo, clave) => {
  const i = ORDEN[tipo].indexOf(clave);
  if (i < 0) throw new Error(`Referencia desconocida ${tipo}:${clave}`);
  return i + 1;
};
const resolver = (t) => String(t)
  .replace(/\{T:(\w+)\}/g, (_, k) => `Tabla ${num("T", k)}`)
  .replace(/\{F:(\w+)\}/g, (_, k) => `Figura ${num("F", k)}`)
  .replace(/\{Tn:(\w+)\}/g, (_, k) => `${num("T", k)}`)
  .replace(/\{Fn:(\w+)\}/g, (_, k) => `${num("F", k)}`)
  .replace(/\{E:(\w+)\}/g, (_, k) => `Ecuación ${num("E", k)}`);

// ---------- formato de números ----------
const miles = (v) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, NB);
const dec = (v, d = 2) => v.toFixed(d).replace(".", ",");

// ---------- texto ----------
// *cursiva*, **negrita**, `código`
function runs(texto, base = {}) {
  const t = resolver(texto);
  const out = [];
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|~[^~]+~)/g;
  let last = 0, m;
  while ((m = re.exec(t))) {
    if (m.index > last) out.push(new TextRun({ text: t.slice(last, m.index), ...base }));
    const s = m[0];
    if (s.startsWith("**")) out.push(new TextRun({ text: s.slice(2, -2), bold: true, ...base }));
    else if (s.startsWith("`")) out.push(new TextRun({ ...base, text: s.slice(1, -1), font: "Courier New", size: (base.size ?? 24) - 2 }));
    else if (s.startsWith("~")) out.push(new TextRun({ ...base, text: s.slice(1, -1), subScript: true }));
    else out.push(new TextRun({ text: s.slice(1, -1), italics: true, ...base }));
    last = m.index + s.length;
  }
  if (last < t.length) out.push(new TextRun({ text: t.slice(last), ...base }));
  return out;
}
const parrafo = (t) => new Paragraph({ children: runs(t), spacing: DOBLE, indent: { firstLine: 720 } });
const centrado = (t, run = {}, extra = {}) => new Paragraph({ children: runs(t, run), spacing: DOBLE, alignment: AlignmentType.CENTER, ...extra });
const vacio = () => new Paragraph({ children: [], spacing: DOBLE });
const h1 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(t)] });
const h2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(t)] });
const h3 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun(t)] });
const anexo = (t) => new Paragraph({ style: "TituloAnexo", children: [new TextRun(t)] });
const titulo = (t) => new Paragraph({ children: [new TextRun({ text: t, bold: true })], alignment: AlignmentType.CENTER, spacing: DOBLE });
const salto = () => new Paragraph({ children: [new PageBreak()] });
const numerada = (t) => new Paragraph({ children: runs(t), numbering: { reference: "objetivos", level: 0 }, spacing: DOBLE });

let nEc = 0;
function formula(clave, t) {
  nEc++;
  if (num("E", clave) !== nEc) throw new Error(`Ecuación ${clave} fuera de orden`);
  const hijos = [new TextRun({ children: [new Tab()] })];
  for (const parte of t.split(/(_[^_]+_|\*[^*]+\*)/).filter(Boolean)) {
    if (parte.startsWith("_")) hijos.push(new TextRun({ text: parte.slice(1, -1), subScript: true }));
    else if (parte.startsWith("*")) hijos.push(new TextRun({ text: parte.slice(1, -1), italics: true }));
    else hijos.push(new TextRun(parte));
  }
  hijos.push(new TextRun({ children: [new Tab(), `(${nEc})`] }));
  return new Paragraph({ children: hijos, spacing: DOBLE, tabStops: [{ type: TabStopType.CENTER, position: 4680 }, { type: TabStopType.RIGHT, position: 9360 }] });
}

// ---------- imágenes ----------
function dimensiones(buf) {
  if (buf.readUInt32BE(0) === 0x89504e47) return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), tipo: "png" };
  let i = 2;
  while (i < buf.length) {
    const marca = buf[i + 1], largo = buf.readUInt16BE(i + 2);
    if (marca >= 0xc0 && marca <= 0xc3) return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7), tipo: "jpg" };
    i += 2 + largo;
  }
  throw new Error("Imagen no reconocida");
}
function imagen(archivo, ancho, altoMax = 640) {
  const data = fs.readFileSync(FIG(archivo));
  const d = dimensiones(data);
  let w = ancho, h = Math.round((ancho * d.h) / d.w);
  if (h > altoMax) { h = altoMax; w = Math.round((altoMax * d.w) / d.h); }
  return new ImageRun({ type: d.tipo, data, transformation: { width: w, height: h }, altText: { title: archivo, description: archivo, name: archivo } });
}

let nFig = 0, nTab = 0;
const leyenda = (estilo, etiqueta, tituloTxt) => new Paragraph({
  style: estilo, keepNext: true, keepLines: true,
  children: [new TextRun({ text: etiqueta, bold: true }), new TextRun({ text: tituloTxt, italics: true, break: 1 })],
});
const nota = (t) => new Paragraph({ children: runs(`*Nota.* ${t}`, { size: 22 }), spacing: { line: 240, before: 80, after: 240 } });

function figura(clave, archivo, tituloTxt, notaTxt, ancho = 600, altoMax = 600) {
  nFig++;
  if (num("F", clave) !== nFig) throw new Error(`Figura ${clave} fuera de orden`);
  return [
    leyenda("TituloFigura", `Figura ${nFig}`, tituloTxt),
    new Paragraph({ children: [imagen(archivo, ancho, altoMax)], alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 60, after: 0 } }),
    nota(notaTxt),
  ];
}

const BORDE = { style: BorderStyle.SINGLE, size: 4, color: "808080" };
const BORDES = { top: BORDE, bottom: BORDE, left: BORDE, right: BORDE };
function tabla(clave, tituloTxt, encabezados, filas, anchos, notaTxt, { etiqueta, tam = 20 } = {}) {
  let rotulo = etiqueta;
  if (!rotulo) {
    nTab++;
    if (num("T", clave) !== nTab) throw new Error(`Tabla ${clave} fuera de orden`);
    rotulo = `Tabla ${nTab}`;
  }
  const total = anchos.reduce((a, b) => a + b, 0);
  const celda = (v, i, cab, junta) => new TableCell({
    width: { size: anchos[i], type: WidthType.DXA },
    borders: BORDES,
    verticalAlign: VerticalAlign.CENTER,
    shading: cab ? { type: ShadingType.CLEAR, fill: "D9E2F3", color: "auto" } : undefined,
    margins: { top: 50, bottom: 50, left: 80, right: 80 },
    children: v && typeof v === "object" && v.img
      ? [new Paragraph({ children: [imagen(v.img, v.w ?? 96, v.h ?? 96)], alignment: AlignmentType.CENTER, keepNext: junta })]
      : String(v ?? "—").split("\n").map((l) => new Paragraph({ children: runs(l, { size: tam, bold: cab || undefined }), spacing: SENCILLO, keepNext: junta })),
  });
  return [
    leyenda("TituloTabla", rotulo, tituloTxt),
    new Table({
      width: { size: total, type: WidthType.DXA },
      columnWidths: anchos,
      rows: [
        new TableRow({ tableHeader: true, cantSplit: true, children: encabezados.map((t, i) => celda(t, i, true, true)) }),
        ...filas.map((f, k) => new TableRow({ cantSplit: true, children: f.map((t, i) => celda(t, i, false, filas.length <= 6 && k < filas.length - 1)) })),
      ],
    }),
    notaTxt ? nota(notaTxt) : new Paragraph({ children: [], spacing: { after: 240 } }),
  ];
}

// ---------- datos derivados ----------
const UMBRAL = { tMin: 55, tMax: 125, luz: 1200, gas: 1.35 };
const filasCiclos = T.CICLOS.map(([c, ms, temp, luz, base, rel, baseGas, cond, fw]) => {
  const dv = Math.abs(luz - base);
  const e1 = temp == null ? "R" : temp >= UMBRAL.tMin && temp <= UMBRAL.tMax ? "A" : "R";
  const e2 = dv >= UMBRAL.luz ? "A" : "R";
  const e3 = rel == null ? "—" : rel >= UMBRAL.gas ? "A" : "R";
  return [c, miles(ms), temp == null ? "−999" : dec(temp), `${miles(luz)} / ${miles(base)}`, miles(dv),
    rel == null ? "—" : `${dec(rel)} (${baseGas})`, cond, fw, `${e1}-${e2}-${e3}`];
});
const durCal = T.CICLOS.map((c) => c[1]);
const media = durCal.reduce((a, b) => a + b, 0) / durCal.length;
const de = Math.sqrt(durCal.reduce((a, b) => a + (b - media) ** 2, 0) / (durCal.length - 1));

// ---------- portada y preliminares ----------
const portada = [
  vacio(), vacio(), vacio(),
  centrado(`**${T.TITULO}**`),
  centrado("Informe final del proyecto"),
  vacio(),
  centrado("Juan Diego Rendón Tabares y Juan David Ocampo González"),
  centrado("Programa de Ingeniería de Sistemas y Computación, Facultad de Inteligencia Artificial e Ingenierías, Universidad de Caldas"),
  centrado("Automatización y Control de Procesos (G8F0223)"),
  centrado("Docente: Mag. Diana Rocío Varón Serna"),
  centrado("30 de noviembre de 2026"),
  salto(),
];
const toc = (alias, opciones) => new TableOfContents(alias, { hyperlink: true, ...opciones });
const preliminares = [
  titulo("Tabla de contenido"),
  toc("Tabla de contenido", { headingStyleRange: "1-3", stylesWithLevels: [new StyleLevel("TituloAnexo", 2)] }),
  salto(),
  titulo("Tabla de figuras"),
  toc("Tabla de figuras", { stylesWithLevels: [new StyleLevel("TituloFigura", 1)] }),
  vacio(),
  titulo("Lista de tablas"),
  toc("Lista de tablas", { stylesWithLevels: [new StyleLevel("TituloTabla", 1)] }),
  salto(),
  titulo("Tabla de anexos"),
  toc("Tabla de anexos", { stylesWithLevels: [new StyleLevel("TituloAnexo", 1)] }),
  salto(),
];

// ---------- cuerpo ----------
const cuerpo = [
  h1("1. Introducción"),
  ...T.INTRO.map(parrafo),

  h1("2. Objetivos"),
  h2("2.1 Objetivo general"),
  parrafo(T.OBJ_GENERAL),
  h2("2.2 Objetivos específicos"),
  ...T.OBJ_ESPECIFICOS.map(numerada),

  h1("3. Marco teórico"),
  h2("3.1 Estado del arte y antecedentes"),
  h3("3.1.1 Planteamiento del problema"),
  parrafo(T.PROBLEMA),
  h3("3.1.2 Justificación"),
  parrafo(T.JUSTIFICACION),
  h3("3.1.3 Antecedentes"),
  ...T.ANTECEDENTES.map(parrafo),
  h3("3.1.4 Historia"),
  ...T.HISTORIA.map(parrafo),
  h3("3.1.5 Normatividad"),
  ...T.NORMATIVA.map(parrafo),
  h3("3.1.6 Definiciones básicas"),
  parrafo("La {T:glosario} reúne los términos técnicos que se usan en el resto del informe."),
  ...tabla("glosario", "Definiciones básicas", ["Término", "Definición"], T.GLOSARIO, [2400, 6960]),

  h2("3.2 Desarrollo del producto"),
  h3("3.2.1 Títulos candidatos y título final"),
  parrafo("En el Taller 1 se propusieron tres títulos ({T:titulos}). Se eligió una versión ampliada del primero, porque nombra el sistema, el objeto, la solución tecnológica y su alcance sin prometer una certificación vehicular. Tras el cambio de controlador, el título final es: *" + T.TITULO + "*."),
  ...tabla("titulos", "Títulos candidatos del proyecto", ["N.º", "Título", "Elementos que contiene"], [
    ["1", "Diseño de un prototipo automatizado de preinspección de motocicletas a escala con banda transportadora y monitoreo web", "Producto, objeto y solución (banda y monitoreo web)"],
    ["2", "MotoCheck Lab: línea didáctica de verificación secuencial de iluminación, temperatura y gases", "Nombre del sistema, variables medidas y carácter secuencial"],
    ["3", "Integración de sensores y servomecanismos en una estación de prediagnóstico para motocicletas a escala", "Tecnología (sensores y servos) y propósito (prediagnóstico)"],
  ], [600, 5160, 3600], "Títulos del Taller 1 actualizados a las tres estaciones finales."),
  h3("3.2.2 Metodología"),
  ...T.METODOLOGIA.map(parrafo),
  ...tabla("fases", "Iteraciones del proyecto según la guía del curso", ["Iteración", "Actividad", "Producto y evidencia"], [
    ["1", "Problema y título (Taller 1)", "Párrafos de problema y justificación; 3 títulos (Fase 1)"],
    ["2", "Objetivos y metodología (Taller 2)", "Objetivos, plan metodológico y recursos HW/SW (Fase 1)"],
    ["3", "Diseño del prototipo y protocolo (Taller 3)", "Diagramas, lista de materiales y protocolo P1–P9 (Fase 1)"],
    ["4", "Sprint 1: primer prototipo", "Gemelo digital HTML, simulador del controlador y firmware inicial"],
    ["5", "Pruebas y recolección de datos", "Sesiones de laboratorio del 28 al 30 de noviembre, registradas en la bitácora"],
    ["6", "Análisis y redacción", "Borrador del artículo (Fase 2) y resumen para la EAiFi"],
    ["7", "Integración final", "Firmware v0.4-uno calibrado, panel con maqueta 3D y video demostrativo"],
    ["8", "Revisión y cierre", "Este informe, el repositorio y la exposición oral"],
  ], [1100, 3300, 4960]),
  h3("3.2.3 Descripción del proceso"),
  parrafo(T.PROCESO),
  ...tabla("estaciones", "Variables y criterios de aceptación por estación", ["Estación", "Variable", "Instrumento", "Actuador", "Medida", "Criterio de aprobación"], [
    ["E1", "Temperatura del motor", "DS18B20 fijo (TT-101)", "—", "4 s, 1 lectura", "55 °C ≤ T ≤ 125 °C (motor a temperatura de operación)"],
    ["E2", "Luz del faro", "Fotocelda LDR (XT-201)", "Servo ZY-201", "1,5 s, 30 muestras", "|ΔV| ≥ 1200 mV frente a la referencia"],
    ["E3", "Gases de escape", "MQ-2 (AT-301)", "Servo ZY-301", "4 s, 80 muestras", "R ≥ 1,35 veces la línea base"],
    ["Salida", "Resultado global", "—", "LEDs y zumbador", "—", "Aprobada si las tres estaciones aprueban"],
  ], [900, 1500, 1700, 1300, 1400, 2560], "Las muestras se toman cada 50 ms. La línea base de la fotocelda y del MQ-2 es el promedio de 20 lecturas tomadas al iniciar cada inspección."),
  h3("3.2.4 Arquitectura e instrumentación"),
  parrafo("El sistema se organizó en tres capas ({F:arquitectura}). La capa de campo reúne los sensores y actuadores; la de control es el ATmega328P de la placa UNO+WiFi R3, con lógica de 5 V, un ADC de 10 bits y salidas PWM; y la de supervisión corre en un computador, donde el puente en Node.js comunica la placa con el panel web y con la base de datos en la nube. La {T:isa} identifica cada instrumento con la nomenclatura ISA-5.1."),
  ...figura("arquitectura", "fig_arquitectura.png", "Arquitectura de MotoCheck Lab por capas", "Elaboración propia."),
  ...tabla("isa", "Instrumentación de la línea según ANSI/ISA-5.1", ["Tag", "Instrumento", "Función", "Señal", "Pin"], [
    ["TT-101", "DS18B20 (módulo KY-001)", "Temperatura del motor (E1)", "Digital 1-Wire", "D7"],
    ["XT-201", "Fotocelda LDR (módulo)", "Luz del faro (E2)", "Analógica 0–5 V", "A0"],
    ["AT-301", "MQ-2", "Gases de escape (E3)", "Analógica 0–5 V", "A1"],
    ["ZS-101…301", "PIR HC-SR501 ×3", "Presencia en cada estación", "Digital", "D2–D4"],
    ["HS-001", "Pulsador", "Inicio local de la inspección", "Digital (pull-up)", "A5"],
    ["SY-001, M-001/002", "L298N + 2 motorreductores TT", "Bandas 1 y 2", "PWM ≈ 980 Hz", "D5, D6"],
    ["ZY-201 / ZY-301", "Servos SG90", "Brazos de E2 y E3", "PWM 50 Hz", "D9, D10"],
    ["XL-101…302", "6 LEDs con 330 Ω", "Resultado por estación", "Digital", "D8, D11, D12, D13, A2, A3"],
    ["XA-001", "Zumbador", "Resultado global", "Tono 2,2 kHz", "A4"],
  ], [1700, 2300, 2300, 1560, 1500]),
  h3("3.2.5 Plano de la línea"),
  parrafo("La {F:planta} muestra la disposición de la línea vista desde arriba. Las bandas se superponen en un empalme situado entre E2 y E3, por lo que el controlador mueve las dos a la vez, cada una con su propio PWM. Debajo de la banda se indican los tramos de tiempo calibrados con los que el vehículo se detiene en cada estación."),
  ...figura("planta", "fig_planta.png", "Plano de la línea con nomenclatura ISA-5.1", "Elaboración propia. Los tiempos son los valores finales de calibración."),
  h3("3.2.6 Lógica de control"),
  parrafo("El controlador ejecuta la máquina de estados de la {F:estados}. Tras 30 s de calentamiento del MQ-2, la línea queda en ESPERA. Con la orden de inicio recorre las tres estaciones: AVANZANDO (bandas encendidas durante el tramo calibrado), DESPLEGANDO (el servo lleva el instrumento a 0°), MIDIENDO, RETIRANDO (el servo vuelve a 90°) y, después de E3, SALIENDO y FIN. La orden STOP, desde cualquier estado, apaga los motores, retira los brazos y devuelve la línea a ESPERA. Cada prueba es una decisión ON-OFF frente a un umbral configurable (Ogata, 2010):"),
  formula("luz", "Δ*V* = |*V*_faro_ − *V*_ref_| ≥ Δ*V*_mín_ = 1200 mV"),
  formula("gas", "*R* = *V*_gas_ / *V*_base_ ≥ *R*_mín_ = 1,35"),
  formula("temp", "*T*_mín_ = 55 °C ≤ *T* ≤ *T*_máx_ = 125 °C"),
  parrafo("donde *V*~faro~ es el promedio de la fotocelda frente al faro, *V*~ref~ la lectura con el brazo en reposo, *V*~gas~ el promedio del MQ-2 en el escape y *V*~base~ la línea base en aire tomada al iniciar la inspección. Comparar con una referencia propia de cada inspección compensa la luz ambiente y la deriva del MQ-2. El límite superior de temperatura es el máximo de medición del DS18B20 (Maxim Integrated, s. f.)."),
  ...figura("estados", "fig_estados.png", "Máquina de estados del controlador", "Elaboración propia a partir del firmware v0.4-uno."),
  h3("3.2.7 Conexiones eléctricas"),
  parrafo("La {F:conexiones} resume el cableado y el Anexo A lista el mapa de pines. La alimentación se separó en tres ramas: el adaptador de 9 V alimenta el L298N y los motores; el regulador de 5 V del L298N alimenta solo los servos, y el puerto USB alimenta el Arduino y los sensores. Todas las tierras están unidas. Los LEDs y el zumbador toman su corriente directamente de los pines de salida."),
  ...figura("conexiones", "fig_conexiones.png", "Diagrama de conexiones del prototipo", "Elaboración propia. El mapa completo está en el Anexo A."),
  h3("3.2.8 Software de supervisión y nube"),
  ...T.SOFTWARE.map(parrafo),

  h2("3.3 Componentes, herramientas e insumos"),
  parrafo("La {T:componentes} presenta los componentes del prototipo con su fotografía y su función, y la {T:herramientas} las herramientas e insumos usados en la construcción y la programación."),
  ...tabla("componentes", "Componentes del prototipo", ["Nombre", "Foto", "Especificaciones y función", "Cant."], [
    ["Arduino UNO+WiFi R3", { img: "comp_arduino.jpg" }, "ATmega328P a 16 MHz, 32 KB de flash, 2 KB de RAM, ADC de 10 bits, conversor USB CH340 y ESP8266 integrado. Ejecuta la máquina de estados.", "1"],
    ["Driver L298N", { img: "comp_l298n.jpg" }, "Doble puente H, hasta 2 A por canal y 46 V; regulador de 5 V integrado. Mueve las dos bandas y alimenta los servos.", "1"],
    ["Motorreductor TT 1:48", { img: "comp_motor.jpg" }, "Motor DC de 3–6 V con caja reductora 1:48. Mueve el rodillo de cada banda.", "2"],
    ["Fotocelda LDR (módulo)", { img: "comp_ldr.jpg" }, "Resistencia dependiente de la luz en divisor de tensión; salida analógica. Mide el faro en E2.", "1"],
    ["Sensor MQ-2", { img: "comp_mq2.jpg" }, "Sensor de gases de SnO₂ con calentador de 5 V; salida analógica. Detecta gases de escape en E3.", "1"],
    ["DS18B20 (KY-001)", { img: "comp_ds18b20.jpg" }, "Termómetro digital 1-Wire, −55 a 125 °C, ±0,5 °C entre −10 y 85 °C. Mide la temperatura en E1.", "1"],
    ["PIR HC-SR501", { img: "comp_pir.jpg" }, "Sensor infrarrojo pasivo con salida digital y retardo ajustable. Detecta presencia en cada estación.", "3"],
    ["Servomotor SG90", { img: "comp_servo.jpg" }, "Servo de 4,8–6 V, 0–180°, par aproximado de 1,8 kg·cm. Despliega la fotocelda y el MQ-2.", "2"],
    ["Zumbador", { img: "comp_buzzer.jpg" }, "Transductor piezoeléctrico excitado con `tone()` a 2,2 kHz. Anuncia el resultado global.", "1"],
    ["LEDs y resistencias", "—", "LEDs de 5 mm verde y rojo con resistencias de 330 Ω. Indican el resultado de cada estación.", "6 + 6"],
    ["Adaptador Techman AD-2515", { img: "comp_adaptador.jpg" }, "Fuente conmutada con salida seleccionable de 4,5 a 15 V y 2500 mA, usada en 9 V.", "1"],
    ["Estructura y bandas", { img: "comp_estructura.jpg" }, "Bastidor de palos de balso, bandas de foami y rodillos de madera.", "1"],
  ], [1900, 1700, 4860, 900], "Fotografías propias, excepto el motorreductor (Julpin, s. f.), la fotocelda (Electrónica Plug and Play, s. f.) y el MQ-2, el DS18B20 y el PIR, que son imágenes de referencia de los módulos comerciales usados. Especificaciones tomadas de Arduino (s. f.-b), STMicroelectronics (s. f.), Hanwei Electronics (s. f.) y Maxim Integrated (s. f.)."),
  ...tabla("herramientas", "Herramientas, software e insumos", ["Tipo", "Elemento", "Uso en el proyecto"], [
    ["Herramienta", "Multímetro digital", "Tensión de la fuente y del L298N, continuidad de tierras y resistencia de los motores"],
    ["Herramienta", "Computador portátil y cable USB de datos", "Carga del firmware, puente serial y panel"],
    ["Software", "Arduino CLI 1.6.0, núcleo AVR 1.8.8; librerías Servo 1.3.0, OneWire 2.3.8 y DallasTemperature 4.0.6", "Compilación y carga del firmware"],
    ["Software", "Node.js con serialport, Express, Socket.IO, MongoDB y Three.js", "Puente, panel web, maqueta 3D y almacenamiento"],
    ["Software", "Git y GitHub", "Control de versiones, bitácora y entregas"],
    ["Software", "Asistentes de programación con IA", "Apoyo en la revisión de código, la depuración y la redacción de la bitácora"],
    ["Servicio", "MongoDB Atlas", "Base de datos en la nube"],
    ["Insumo", "Palos de balso, foami y rodillos de madera", "Estructura y bandas"],
    ["Insumo", "Protoboard, cables Dupont y cinta", "Conexiones y fijación de sensores"],
  ], [1400, 3800, 4160]),

  h2("3.4 Cálculos"),
  h3("3.4.1 Conversión analógico-digital"),
  parrafo("El ADC del ATmega328P entrega un número *N* entre 0 y 1023 para tensiones entre 0 y 5 V. El firmware lo convierte a milivoltios con la {E:adc}, de modo que cada cuenta equivale a 5000/1023 ≈ 4,89 mV. Esta es la resolución de las lecturas de la fotocelda y del MQ-2; por ejemplo, una referencia de 2219 mV corresponde a *N* ≈ 454."),
  formula("adc", "*V* = *N* × 5000 / 1023   [mV]"),
  h3("3.4.2 Resistencia de los LEDs"),
  parrafo("La corriente de cada LED se calcula con la {E:led}. Con *V*~CC~ = 5 V, una caída directa *V*~f~ de 1,8 a 2,2 V y *R* = 330 Ω, la corriente queda entre 8,5 y 9,7 mA, por debajo de los 20 mA recomendados por pin. Como en FIN se encienden a lo sumo tres LEDs a la vez (uno por estación), su consumo total no supera unos 30 mA."),
  formula("led", "*I*_LED_ = (*V*_CC_ − *V*_f_) / *R* = (5 − 2,0) / 330 ≈ 9,1 mA"),
  h3("3.4.3 Tensión media en los motores"),
  parrafo("El PWM de los pines D5 y D6 trabaja a 16 MHz / (64 × 256) ≈ 976,6 Hz. Si se descuenta la caída de saturación del L298N, de unos 2 V (STMicroelectronics, s. f.), la tensión media aplicada a cada motor se estima con la {E:pwm}. Con 9,31 V de entrada y PWM 115, el motor recibe unos 3,3 V, dentro del rango de 3 a 6 V del motorreductor TT. Con PWM 160 se esperarían 4,6 V, pero al arrancar las dos bandas la entrada cayó a 7,2 V y el motor recibió prácticamente lo mismo (≈ 3,3 V), con picos de corriente que detenían las bandas. Por eso se eligió el PWM más bajo que movía el vehículo sin que se cayera en el empalme."),
  formula("pwm", "*V*_m_ ≈ (*V*_in_ − *V*_sat_) × PWM / 255 = (9,31 − 2) × 115 / 255 ≈ 3,3 V"),
  h3("3.4.4 Presupuesto de corriente"),
  parrafo("La {T:corriente} estima la corriente de cada rama con valores típicos de las hojas de datos. La rama USB queda por debajo del límite de 500 mA y el regulador del L298N alcanza para los servos porque el firmware nunca mueve los dos a la vez. La rama de 9 V es la más exigida: el arranque simultáneo de los dos motores se acerca a la capacidad del adaptador, lo que explica la caída de tensión observada."),
  ...tabla("corriente", "Presupuesto de corriente por rama de alimentación", ["Rama", "Cargas", "Corriente estimada", "Límite"], [
    ["USB 5 V (Arduino)", "Placa (≈ 100 mA), calentador del MQ-2 (≈ 150 mA), zumbador (≈ 30 mA), LEDs (≤ 30 mA), PIR, DS18B20 y LDR (< 5 mA)", "≈ 315 mA", "500 mA (USB)"],
    ["5 V del L298N", "Un servo SG90 en movimiento (100–250 mA); en reposo < 10 mA", "≤ 260 mA", "500 mA (regulador)"],
    ["9 V (adaptador)", "Dos motores TT en marcha (150–250 mA c/u), con picos de arranque cercanos a 1 A c/u, más la rama de servos", "0,5 A en marcha; ≈ 2,3 A en arranque", "2,5 A"],
  ], [1800, 4300, 1760, 1500], "Valores típicos de las hojas de datos; no se midieron con amperímetro."),
  h3("3.4.5 Tiempo de ciclo"),
  parrafo("El tiempo de una inspección se modela con la {E:ciclo}, como la suma de los tramos de banda, los tiempos de medida de las tres estaciones (4000, 1500 y 4000 ms), los cuatro movimientos de servo de 700 ms (desplegar y retirar en E2 y E3) y un pequeño tiempo de procesamiento ε. Con la configuración final, la predicción es de 5000 + 9500 + 2800 = 17 300 ms; la capacidad teórica de la línea, sin contar la carga y descarga del vehículo, se obtiene con la {E:produccion}."),
  formula("ciclo", "*T*_ciclo_ = Σ*t*_e,k_ + *t*_salida_ + Σ*t*_med,k_ + 4 *t*_servo_ + ε ≈ 17 300 ms"),
  formula("produccion", "*Q* = 3600 / *T*_ciclo_ = 3600 / 17,31 s ≈ 208 unidades/h"),
  h3("3.4.6 Selección de los umbrales"),
  parrafo(`Los umbrales se fijaron con las lecturas de la propia maqueta. Para E3, el mínimo de 1,35 queda entre la mayor relación medida en aire ambiente confirmado (1,22) y la de la exposición de prueba (1,51); su punto medio es (1,22 + 1,51) / 2 ≈ 1,37. Para E2, el mayor contraste sin estímulo en ocho pasadas fue de 1032 mV, de modo que 1200 mV deja un margen de 168 mV (16 %). Para E1, el mínimo de 55 °C lo definió el equipo como criterio de motor a temperatura de operación; la sección 3.7 discute por qué este umbral todavía produce falsos positivos.`),

  h2("3.5 Simulación"),
  ...T.SIMULACION.map(parrafo),
  ...figura("panel3d", "fig_panel_3d.png", "Panel web con la maqueta 3D durante una inspección simulada", "Captura del panel en modo simulado con los umbrales finales; la escena 3D se dibuja con Three.js.", 560),
  ...figura("umbrales", "fig_panel_umbrales.png", "Vista de umbrales y sensores del panel", "Captura del panel. Los valores se envían al Arduino con `CFG;clave=valor` y se reenvían cuando la placa se reinicia.", 540),

  h2("3.6 Evidencias del montaje físico"),
  parrafo(T.EVIDENCIAS),
  ...figura("evid1", "fig_evid_general.jpg", "Vista general de la maqueta", "(a) Vista superior de la línea completa. (b) y (c) Vista frontal de la entrada, con los PIR en el pórtico, la banda 1 y el vehículo a escala. Fotografías propias."),
  ...figura("evid2", "fig_evid_estaciones.jpg", "Estaciones de prueba", "(a) Lateral de la estructura con la protoboard. (b) E2: brazo con la fotocelda movido por el servo. (c) E3: servo y MQ-2 sobre la banda 2. (d) Vehículo bajo el MQ-2. Fotografías propias.", 440, 590),
  ...figura("evid3", "fig_evid_transmision.jpg", "Transmisión de las bandas y salida", "(a) Motorreductor y cableado de la banda 1. (b) Motorreductor acoplado al rodillo. (c) Banda 2 y su motor. (d) Salida con el zumbador. Fotografías propias.", 440, 590),
  ...figura("evid4", "fig_evid_electronica.jpg", "Electrónica de control y potencia", "(a) Placa UNO+WiFi R3 conectada por USB. (b) Driver L298N cableado. (c) Adaptador Techman AD-2515. Fotografías propias."),

  h2("3.7 Pruebas, resultados y discusión"),
  h3("3.7.1 Parámetros finales de calibración"),
  parrafo("La calibración se hizo con la línea real conectada en COM11, ajustando los parámetros con `CFG` sin recompilar. La {T:parametros} resume los valores finales. Los tramos se obtuvieron sumando pulsos cortos de banda hasta que el equipo confirmó, con fotografía, la alineación del vehículo con cada instrumento."),
  ...tabla("parametros", "Parámetros finales de calibración", ["Parámetro", "Valor final", "Origen"], [
    ["PWM de las bandas 1 y 2", "115 / 115 (de 255)", "Firmware"],
    ["Tramos t_e1, t_e2, t_e3, t_salida", "250, 1200, 2550 y 1000 ms", "Firmware"],
    ["Servos de luz y gases (reposo / medida)", "90° / 0°", "Firmware"],
    ["Tiempo de servo y de medida (E1, E2, E3)", "700 ms; 4000, 1500 y 4000 ms", "Firmware (constantes)"],
    ["Modo de parada", "0: por tiempo", "Firmware"],
    ["Contraste mínimo del faro (luz_min)", "1200 mV", "Puente (reenvío al reiniciar)"],
    ["Ventana de temperatura (temp_min, temp_max)", "55–125 °C", "Puente (reenvío al reiniciar)"],
    ["Relación mínima de gases (gas_min)", "1,35", "Firmware"],
    ["Calentamiento del MQ-2 y tiempo máximo por estación", "30 s y 15 s", "Firmware"],
  ], [4200, 2900, 2260], "El firmware arranca con 150 mV y 10–65 °C; el puente envía los valores finales cada vez que la placa se reinicia."),
  h3("3.7.2 Estado del protocolo de pruebas"),
  parrafo("La {T:protocolo} compara lo ejecutado con el protocolo P1–P9 definido en la Fase 1. El tiempo disponible se concentró en hacer funcionar y calibrar la línea completa, de modo que las pruebas metrológicas con instrumentos de referencia quedaron pendientes y se reportan como tales."),
  ...tabla("protocolo", "Estado del protocolo de pruebas", ["ID", "Prueba", "Resultado", "Estado"], T.PROTOCOLO, [600, 2400, 5060, 1300]),
  h3("3.7.3 Lecturas de los ciclos calibrados"),
  parrafo(`La {T:ciclos} reúne los ocho ciclos completos registrados con la configuración final de tiempos. La columna *Firmware* muestra la decisión que tomó la placa con los umbrales vigentes en ese momento, que cambiaron durante la calibración; la última columna reevalúa las mismas lecturas con los umbrales finales. La {F:lecturas} compara gráficamente cada lectura con su umbral.`),
  ...tabla("ciclos", "Lecturas de los ciclos calibrados (PWM 115; tramos de 250, 1200, 2550 y 1000 ms)", ["Ciclo", "t (ms)", "E1 (°C)", "E2 lectura / ref. (mV)", "|ΔV| (mV)", "E3 relación (base mV)", "Aire en E3", "Firmware", "Umbrales finales"],
    filasCiclos, [620, 900, 820, 1500, 900, 1400, 1100, 1000, 1120],
    "A = aprueba; R = rechaza; orden E1-E2-E3. −999: lectura inválida del DS18B20. s/r: condición sin registrar. En C8 no se registró la lectura de E3. Fuente: bitácora del proyecto.", { tam: 18 }),
  ...figura("lecturas", "fig_lecturas.png", "Lecturas de los ciclos calibrados frente a los umbrales finales", "Elaboración propia con los datos de la bitácora. La línea discontinua marca el umbral de cada estación.", 560, 560),
  h3("3.7.4 Tiempo de ciclo"),
  parrafo(`Todos los ciclos iniciados llegaron a FIN. Con la configuración final, la duración media fue de ${dec(media, 1)} ms, con una desviación estándar de ${dec(de, 2)} ms (n = 8). La {T:tiempos} compara las tres configuraciones usadas con el modelo de la {E:ciclo}.`),
  ...tabla("tiempos", "Tiempo de ciclo medido frente al modelo", ["Configuración", "Tramos (ms)", "Predicho (ms)", "Medido (ms)", "n", "Diferencia"], [
    ["Final (PWM 115)", "250 / 1200 / 2550 / 1000", "17 300", `${dec(media, 1)} ± ${dec(de, 2)}\n(17 309–17 311)`, "8", "+9,5 ms"],
    ["Inicial (PWM 160)", "1500 / 2500 / 3500 / 3000", "22 800", "22 809,9\n(22 809–22 811)", "8", "+9,9 ms"],
    ["Intermedia", "500 / 2500 / 3500 / 3000", "21 800", "21 809", "1", "+9 ms"],
  ], [1700, 2160, 1300, 2200, 600, 1400]),
  h3("3.7.5 Fallas encontradas y soluciones"),
  parrafo("La {T:fallas} resume los problemas que aparecieron durante la integración, en el orden en que se presentaron, y cómo se resolvieron. Cada uno quedó registrado en la bitácora con sus mediciones."),
  ...tabla("fallas", "Fallas encontradas durante la integración y su solución", ["Síntoma", "Causa encontrada", "Solución"], T.FALLAS, [3000, 3200, 3160]),
  h3("3.7.6 Discusión"),
  ...T.DISCUSION.map(parrafo),

  h1("4. Conclusiones"),
  ...T.CONCLUSIONES.map(parrafo),

  h1("5. Agradecimientos"),
  parrafo(T.AGRADECIMIENTOS),

  h1("6. Referencias"),
  ...T.REFERENCIAS.map((r) => new Paragraph({ children: runs(r), spacing: DOBLE, indent: { left: 720, hanging: 720 } })),

  salto(),
  h1("Anexos"),
  anexo("Anexo A. Mapa de pines del Arduino"),
  ...tabla("", "Mapa de pines del Arduino UNO+WiFi R3", ["Pin", "Conexión", "Tipo"], [
    ["D0, D1", "Reservados para el USB (no se usan)", "Serial"],
    ["D2, D3, D4", "Salida de los PIR de E1, E2 y E3", "Entrada digital"],
    ["D5", "ENA del L298N (banda 1)", "Salida PWM"],
    ["D6", "ENB del L298N (banda 2)", "Salida PWM"],
    ["D7", "DATA del DS18B20", "1-Wire"],
    ["D8 / D11", "LED verde / rojo de E1", "Salida digital"],
    ["D9", "Servo de luz (E2)", "Salida PWM (Servo)"],
    ["D10", "Servo de gases (E3)", "Salida PWM (Servo)"],
    ["D12 / D13", "LED verde / rojo de E2", "Salida digital"],
    ["A0", "Fotocelda (AO)", "Entrada analógica"],
    ["A1", "MQ-2 (AO)", "Entrada analógica"],
    ["A2 / A3", "LED verde / rojo de E3", "Salida digital"],
    ["A4", "Zumbador (+)", "Salida (tone)"],
    ["A5", "Pulsador de inicio a GND", "Entrada con pull-up"],
    ["L298N", "IN1 e IN3 a 5 V; IN2 e IN4 a GND; M-001 en OUT1/OUT2 y M-002 en OUT3/OUT4", "Potencia"],
  ], [1600, 5760, 2000], "Fuente: `firmware/motocheck_uno/pines.h` y `hardware/conexiones_uno.md` del repositorio.", { etiqueta: "Tabla A1" }),
  anexo("Anexo B. Protocolo serial"),
  parrafo("La comunicación usa 115 200 baudios. El PC envía una orden de texto por línea y el Arduino responde con objetos JSON de una sola línea que siempre incluyen el campo `evt`."),
  ...tabla("", "Órdenes y eventos del protocolo serial", ["Mensaje", "Sentido", "Descripción"], [
    ["`START;placa`", "PC → Arduino", "Inicia una inspección en ESPERA, FIN o ERROR; en otro estado responde `rechazado`"],
    ["`STOP`", "PC → Arduino", "Detiene la línea; responde `detenido` y vuelve a ESPERA"],
    ["`CFG;clave=valor`", "PC → Arduino", "Cambia un parámetro en RAM; responde `cfg` con `ok`"],
    ["`CONFIG`, `PING`, `LEER`", "PC → Arduino", "Devuelven la configuración, el estado y las lecturas instantáneas"],
    ["`hola`, `config`", "Arduino → PC", "Arranque de la placa y valores de configuración"],
    ["`estado`", "Arduino → PC", "Cambio de fase y estación"],
    ["`base`, `inicio`", "Arduino → PC", "Línea base de luz y gases; placa inspeccionada"],
    ["`prueba`", "Arduino → PC", "Resultado de una estación: tipo, valor, unidad, umbral y `ok`"],
    ["`fin`", "Arduino → PC", "Resultado global, las tres pruebas y la duración en ms"],
    ["`error`, `rechazado`", "Arduino → PC", "Falla con su estación y motivo; orden no aceptada"],
  ], [2400, 1700, 5260], "Ejemplo: {\"evt\":\"prueba\",\"tipo\":\"gas\",\"valor\":1.51,\"base_mv\":710,\"unidad\":\"rel\",\"min\":1.35,\"ok\":true,\"n\":80}. Especificación completa: `docs/specs/protocolo_serial.md`.", { etiqueta: "Tabla B1" }),
  anexo("Anexo C. Claves de configuración"),
  ...tabla("", "Claves de configuración del firmware", ["Clave", "Rango", "Valor final", "Función"], [
    ["pwm_banda1, pwm_banda2", "0–255", "115, 115", "Velocidad de cada banda"],
    ["luz_reposo, luz_medida", "0–180°", "90°, 0°", "Ángulos del servo de E2"],
    ["gas_reposo, gas_medida", "0–180°", "90°, 0°", "Ángulos del servo de E3"],
    ["luz_min", "0–5000 mV", "1200", "Contraste mínimo del faro"],
    ["temp_min, temp_max", "−10–125 °C", "55, 125", "Ventana de temperatura de E1"],
    ["gas_min", "1,01–10", "1,35", "Relación mínima de gases"],
    ["modo_posicion", "0–2", "0", "Parada por tiempo, sensor IR o PIR"],
    ["t_e1, t_e2, t_e3, t_salida", "0–30 000 ms", "250, 1200, 2550, 1000", "Tramos de banda"],
    ["timeout", "3000–60 000 ms", "15 000", "Tiempo máximo por estación (modos 1 y 2)"],
  ], [2700, 1700, 1960, 3000], "Fuente: `docs/specs/protocolo_serial.md`.", { etiqueta: "Tabla C1" }),
  anexo("Anexo D. Repositorio y reproducción"),
  new Paragraph({ spacing: DOBLE, indent: { firstLine: 720 }, children: [
    ...runs("El código, las figuras editables, la bitácora y los generadores de las entregas están en el repositorio "),
    new ExternalHyperlink({ link: "https://github.com/JuanGonzalezx/MotoCheck_CDA", children: [new TextRun({ text: "https://github.com/JuanGonzalezx/MotoCheck_CDA", style: "Hyperlink" })] }),
    ...runs(". Para reproducir el sistema: compilar y cargar `firmware/motocheck_uno` con `arduino-cli` (placa `arduino:avr:uno`, carga a 57 600 baudios); en `software/puente`, ejecutar `npm install` y `npm start` con el puerto serie en el archivo `.env`, o `npm run simular` para usar el panel sin hardware, y `npm test` para las pruebas automáticas. Este informe se genera con `entregas/03_fase3/generar_informe.cjs`."),
  ] }),
];

// ---------- documento ----------
const estiloLeyenda = (id) => ({
  id, name: id, basedOn: "Normal", next: "Normal", quickFormat: true,
  run: { font: FONT, size: 24 }, paragraph: { spacing: { before: 240, after: 0, line: 480 }, keepNext: true },
});
const doc = new Document({
  creator: "Juan Diego Rendón Tabares; Juan David Ocampo González",
  title: T.TITULO,
  description: "Informe final del proyecto MotoCheck Lab",
  ...(estimador ? { pageNumbers: estimador } : { features: { updateFields: true } }),
  styles: {
    default: { document: { run: { font: FONT, size: 24 } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 24, bold: true }, paragraph: { alignment: AlignmentType.CENTER, spacing: { before: 240, after: 0, line: 480 }, keepNext: true, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 24, bold: true }, paragraph: { spacing: { before: 120, after: 0, line: 480 }, keepNext: true, outlineLevel: 1 } },
      { id: "Heading3", name: "Heading 3", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 24, bold: true, italics: true }, paragraph: { spacing: { before: 120, after: 0, line: 480 }, keepNext: true, outlineLevel: 2 } },
      { id: "TituloAnexo", name: "TituloAnexo", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 24, bold: true }, paragraph: { spacing: { before: 240, after: 0, line: 480 }, keepNext: true, outlineLevel: 1 } },
      estiloLeyenda("TituloFigura"),
      estiloLeyenda("TituloTabla"),
    ],
  },
  numbering: { config: [{ reference: "objetivos", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] }] },
  sections: [{
    properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 }, pageNumbers: { start: 1 } } },
    headers: {
      default: new Header({ children: [new Paragraph({ tabStops: [{ type: TabStopType.RIGHT, position: 9360 }], children: [
        new TextRun({ text: T.TITULO_CORTO, size: 20 }),
        new TextRun({ children: [new Tab(), PageNumber.CURRENT], size: 20 }),
      ] })] }),
    },
    children: [...portada, ...preliminares, ...cuerpo],
  }],
});

if (nFig !== ORDEN.F.length || nTab !== ORDEN.T.length || nEc !== ORDEN.E.length) {
  throw new Error(`Numeración incompleta: ${nFig} figuras, ${nTab} tablas, ${nEc} ecuaciones`);
}
const salida = path.join(__dirname, "Informe_Final_MotoCheck_Rendon_Ocampo.docx");
Packer.toBuffer(doc).then((b) => {
  fs.writeFileSync(salida, b);
  console.log(`OK ${salida} · ${nFig} figuras · ${nTab} tablas · ${nEc} ecuaciones · ${T.REFERENCIAS.length} referencias · páginas estimadas: ${estimador ? "sí" : "no"}`);
});
