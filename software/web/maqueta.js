import { estadoMaqueta, PUNTOS } from "./movimiento-maqueta.mjs";

const ETIQUETAS = ["Temperatura", "Faro", "Gases"];
const SENAL = { espera: "Pendiente", activa: "Midiendo", ok: "Pasa", falla: "No pasa" };
const ALTURA_BANDA = 0.67;
const EMPALME = 0.92;
const REDUCIR = matchMedia("(prefers-reduced-motion: reduce)");

export function montarMaqueta(host) {
  if (!host) return { actualizar() {}, conectar() {} };

  host.classList.add("maqueta");
  host.innerHTML = `
    <div class="maqueta-pantalla" role="img" aria-label="Maqueta de inspección de dos bandas con tres estaciones">
      <div class="maqueta-alternativa" aria-hidden="true">
        <div class="maqueta-pista"><i></i><i></i><b></b></div>
      </div>
      <div class="maqueta-rotulos" aria-hidden="true">
        ${ETIQUETAS.map((nombre, i) => `<span data-senal="espera"><b>E${i + 1}</b> <span>${nombre}</span></span>`).join("")}
      </div>
    </div>
    <div class="maqueta-pie">
      <p class="maqueta-estado" role="status">Esperando telemetría</p>
      <div class="maqueta-vistas" aria-label="Vista de la maqueta" hidden>
        <button type="button" data-vista="perspectiva" aria-pressed="true">Perspectiva</button>
        <button type="button" data-vista="planta" aria-pressed="false">Planta</button>
      </div>
    </div>`;

  const pantalla = host.querySelector(".maqueta-pantalla");
  const alternativa = host.querySelector(".maqueta-alternativa");
  const rotulos = [...host.querySelector(".maqueta-rotulos").children];
  const status = host.querySelector(".maqueta-estado");
  const vistas = host.querySelector(".maqueta-vistas");
  let estado;
  let enLinea = false;
  let recibido = 0;
  let horaServidor = 0;
  let cuadro;
  let animacion;
  let dibujar3D;
  let ultimasSenales;
  let falloVista = false;

  function ahora(cliente = performance.now()) {
    return horaServidor + (enLinea ? Math.max(0, cliente - recibido) : 0);
  }

  function dibujar(cliente = performance.now()) {
    animacion = undefined;
    const cuadroNuevo = estadoMaqueta(estado, ahora(cliente));
    if (!REDUCIR.matches || !cuadroNuevo.marcha || !cuadro) cuadro = cuadroNuevo;
    const senales = cuadroNuevo.senales.join();
    if (ultimasSenales !== senales) {
      ultimasSenales = senales;
      rotulos.forEach((rotulo, i) => { rotulo.dataset.senal = cuadroNuevo.senales[i]; });
      pantalla.setAttribute("aria-label", `Maqueta de dos bandas. ${ETIQUETAS.map((nombre, i) => `${nombre}: ${SENAL[cuadroNuevo.senales[i]]}`).join(". ")}.`);
    }
    alternativa.style.setProperty("--posicion-carro", `${(cuadro.x - PUNTOS[0]) / (PUNTOS[4] - PUNTOS[0]) * 100}%`);
    dibujar3D?.(cuadro, cuadroNuevo.senales);
    const servoEnMovimiento = ["DESPLEGANDO", "RETIRANDO"].includes(estado?.ciclo?.fase);
    if (enLinea && !REDUCIR.matches && (cuadro.marcha || (cuadro.midiendo && servoEnMovimiento))) pedirCuadro();
  }

  function pedirCuadro() {
    if (animacion === undefined) animacion = requestAnimationFrame(dibujar);
  }

  function mostrarEstado() {
    const sinVista = falloVista ? "Vista esquemática · " : "";
    const posicion = "Posición estimada por la fase de la línea";
    const conexion = !estado ? "Esperando telemetría" : "Sin conexión · vista en pausa";
    const texto = sinVista + (enLinea ? posicion : conexion);
    if (status.textContent !== texto) status.textContent = texto;
  }

  function actualizar(snapshot) {
    estado = snapshot;
    enLinea = snapshot.enLinea ?? Boolean(snapshot.conexion?.conectado);
    recibido = performance.now();
    horaServidor = Number.isFinite(snapshot.hora_servidor) ? snapshot.hora_servidor : Date.now();
    mostrarEstado();
    pedirCuadro();
  }

  function conectar(conectado) {
    if (conectado || !enLinea) return;
    horaServidor = ahora();
    enLinea = false;
    mostrarEstado();
    pedirCuadro();
  }

  import("/vendor/three/three.module.js").then((THREE) => {
    const vista = crearVista(THREE, pantalla, rotulos);
    dibujar3D = vista.dibujar;
    pantalla.classList.add("maqueta-webgl");
    vistas.hidden = false;
    vistas.addEventListener("click", (event) => {
      const boton = event.target.closest("button[data-vista]");
      if (!boton) return;
      vistas.querySelectorAll("button").forEach((control) => control.setAttribute("aria-pressed", String(control === boton)));
      vista.cambiar(boton.dataset.vista);
      pedirCuadro();
    });
    vista.canvas.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      falloVista = true;
      pantalla.classList.remove("maqueta-webgl");
      vistas.hidden = true;
      dibujar3D = undefined;
      rotulos.forEach((rotulo) => rotulo.removeAttribute("style"));
      mostrarEstado();
    });
    vista.canvas.addEventListener("webglcontextrestored", () => {
      falloVista = false;
      pantalla.classList.add("maqueta-webgl");
      vistas.hidden = false;
      dibujar3D = vista.dibujar;
      mostrarEstado();
      pedirCuadro();
    });
    new ResizeObserver(pedirCuadro).observe(pantalla);
    pedirCuadro();
  }).catch(() => {
    falloVista = true;
    mostrarEstado();
  });

  REDUCIR.addEventListener("change", pedirCuadro);
  pedirCuadro();
  return { actualizar, conectar };
}

function crearVista(THREE, pantalla, rotulos) {
  const render = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  render.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  render.shadowMap.enabled = true;
  render.shadowMap.type = THREE.PCFShadowMap;
  render.toneMapping = THREE.ACESFilmicToneMapping;
  render.toneMappingExposure = 1.28;
  render.domElement.setAttribute("aria-hidden", "true");
  pantalla.prepend(render.domElement);

  const escena = new THREE.Scene();
  const camara = new THREE.OrthographicCamera(-8, 8, 5, -5, 0.1, 60);
  escena.add(new THREE.HemisphereLight(0xe8f2ff, 0x8996a3, 2.45));
  const luz = new THREE.DirectionalLight(0xffe7cb, 2.5);
  luz.position.set(-4, 9, 6);
  luz.castShadow = true;
  luz.shadow.mapSize.set(1024, 1024);
  Object.assign(luz.shadow.camera, { left: -9, right: 9, top: 8, bottom: -7, far: 28 });
  luz.shadow.normalBias = 0.024;
  escena.add(luz);

  const material = (color, parametros) => new THREE.MeshStandardMaterial({ color, roughness: 0.68, ...parametros });
  const madera = material(0xbd956c);
  const metal = material(0x95a9bd, { metalness: 0.4, roughness: 0.36 });
  const base = material(0x384755);
  const plastico = material(0x202931);
  const detalle = material(0x52729a);
  const placa = material(0x24664d);
  const acento = material(0xe58a38);
  const goma = material(0x13191e, { roughness: 0.94 });

  function pieza(padre, geometria, mat, x, y, z) {
    const obj = new THREE.Mesh(geometria, mat);
    obj.position.set(x, y, z);
    obj.castShadow = true;
    obj.receiveShadow = true;
    padre.add(obj);
    return obj;
  }

  function caja(padre, x, y, z, a, h, p, mat) {
    return pieza(padre, new THREE.BoxGeometry(a, h, p), mat, x, y, z);
  }

  function cilindro(padre, x, y, z, radio, alto, mat) {
    return pieza(padre, new THREE.CylinderGeometry(radio, radio, alto, 16), mat, x, y, z);
  }

  const suelo = pieza(escena, new THREE.PlaneGeometry(160, 160), material(0x202c39), 0, -0.045, 0);
  suelo.rotation.x = -Math.PI / 2;
  suelo.castShadow = false;
  const rejilla = new THREE.GridHelper(80, 80, 0x435268, 0x344154);
  rejilla.position.y = -0.027;
  escena.add(rejilla);
  caja(escena, 0, 0.095, 0, 14.25, 0.2, 3.95, base);

  function banda(inicio, fin, color, estria) {
    const longitud = fin - inicio;
    const x = (inicio + fin) / 2;
    const imagen = document.createElement("canvas");
    imagen.width = imagen.height = 64;
    const ctx = imagen.getContext("2d");
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = estria;
    ctx.fillRect(0, 0, 6, 64);
    const textura = new THREE.CanvasTexture(imagen);
    textura.wrapS = THREE.RepeatWrapping;
    textura.repeat.x = longitud * 3.5;
    textura.colorSpace = THREE.SRGBColorSpace;
    textura.anisotropy = Math.min(4, render.capabilities.getMaxAnisotropy());
    caja(escena, x, ALTURA_BANDA - 0.23, 0, longitud, 0.2, 1.88, madera);
    const superficie = pieza(escena, new THREE.PlaneGeometry(longitud, 1.75), material(0xffffff, { map: textura }), x, ALTURA_BANDA, 0);
    superficie.rotation.x = -Math.PI / 2;
    for (const extremo of [inicio + 0.13, fin - 0.13]) {
      cilindro(escena, extremo, ALTURA_BANDA - 0.12, 0, 0.12, 1.75, metal).rotation.x = Math.PI / 2;
      for (const lado of [-1, 1]) caja(escena, extremo, 0.33, lado * 0.77, 0.19, 0.34, 0.19, madera);
    }
    for (const lado of [-1, 1]) caja(escena, x, ALTURA_BANDA - 0.03, lado * 0.93, longitud, 0.18, 0.12, madera);
    return textura;
  }

  const bandas = [
    banda(-6.8, EMPALME - 0.035, "#1b5875", "#245f7a"),
    banda(EMPALME + 0.035, 6.8, "#603240", "#6b3c49"),
  ];
  for (const x of [-6.38, 6.38]) {
    // Las marcas de dirección hacen legibles los extremos desde ambas vistas.
    const marca = new THREE.Shape();
    marca.moveTo(-0.32, -0.14);
    marca.lineTo(-0.16, 0);
    marca.lineTo(-0.32, 0.14);
    marca.lineTo(0, 0.14);
    marca.lineTo(0.18, 0);
    marca.lineTo(0, -0.14);
    marca.closePath();
    const flecha = pieza(escena, new THREE.ShapeGeometry(marca), material(0xdfc6a1), x, ALTURA_BANDA + 0.012, 0);
    flecha.rotation.x = -Math.PI / 2;
    flecha.castShadow = false;
  }

  const estadosLuz = { espera: 0x536278, activa: 0xfabd65, ok: 0x36d391, falla: 0xfa6168 };
  const estaciones = PUNTOS.slice(1, 4).map((x, i) => {
    for (const lado of [-1, 1]) {
      caja(escena, x, 1.22, lado * 1.53, 0.19, 2.18, 0.2, madera);
      caja(escena, x, 0.28, lado * 1.53, 0.44, 0.2, 0.46, base);
    }
    caja(escena, x, 2.26, 0, 0.27, 0.24, 3.25, madera);
    caja(escena, x, 2.25, 0, 0.43, 0.27, 0.44, plastico);
    cilindro(escena, x, 2.055, 0, 0.138, 0.14, detalle);
    caja(escena, x, 1.9, 1.657, 0.23, 0.39, 0.085, plastico);
    const lampara = material(estadosLuz.espera, { emissive: estadosLuz.espera, emissiveIntensity: 0.15 });
    const led = cilindro(escena, x, 1.95, 1.71, 0.071, 0.064, lampara);
    led.rotation.x = Math.PI / 2;
    cilindro(escena, x, 1.8, 1.71, 0.047, 0.056, material(0x495566)).rotation.x = Math.PI / 2;
    let brazo;
    if (i === 0) {
      cilindro(escena, x, 1.1, 1.19, 0.054, 0.65, metal).rotation.x = Math.PI / 2;
    } else {
      const lado = i === 1 ? 1 : -1;
      caja(escena, x, 0.95, lado * 1.2, 0.42, 0.37, 0.32, detalle);
      brazo = new THREE.Group();
      brazo.position.set(x, 1.15, lado * 1.15);
      brazo.rotation.y = lado * Math.PI / 2;
      escena.add(brazo);
      caja(brazo, 0, 0, lado * -0.38, 0.15, 0.11, 0.86, madera);
      caja(brazo, 0, 0, lado * -0.83, 0.22, 0.145, 0.23, placa);
      cilindro(brazo, 0, 0.085, lado * -0.84, i === 1 ? 0.064 : 0.1, 0.09, i === 1 ? acento : metal);
    }
    return { brazo, lampara, texto: new THREE.Vector3(x, 2.8, 0) };
  });

  const carro = new THREE.Group();
  carro.position.set(PUNTOS[0], ALTURA_BANDA, 0);
  escena.add(carro);
  const carroceria = material(0xff691c, { metalness: 0.17, roughness: 0.27 });
  const cristal = material(0x293b4b, { metalness: 0.32, roughness: 0.22 });
  function perfil(puntos, ancho, mat) {
    const forma = new THREE.Shape();
    puntos.forEach(([x, y], i) => i === 0 ? forma.moveTo(x, y) : forma.lineTo(x, y));
    forma.closePath();
    return pieza(carro, new THREE.ExtrudeGeometry(forma, { depth: ancho, bevelSize: 0.024, bevelThickness: 0.024, bevelSegments: 2 }), mat, 0, 0, -ancho / 2);
  }
  perfil([[-0.76, 0.15], [0.75, 0.15], [0.81, 0.27], [0.74, 0.36], [-0.69, 0.38], [-0.81, 0.28]], 0.7, carroceria);
  perfil([[-0.45, 0.35], [-0.24, 0.53], [0.23, 0.53], [0.48, 0.35]], 0.55, cristal);
  caja(carro, -0.01, 0.555, 0, 0.41, 0.045, 0.55, carroceria);
  caja(carro, -0.01, 0.579, 0, 0.41, 0.008, 0.095, acento);
  for (const lado of [-1, 1]) {
    caja(carro, 0.8, 0.28, lado * 0.22, 0.045, 0.086, 0.16, material(0xffe1a2));
    caja(carro, -0.797, 0.28, lado * 0.22, 0.045, 0.063, 0.16, material(0xb72432));
    for (const x of [-0.52, 0.51]) {
      cilindro(carro, x, 0.148, lado * 0.348, 0.148, 0.14, goma).rotation.x = Math.PI / 2;
      cilindro(carro, x, 0.148, lado * 0.428, 0.081, 0.024, metal).rotation.x = Math.PI / 2;
    }
  }

  const proyeccion = new THREE.Vector3();
  const desplazamientos = [0, 0];
  let vista = "perspectiva";
  let ancho = 0;
  let alto = 0;
  let cuadroAnterior;
  function colocarCamara() {
    const planta = vista === "planta";
    const mitadHorizontal = planta ? 7.7 : 7.85;
    const mitadVertical = planta ? 2.6 : 3.35;
    const proporcion = ancho / alto;
    const semialto = Math.max(mitadVertical, mitadHorizontal / proporcion);
    camara.left = -semialto * proporcion;
    camara.right = semialto * proporcion;
    camara.top = semialto;
    camara.bottom = -semialto;
    camara.position.set(planta ? 0 : 4.2, planta ? 18 : 9, planta ? 0.001 : 13);
    camara.lookAt(0, 0.98, 0);
    camara.updateProjectionMatrix();
    camara.updateMatrixWorld();
  }

  function dibujar(cuadro, senales) {
    if (!pantalla.clientWidth || !pantalla.clientHeight) return;
    if (ancho !== pantalla.clientWidth || alto !== pantalla.clientHeight) {
      ancho = pantalla.clientWidth;
      alto = pantalla.clientHeight;
      render.setSize(ancho, alto, false);
      colocarCamara();
    }
    const delta = cuadroAnterior?.marcha && cuadroAnterior.estacion === cuadro.estacion
      ? Math.max(0, Math.min(80, cuadro.ms - cuadroAnterior.ms))
      : 0;
    cuadroAnterior = cuadro;
    carro.position.x = cuadro.x;
    bandas.forEach((textura, i) => {
      if (cuadro.marcha) desplazamientos[i] = (desplazamientos[i] - delta * cuadro.pwm[i] / 36000) % 1;
      textura.offset.x = desplazamientos[i];
    });
    estaciones.forEach(({ brazo, lampara, texto }, i) => {
      const color = estadosLuz[senales[i]];
      lampara.color.setHex(color);
      lampara.emissive.setHex(color);
      lampara.emissiveIntensity = senales[i] === "espera" ? 0.14 : 0.75;
      if (brazo) brazo.rotation.y = (i === 1 ? 1 : -1) * (1 - (cuadro.estacion === i ? cuadro.servo : 0)) * Math.PI / 2;
      const ancla = proyeccion.copy(texto);
      if (vista === "planta") ancla.z = -1.84;
      ancla.project(camara);
      rotulos[i].style.left = `${(ancla.x + 1) * 50}%`;
      rotulos[i].style.top = `${(1 - ancla.y) * 50}%`;
    });
    render.render(escena, camara);
  }

  return { canvas: render.domElement, dibujar, cambiar(nueva) { vista = nueva; colocarCamara(); } };
}
