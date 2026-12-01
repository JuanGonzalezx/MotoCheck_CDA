// Texto del informe final. Lo usa generar_informe.cjs.
// Formato en línea: *cursiva*, **negrita**. Los datos salen de docs/bitacora.md.
const NB = " "; // espacio no separable para miles y unidades

const TITULO = "MotoCheck Lab: línea automatizada de preinspección de motocicletas a escala con bandas transportadoras, Arduino UNO y supervisión web en la nube";
const TITULO_CORTO = "MOTOCHECK LAB: PREINSPECCIÓN AUTOMATIZADA DE MOTOCICLETAS";

const INTRO = [
  "La automatización industrial consiste en ejecutar un proceso con mínima intervención humana mediante sensores que miden el estado de la planta, un controlador que decide con base en reglas y actuadores que modifican el proceso (Groover, 2015). Cuando esa lógica se aplica a la inspección, el resultado es una línea que revisa el 100 % de las unidades con el mismo criterio y deja un registro trazable de cada decisión. En Colombia, la revisión técnico-mecánica y de emisiones contaminantes de las motocicletas es obligatoria y se realiza en Centros de Diagnóstico Automotor (CDA) acreditados (Congreso de la República de Colombia, 2002; Ministerio de Transporte de Colombia, 2013), donde se combinan mediciones de luz, temperatura y gases con pasos manuales que alargan los tiempos de atención (Navarro-Alcendra et al., 2024).",
  "Este informe presenta MotoCheck Lab, una maqueta funcional que lleva un vehículo a escala por dos bandas transportadoras y lo detiene en tres estaciones de prueba: temperatura del motor, luz del faro y presencia de gases de escape. Un Arduino UNO coordina las bandas, los brazos servoaccionados, los LEDs y el zumbador; un puente en Node.js recibe cada medición por USB, la guarda en la nube y la muestra en un panel web con una maqueta 3D en tiempo real. A lo largo del documento se describen la normativa y los antecedentes, el diseño de la línea, los componentes con sus fotografías, los cálculos de diseño, la simulación, las evidencias del montaje y los resultados de las pruebas, incluidos los problemas que aparecieron y la forma en que se resolvieron.",
  "El propósito del trabajo es demostrar, con datos medidos en laboratorio, que una línea de preinspección de bajo costo puede ejecutar una secuencia completa de pruebas de forma repetible y trazable. De allí la importancia de **diseñar, implementar, calibrar y evaluar** el prototipo como un sistema integrado y no como sensores aislados: solo así es posible cuantificar el tiempo de ciclo, la repetibilidad de las paradas y la confiabilidad de cada decisión de aprobación o rechazo.",
];

const OBJ_GENERAL = "Desarrollar un prototipo a escala de una línea automatizada de preinspección de motocicletas, con tres estaciones de prueba (temperatura, faro y gases) sobre dos bandas transportadoras, controlado por un Arduino UNO y supervisado desde un panel web con almacenamiento en la nube, para evaluar en laboratorio su repetibilidad, su tiempo de ciclo y la confiabilidad de sus decisiones.";
const OBJ_ESPECIFICOS = [
  "**Identificar** las variables, los instrumentos y la normativa aplicables a las pruebas de temperatura, iluminación y emisiones de la revisión técnico-mecánica de motocicletas, para definir los criterios de aceptación de cada estación.",
  "**Diseñar** la arquitectura de la línea: estructura de tres estaciones y dos bandas, instrumentación con nomenclatura ISA-5.1, mapa de entradas y salidas y máquina de estados del controlador.",
  "**Implementar** el prototipo físico y su software (firmware en Arduino UNO, puente serial en Node.js, panel web con maqueta 3D y base de datos MongoDB Atlas), integrando al menos cuatro entradas y cuatro salidas.",
  "**Evaluar** el funcionamiento de la línea mediante ciclos completos de inspección, calibrando los tiempos de recorrido y los umbrales, y midiendo el tiempo de ciclo, su repetibilidad y los aciertos y falsas alarmas de cada estación.",
];

const PROBLEMA = "La revisión técnico-mecánica de motocicletas reúne mediciones de naturaleza distinta, como la iluminación del faro, las emisiones de gases y el estado térmico del motor, que exigen condiciones controladas y equipos específicos (Ha & Hong, 2020; Szymlet et al., 2024; Vojtisek-Lom et al., 2020). Cuando estas verificaciones dependen de pasos manuales y de registros dispersos, aumentan el tiempo de atención, los errores de clasificación (aprobar un vehículo defectuoso o rechazar uno en buen estado) y la dificultad para auditar los resultados (Khir Johari et al., 2018; Schulz & Franck, 2021). En el ámbito académico, además, no se dispone de un modelo a escala que permita estudiar cómo transportar, posicionar, medir y registrar automáticamente estas pruebas. El problema que aborda este proyecto es, entonces, integrar transporte, posicionamiento, sensado, control secuencial y registro digital en una línea de preinspección reproducible y de bajo costo.";

const JUSTIFICACION = "Automatizar una inspección permite pasar de verificaciones manuales por muestreo a una revisión del 100 % de las unidades, con criterios uniformes y registro trazable (Groover, 2015). La adquisición de datos con tableros de supervisión mejora el monitoreo de las bandas transportadoras (Kalyan Chakravarthy et al., 2027; Singh et al., 2026), y los sistemas automáticos de inspección deben diseñarse con un retorno seguro a la operación manual cuando fallan (González-Prida Díaz et al., 2027). MotoCheck Lab aplica en un solo sistema los contenidos del curso (sensores, actuadores, control secuencial, supervisión tipo SCADA y metrología) y permite medir de forma cuantitativa el tiempo de ciclo y la repetibilidad. El prototipo no pretende certificar vehículos: busca generar evidencia sobre la viabilidad de automatizar verificaciones preliminares con instrumentación de bajo costo.";

const ANTECEDENTES = [
  "Las inspecciones técnicas periódicas se han estudiado como herramientas de seguridad vial y de control ambiental, con efectos económicos medibles (Schulz & Franck, 2021) y con la capacidad de identificar a los grandes emisores mediante umbrales de ensayo bien definidos (Melas et al., 2027; Zhao et al., 2027). En los vehículos de dos ruedas, la medición de emisiones requiere instrumentos y procedimientos normalizados (Szymlet et al., 2024; Vojtisek-Lom et al., 2020), la iluminación del faro depende de la distancia, el ángulo y la luz ambiente (Ha & Hong, 2020; Vrabel et al., 2023), y el estado térmico y de rodadura se infiere de magnitudes indirectas (Kusalaphirom et al., 2022, 2023; Luo et al., 2027). La organización del flujo de los centros de inspección también se ha modelado para reducir las esperas (Khir Johari et al., 2018; Navarro-Alcendra et al., 2024).",
  "En la manufactura, la inspección automatizada se aplica a la alineación de componentes de baterías (Ji et al., 2027), a la detección de anomalías superficiales (Li et al., 2027), a la clasificación de productos sobre bandas transportadoras (Flores et al., 2027) y al monitoreo de las propias bandas (Kalyan Chakravarthy et al., 2027; Santos et al., 2020; Singh et al., 2026). En la inspección de infraestructura se han integrado la termografía (Alvarado-Hernández et al., 2022; Araujo et al., 2027), la visión artificial en el borde (Huang et al., 2027; Vikash et al., 2027) y la colaboración entre personas y robots (Mao et al., 2027).",
  "En motocicletas, los antecedentes de bajo costo se concentran en pruebas aisladas: el control automático del faro (Calma, 2023), la evaluación de emisiones con sensores de gases y lógica difusa (Afridon et al., 2025) y el registro de variables de operación con sensores embarcados (Kusalaphirom et al., 2022). En la literatura revisada no se encontró un modelo a escala que integre transporte, posicionamiento, varias pruebas secuenciales y registro en la nube. Ese vacío es el que cubre MotoCheck Lab.",
];

const HISTORIA = [
  "La automatización de líneas de producción tiene su punto de partida moderno en el controlador lógico programable (PLC), desarrollado a finales de la década de 1960 para reemplazar los tableros de relés de la industria automotriz; desde entonces, el control secuencial con temporizadores, sensores de posición y lógica de enclavamiento es la base de las líneas de transferencia y de inspección (Groover, 2015). La supervisión pasó luego de los paneles de luces a los sistemas SCADA, que muestran el estado de la planta y guardan su historial en una base de datos (Creus Solé, 2010).",
  "En el ámbito educativo, la plataforma Arduino surgió en 2005 en el Interaction Design Institute Ivrea (Italia) como una placa abierta y económica basada en microcontroladores AVR, y se convirtió en una herramienta común para prototipar sistemas de control (Arduino, s. f.-a). La placa usada en este proyecto conserva el microcontrolador ATmega328P del Arduino UNO R3 (Arduino, s. f.-b; Microchip Technology, s. f.) y añade un módulo ESP8266, que queda disponible para una futura conexión inalámbrica.",
];

const NORMATIVA = [
  "La **Ley 769 de 2002** (Código Nacional de Tránsito) obliga a los vehículos, incluidas las motocicletas, a aprobar la revisión técnico-mecánica y de emisiones contaminantes (Congreso de la República de Colombia, 2002). La **Resolución 3768 de 2013** del Ministerio de Transporte fija las condiciones de habilitación y funcionamiento de los CDA (Ministerio de Transporte de Colombia, 2013), y estos deben estar acreditados por el ONAC bajo la norma **ISO/IEC 17020**, que establece los requisitos de los organismos que realizan inspección (International Organization for Standardization [ISO], 2012; Organismo Nacional de Acreditación de Colombia [ONAC], s. f.).",
  "El procedimiento técnico de la revisión se describe en la **NTC 5375**, que incluye los requisitos para motocicletas, y la medición de gases de escape de motocicletas en ralentí se rige por la **NTC 5365** (Instituto Colombiano de Normas Técnicas y Certificación [ICONTEC], 2012a, 2012b). Los límites máximos de emisión de las fuentes móviles terrestres están en la **Resolución 762 de 2022** del Ministerio de Ambiente y Desarrollo Sostenible (2022). Para identificar los instrumentos del prototipo se usó la norma **ANSI/ISA-5.1** (International Society of Automation [ISA], 2009). MotoCheck Lab toma de estas normas la secuencia de pruebas y la lógica de aceptación por umbral, pero sus mediciones son indicativas y no sustituyen los equipos certificados de un CDA.",
];

const GLOSARIO = [
  ["Automatización", "Uso de sensores, controladores y actuadores para que un proceso se ejecute con mínima intervención humana (Groover, 2015)."],
  ["Banda transportadora", "Sistema de manejo de materiales que desplaza las piezas sobre una cinta movida por un rodillo motorizado (Groover, 2015)."],
  ["Sensor / transductor", "Elemento que convierte una magnitud física en una señal eléctrica medible (Pallás Areny, 2003)."],
  ["Transmisor", "Instrumento que capta la variable y la envía como señal normalizada al controlador (Creus Solé, 2010)."],
  ["Actuador", "Elemento final que modifica el proceso según la orden del controlador: motor, servomotor, LED o zumbador."],
  ["Microcontrolador", "Computador en un solo chip con CPU, memoria y periféricos (ADC, temporizadores, PWM); aquí, el ATmega328P (Microchip Technology, s. f.)."],
  ["ADC", "Convertidor analógico-digital. El del ATmega328P tiene 10 bits: 1024 niveles entre 0 y 5 V."],
  ["PWM", "Modulación por ancho de pulso. Regula la tensión media de un motor variando el ciclo útil de una señal cuadrada."],
  ["Puente H (L298N)", "Circuito de cuatro interruptores que permite fijar el sentido y la velocidad de un motor de corriente continua (STMicroelectronics, s. f.)."],
  ["Servomotor", "Motor con realimentación interna de posición que gira al ángulo indicado por un pulso de 0,5–2,4 ms cada 20 ms."],
  ["Fotocelda (LDR)", "Resistencia cuyo valor disminuye al aumentar la luz incidente; con un divisor de tensión se lee como voltaje."],
  ["DS18B20", "Termómetro digital de bus 1-Wire, de −55 a 125 °C y resolución de hasta 0,0625 °C (Maxim Integrated, s. f.)."],
  ["MQ-2", "Sensor de gases de óxido metálico (SnO₂) con calentador interno; su resistencia baja con gases combustibles y humo (Hanwei Electronics, s. f.)."],
  ["PIR", "Sensor infrarrojo pasivo que detecta cambios de radiación térmica, como el movimiento de una persona."],
  ["Control ON-OFF", "Estrategia en la que la salida toma solo dos valores según la variable esté por encima o por debajo de un umbral (Ogata, 2010)."],
  ["Máquina de estados", "Modelo de control secuencial en el que el sistema pasa entre estados definidos cuando se cumplen condiciones o tiempos."],
  ["Línea base", "Lectura de referencia tomada al inicio de cada inspección para compensar la deriva del sensor."],
  ["Umbral", "Valor límite con el que se compara una medición para decidir si la prueba se aprueba."],
  ["Calibración", "Ajuste de parámetros para que la respuesta del sistema coincida con un patrón o con la posición deseada."],
  ["Repetibilidad", "Grado de concordancia entre mediciones sucesivas del mismo mensurando en las mismas condiciones (Pallás Areny, 2003)."],
  ["Error tipo I / tipo II", "Falsa alarma (rechazar una unidad buena) y falla no detectada (aprobar una defectuosa) (Groover, 2015)."],
  ["Tiempo de ciclo", "Tiempo que tarda la línea en completar la inspección de una unidad."],
  ["SCADA", "Sistema de supervisión, control y adquisición de datos que muestra el estado del proceso y registra su historial."],
  ["Gemelo digital", "Representación virtual de un sistema físico que reproduce su estado o comportamiento."],
  ["CDA / RTMyEC", "Centro de Diagnóstico Automotor / revisión técnico-mecánica y de emisiones contaminantes."],
];

const METODOLOGIA = [
  "Se realizó una investigación aplicada, de enfoque cuantitativo y diseño experimental de laboratorio. El trabajo siguió las ocho iteraciones de la guía del curso, organizadas en *sprints* semanales de construcción y prueba ({T:fases}). Primero se validó la secuencia en un gemelo digital y en un simulador del controlador; luego se construyó la maqueta física, se calibraron los tiempos y umbrales con el hardware real y se registraron todas las pruebas en una bitácora versionada en el repositorio del proyecto.",
  "Durante el desarrollo el diseño cambió según la evidencia. El controlador previsto inicialmente era un ESP32, pero la placa disponible resultó ser una UNO+WiFi R3 con ATmega328P, por lo que se portó todo el firmware a Arduino UNO. La estación de rueda con sensor Hall se eliminó y la línea quedó con tres estaciones sobre dos bandas. Los sensores PIR, previstos para detectar la llegada del vehículo, no lo detectaron, de modo que la parada pasó a hacerse por tiempo calibrado con pulsos de banda.",
];

const PROCESO = "La inspección comienza cuando el operador escribe la placa en el panel y pulsa **Iniciar inspección** (o presiona el pulsador de la línea). El controlador toma la línea base de la fotocelda y del MQ-2, enciende las dos bandas y detiene el vehículo frente a cada estación. En E1 la sonda DS18B20 es fija y mide durante 4 s. En E2 y E3 un servomotor despliega el instrumento hacia el vehículo, se promedian las muestras y el brazo vuelve a su reposo antes del siguiente avance. Al final, cada estación enciende su LED verde o rojo, el zumbador anuncia el resultado global y el puente guarda el documento de la inspección. La {T:estaciones} resume las variables y los criterios de cada estación.";

const SOFTWARE = [
  "El firmware (v0.4-uno, 16 964 bytes de flash y 490 bytes de RAM) se escribió en C++ para el núcleo AVR de Arduino y se compiló con Arduino CLI. Es no bloqueante: la máquina de estados avanza con `millis()`, de modo que el controlador atiende el puerto serial mientras las bandas se mueven. La comunicación con el PC usa mensajes JSON de una línea a 115 200 baudios (Anexo B); el PC envía órdenes de texto como `START;placa`, `STOP` o `CFG;clave=valor`, y la placa responde con eventos de estado, prueba y fin.",
  "El puente en Node.js valida la placa, impide iniciar una inspección con la línea ocupada y reenvía los umbrales guardados cada vez que el Arduino se reinicia, porque la configuración ajustada en caliente vive en la RAM. Cada inspección se guarda en MongoDB Atlas (MongoDB, Inc., s. f.) como un documento con la placa, el resultado, las tres pruebas, la línea base, la duración, el origen (controlador real o simulador) y los umbrales vigentes; sin conexión, se guarda en un archivo local y se sincroniza después. El panel web, servido por el mismo puente, recibe los eventos por Socket.IO y dibuja la línea con Three.js (three.js authors, s. f.).",
];

const SIMULACION = [
  "Antes de tener el hardware se usaron dos simulaciones. La primera fue un gemelo digital en HTML, construido en la Fase 1, que permitió revisar la distribución de las estaciones y el cableado. La segunda es un simulador del controlador incluido en el puente (`npm run simular`): responde a los mismos comandos y emite los mismos eventos que el firmware, con los tiempos reales divididos por un factor de velocidad, e incluye interruptores para inyectar fallas (faro débil, motor caliente, gases insuficientes y atasco de la banda). Con él se desarrollaron el panel y 13 pruebas automáticas del software, que pasan en su totalidad.",
  "La {F:panel3d} muestra el panel durante una inspección simulada con los umbrales finales. La maqueta 3D sigue la fase que reporta el controlador; en ese instante el vehículo está en E3, E1 aprobó y E2 se rechazó porque el contraste simulado (890 mV) no alcanza el mínimo de 1200 mV. La {F:umbrales} muestra la vista de configuración, desde la que se ajustaron los tiempos y umbrales durante la calibración sin volver a compilar el firmware.",
];

const EVIDENCIAS = "Las figuras {Fn:evid1} a {Fn:evid4} documentan el montaje físico. La estructura se construyó con palos de balso, las bandas son tiras de foami sobre rodillos de madera y cada banda la mueve un motorreductor TT acoplado a su rodillo. Las fotografías se recortaron para no mostrar el rostro de ninguna persona.";

// ---------- datos de las pruebas (docs/bitacora.md) ----------
const CICLOS = [
  // [ciclo, duración ms, E1 °C, E2 lectura, E2 base, E3 relación, E3 base, condición E3, firmware en ese momento]
  ["C1", 17310, null, 2681, 2679, 1.22, 687, "s/r", "R-R-A"],
  ["C2", 17310, null, 2672, 2702, 1.49, 656, "s/r", "R-R-A"],
  ["C3", 17309, 51.69, 1770, 2158, 1.04, 669, "s/r", "R-A-A"],
  ["C4", 17309, 61.19, 3131, 2678, 1.09, 813, "aire", "R-A-R"],
  ["C5", 17309, 53.75, 1401, 2219, 1.51, 710, "exposición", "A-A-A"],
  ["C6", 17309, 61.19, 1662, 2148, 1.22, 631, "aire", "A-A-A"],
  ["C7", 17311, 51.31, 2848, 2322, 1.10, 681, "aire", "A-A-R"],
  ["C8", 17309, 43.88, 3214, 2257, null, null, "—", "A-A-·"],
];

const FALLAS = [
  ["Carga del firmware: «not in sync» a 115 200 baudios", "El cargador de la placa clon no sincronizaba a esa velocidad", "Carga a 57 600 baudios con `--upload-property upload.speed=57600`; DIP 3 y 4 en ON"],
  ["DS18B20 no detectado", "Tierra del sensor desconectada", "Se rehízo la tierra común (Arduino, protoboard, L298N y fuente)"],
  ["Adaptador entregando 12 V", "Selector del adaptador en otra posición", "Selector en 9 V; se midieron 9,31 V en el L298N"],
  ["Servos sin alimentación", "Faltaba el jumper 5V-EN del L298N", "Jumper puesto; 5,06 V medidos en el borne de 5 V"],
  ["Ninguna banda giraba", "IN1 e IN2 conectados a 5 V (motor frenado) e IN3–IN4 sin conexión", "IN1 e IN3 a 5 V, IN2 e IN4 a GND"],
  ["Canal B del L298N sin tensión con carga", "Módulo defectuoso (6,69 V en vacío, 0 V con motor)", "L298N de repuesto"],
  ["Motor 2 con 0 Ω entre terminales", "Cable dañado", "Se sustituyó el cable"],
  ["Bandas se detenían a los 2 s con PWM 160", "Caída de la fuente de 9 V a 7,2 V al arrancar ambos motores", "PWM final de 115 y arranque calibrado"],
  ["Los brazos bloqueaban la banda en reposo", "Ángulos de reposo y medida invertidos", "Reposo en 90° y medida en 0°"],
  ["Los PIR no detectaban el vehículo, ni con conos recortados", "Un PIR responde a cambios de radiación térmica, no a un juguete a temperatura ambiente", "Parada por tiempo (`modo_posicion = 0`) calibrada con pulsos de 250 ms"],
  ["El vehículo se caía o se atascaba en el empalme de las bandas", "Velocidad alta (PWM 145–160) y tramos sin calibrar", "PWM 115 y tramos de 250, 1200, 2550 y 1000 ms"],
  ["Falso positivo de gases con aire ambiente (relación 1,22)", "Umbral provisional de 1,15 demasiado bajo", "Umbral de 1,35"],
  ["Verde en E1 y E2 sin estímulo", "Umbrales iniciales (150 mV y 10 °C) por debajo de las lecturas ambientales", "Contraste mínimo de 1200 mV y temperatura mínima de 55 °C"],
];

const PROTOCOLO = [
  ["P1", "Parada en estación", "Alineación confirmada visualmente (con fotografía) en E1, E2 y E3 con los tramos calibrados; no se midió el error en milímetros", "Parcial"],
  ["P2", "Calibración de la LDR con luxómetro", "No se ejecutó: no se contó con luxómetro", "Pendiente"],
  ["P3", "Repetibilidad del faro", "8 lecturas sin estímulo: |ΔV| entre 2 y 957 mV (máximo de 1032 mV en 8 pasadas del panel)", "Parcial"],
  ["P4", "Temperatura frente a un termómetro de referencia", "No se ejecutó; se observaron lecturas de 44 a 61 °C sin estímulo y lecturas inválidas (−999)", "Pendiente"],
  ["P5", "Gases: aire frente a exposición", "3 ciclos en aire (1,09–1,22) y 1 con exposición de prueba (1,51)", "Parcial"],
  ["P6", "RPM con sensor Hall", "Eliminada al retirar la estación de rueda", "No aplica"],
  ["P7", "Clasificación con condiciones conocidas", "Sin muestra suficiente; se reevaluaron los ciclos registrados ({T:ciclos})", "Parcial"],
  ["P8", "Tiempo de ciclo", "17 ciclos completos con tres configuraciones; todos llegaron a FIN", "Ejecutada"],
  ["P9", "Fallas inducidas y parada segura", "STOP confirmado en la placa; atasco y STOP verificados con el simulador en pruebas automáticas", "Parcial"],
];

const DISCUSION = [
  "**Tiempo de ciclo.** El resultado más sólido del prototipo es la repetibilidad del ciclo. Los ocho ciclos calibrados duraron entre 17 309 y 17 311 ms (media de 17 309,5 ms y desviación estándar de 0,76 ms), y el modelo de la {E:ciclo} los predice con un error sistemático de unos 10 ms, el mismo que aparece con las otras dos configuraciones ({T:tiempos}). Ese error constante corresponde al tiempo de procesamiento y comunicación de cada transición, por lo que el modelo sirve para planear la línea: con la configuración final, la maqueta podría inspeccionar unas 208 unidades por hora sin contar la carga y descarga. Este resultado coincide con lo que la literatura atribuye a la automatización de la inspección: tiempos uniformes y decisiones con el mismo criterio para todas las unidades (Groover, 2015; Ji et al., 2027).",
  "**Posicionamiento.** La decisión más importante de la calibración fue abandonar la parada por sensor. Los PIR responden a cambios de radiación infrarroja, como los que produce una persona en movimiento, y no detectan un vehículo de juguete a temperatura ambiente. La parada por tiempo funciona porque el ciclo es muy repetible, pero depende de que la tensión de la fuente, la fricción de las bandas y la posición inicial no cambien. Un sensor infrarrojo reflectivo o un final de carrera en cada estación devolvería la parada por presencia, que ya está programada (`modo_posicion = 1`) junto con el tiempo máximo de 15 s que lleva la línea a ERROR.",
  "**Gases (E3).** El umbral de 1,35 separa las lecturas en aire ambiente confirmado (1,09; 1,10 y 1,22) de la exposición de prueba (1,51), con márgenes de 0,13 y 0,16. La muestra es pequeña y el MQ-2 responde a varios gases a la vez (Afridon et al., 2025; Vojtisek-Lom et al., 2020); además, en C2 se obtuvo 1,49 sin que se anotara la condición del aire. Por eso el resultado de E3 se interpreta como *presencia de gases de escape* y no como una medición de emisiones. El criterio cambió durante el proyecto: al principio se aprobaba la estación si la relación no superaba 1,50 (emisiones no excesivas) y al final se aprueba si supera 1,35, es decir, si el motor está emitiendo.",
  "**Faro (E2).** El contraste sin estímulo varió entre 2 y 1032 mV, lo que muestra que la luz ambiente y la sombra del propio vehículo cambian la lectura de la fotocelda. El mínimo de 1200 mV elimina esos falsos positivos (ninguno de los ocho ciclos aprueba con el umbral final), pero todavía no se ha registrado un ciclo con el faro encendido que confirme la detección. Una cámara oscura alrededor de la fotocelda reduciría la variación ambiental, como recomiendan los estudios de inspección de faros (Ha & Hong, 2020; Vrabel et al., 2023).",
  "**Temperatura (E1).** El DS18B20 entregó lecturas inválidas (−999) en dos ciclos y, sin estímulo, valores de 43,88 a 61,19 °C, muy por encima de la temperatura ambiente de 25–26 °C registrada al inicio de la jornada. Con el mínimo de 55 °C, C4 y C6 aprobarían sin que el motor estuviera caliente. La hipótesis más probable es que la sonda quedó cerca de una fuente de calor de la maqueta, como el calentador del MQ-2 o el disipador del L298N; esta hipótesis no se verificó y es la principal limitación del prototipo. Antes de usar E1 como criterio de aprobación hay que comparar la sonda con un termómetro de referencia (prueba P4) y alejarla de esas fuentes.",
  "**Arquitectura y supervisión.** La separación entre el controlador, el puente y el panel permitió desarrollar el software con el simulador mientras se construía el hardware y luego cambiar del ESP32 al Arduino UNO sin modificar el panel, porque el protocolo serial no cambió. Esta organización coincide con los marcos de modernización de transportadores, que separan la máquina, los datos y la visualización (Kalyan Chakravarthy et al., 2027; Singh et al., 2026). El costo de una placa sin memoria persistente para la configuración se resolvió haciendo que el puente reenvíe los umbrales después de cada reinicio.",
];

const CONCLUSIONES = [
  "Se desarrolló MotoCheck Lab, una línea automatizada a escala que transporta un vehículo por dos bandas, lo detiene en tres estaciones de prueba, despliega los instrumentos con servomotores, decide por umbral y comunica cada resultado con LEDs, un zumbador y un panel web conectado a la nube. El sistema integra cinco tipos de entrada (temperatura, luz, gases, presencia y pulsador) y cinco de salida (dos motores, dos servos, seis LEDs y un zumbador), procesamiento en un Arduino UNO, frontend y base de datos, con lo que cumple los requisitos del proyecto.",
  "Se identificaron la normativa y las variables de la revisión técnico-mecánica de motocicletas y se tradujeron en criterios de aceptación medibles por estación. El diseño con nomenclatura ISA-5.1, el mapa de pines y la máquina de estados quedaron documentados y se implementaron sin cambios de estructura, aunque el controlador, el número de estaciones y el método de posicionamiento se ajustaron a lo que mostraron las pruebas.",
  "La evaluación mostró un ciclo de inspección muy repetible: 17 309,5 ± 0,76 ms en ocho ciclos calibrados, con un modelo de tiempos que lo predice con un error de unos 10 ms. La estación de gases distinguió el aire ambiente de una exposición de prueba con el umbral de 1,35. Las estaciones de faro y temperatura quedaron sin falsos positivos de luz con el umbral de 1200 mV, pero la de temperatura presentó lecturas altas sin estímulo que deben corregirse antes de usarla como criterio.",
  "La principal lección del proyecto es que la calibración con el hardware real cambia el diseño: la fuente, el puente H, los sensores de presencia y los umbrales de luz y temperatura se modificaron a partir de mediciones registradas en la bitácora. Como trabajo futuro se propone ubicar la sonda de temperatura lejos de las fuentes de calor y compararla con un termómetro de referencia; agregar una cámara oscura y una prueba con faro encendido en E2; reemplazar los PIR por sensores reflectivos para volver a la parada por presencia; ampliar la muestra de condiciones conocidas para calcular los errores tipo I y II, y usar el ESP8266 de la placa para enviar los datos por WiFi sin depender del computador.",
];

const AGRADECIMIENTOS = "Agradecemos a la docente Mag. Diana Rocío Varón Serna por la orientación durante las tres fases del proyecto y por la guía metodológica de los talleres. A la Facultad de Inteligencia Artificial e Ingenierías de la Universidad de Caldas, por los espacios de laboratorio en los que se construyó y calibró la maqueta, y a los compañeros del curso por sus observaciones durante las pruebas.";

const REFERENCIAS = [
  "Afridon, M., Syah, K., Marzuarman, Susanto, H., Arifin, M., Abdillah, M. A. S., & Ramadhan, M. Z. N. (2025). Implementation of fuzzy logic on motorcycle emission testing device using multi-gas sensors. *INOVTEK Polbeng – Seri Informatika, 10*(3), 1772–1781. https://doi.org/10.35314/w1802r28",
  "Alvarado-Hernández, A. I., Zamudio-Ramírez, I., Jaen-Cuellar, A. Y., Osornio-Rios, R. A., Donderis-Quiles, V., & Antonino-Daviu, J. A. (2022). Infrared thermography smart sensor for the condition monitoring of gearbox and bearings faults in induction motors. *Sensors, 22*(16), 6075. https://doi.org/10.3390/s22166075",
  "Araujo, B. V. S., Rodrigues, G. A., de Oliveira, J. H. P., Xavier, G. V. R., Lebre, U. D. E. de S., Araujo, C. A. C., Ferreira, T. V., & Serres, A. J. R. (2027). Multispectral correlation of infrared, ultraviolet, and leakage current attributes in a 500 kV substation under coastal environmental stress. *Electric Power Systems Research, 265*, 113973. https://doi.org/10.1016/j.epsr.2026.113973",
  "Arduino. (s. f.-a). *About Arduino*. https://www.arduino.cc/en/about",
  "Arduino. (s. f.-b). *UNO R3* [Documentación técnica]. https://docs.arduino.cc/hardware/uno-rev3/",
  "Calma, B. O. (2023). Automatic headlight intensity controller for motorcycle. *Advances in Research, 24*(6), 282–295. https://doi.org/10.9734/air/2023/v24i61010",
  "Congreso de la República de Colombia. (2002). *Ley 769 de 2002, por la cual se expide el Código Nacional de Tránsito Terrestre*. Diario Oficial.",
  "Creus Solé, A. (2010). *Instrumentación industrial* (8.ª ed.). Marcombo.",
  "Electrónica Plug and Play. (s. f.). *Fotorresistencia LDR* [Fotografía]. https://electronicaplugandplay.com",
  "Flores, H. H., González Meneses, Y. N., Pedroza Méndez, B. E., Bonilla Huerta, E., Medina Barrera, M. G., & Islas Cerón, A. (2027). Automatic real-time classification of peach quality using a convolutional neural network. *Communications in Computer and Information Science, 3096*, 521–533. https://doi.org/10.1007/978-3-032-37444-8_39",
  "González-Prida Díaz, V., Crespo Márquez, A., Marcos Alberca-Carriazo, J. A., & de la Fuente Carmona, A. (2027). Reliability modelling and requirement derivation for automated railway inspection systems under operational fallback. *Reliability Engineering & System Safety, 277*, 112989. https://doi.org/10.1016/j.ress.2026.112989",
  "Groover, M. P. (2015). *Automation, production systems, and computer-integrated manufacturing* (4th ed.). Pearson.",
  "Ha, T. W., & Hong, S. J. (2020). A study on the inspection standards and methods of two-wheeled motorcycle headlight. *Journal of Auto-Vehicle Safety Association, 12*(3), 7–12. https://doi.org/10.22680/kasa2020.12.3.007",
  "Hanwei Electronics. (s. f.). *Technical data MQ-2 gas sensor* [Hoja de datos].",
  "Huang, M., Wang, R., Lan, Z., Yu, S., & Xie, C. (2027). Vision-based defect detection of transmission line insulators in rainy and foggy weather. *Electric Power Systems Research, 262*, 113474. https://doi.org/10.1016/j.epsr.2026.113474",
  "Instituto Colombiano de Normas Técnicas y Certificación. (2012a). *NTC 5365: Calidad del aire. Evaluación de gases de escape de motocicletas, motociclos, mototriciclos, motocarros y cuatrimotos accionados tanto con gasolina (cuatro tiempos) como con mezcla gasolina aceite (dos tiempos). Método de ensayo en marcha mínima (ralentí) y especificaciones para los equipos empleados en esta evaluación*. ICONTEC.",
  "Instituto Colombiano de Normas Técnicas y Certificación. (2012b). *NTC 5375: Revisión técnico-mecánica y de emisiones contaminantes en vehículos automotores*. ICONTEC.",
  "International Organization for Standardization. (2012). *ISO/IEC 17020:2012. Conformity assessment — Requirements for the operation of various types of bodies performing inspection*. ISO.",
  "International Society of Automation. (2009). *ANSI/ISA-5.1-2009: Instrumentation symbols and identification*. ISA.",
  "Ji, Y.-J., Kim, Y.-H., Lee, J., Lee, Y.-H., & Park, J.-I. (2027). Development of an automated inspection system for busbar and silicone pad alignment in secondary batteries. *Communications in Computer and Information Science, 2973*. https://doi.org/10.1007/978-3-032-28472-3_32",
  "Julpin. (s. f.). *Motorreductor TT relación 1:48* [Fotografía]. https://julpin.com.co",
  "Kalyan Chakravarthy, P., Tamilkodi, R., Polamuri, S. R., Veera Bavitha, B., Hema Sai Subrahmanyam, S., & Vishnu Vardhan, B. (2027). Longitudinal tear detection of conveyor belt based on improved YOLOv9. *Lecture Notes in Networks and Systems, 2055*, 290–302. https://doi.org/10.1007/978-3-032-30960-0_23",
  "Khir Johari, N. S., Ahmad, N., & Zainal Abidin, N. (2018). A simulation-based DEA framework to improve customer’s waiting time at vehicle inspection centre. *Journal of Technology Management and Business, 5*(2). https://journal.uthm.edu.my/index.php/jtmb/article/view/2262",
  "Kusalaphirom, T., Satiennam, T., Satiennam, W., & Seedam, A. (2022). Development of a real-world eco-driving cycle for motorcycles. *Sustainability, 14*(10), 6176. https://doi.org/10.3390/su14106176",
  "Kusalaphirom, T., Satiennam, T., & Satiennam, W. (2023). Factors influencing the real-world electricity consumption of electric motorcycles. *Energies, 16*(17), 6369. https://doi.org/10.3390/en16176369",
  "Li, L., Hao, T., Li, X., Liu, H., Zhai, L., Li, Z., Wu, Y., Cui, L., & Tong, Q. (2027). MPFA-Net: Multi-perspective feature aggregation and saliency reweighting for image anomaly detection. *Lecture Notes in Computer Science, 16660*. https://doi.org/10.1007/978-981-92-3507-0_14",
  "Luo, Y., Liu, C., Zhou, Z., Tao, G., Wen, Z., Yang, X., & Wang, W. (2027). A numerical framework for hot spot formation on railway wheels during tread braking. *Tribology International, 227*, 112786. https://doi.org/10.1016/j.triboint.2026.112786",
  "Mao, R., Jiang, B., He, P., Chen, C., Chen, W., & Lai, X. (2027). Optimizing cobots inspection routing in chemical plants. *Expert Systems with Applications, 333*, 133794. https://doi.org/10.1016/j.eswa.2026.133794",
  "Maxim Integrated. (s. f.). *DS18B20 programmable resolution 1-Wire digital thermometer* [Hoja de datos]. https://www.analog.com/media/en/technical-documentation/data-sheets/ds18b20.pdf",
  "Melas, A., Franzetti, J., Buekenhoudt, P., Gavros, A., Checa, A., Suarez-Bertoa, R., & Giechaskiel, B. (2027). Identifying gross particle emitters: Insights from periodic technical inspections of diesel vehicles. *Transportation Research Part D: Transport and Environment, 162*, 105694. https://doi.org/10.1016/j.trd.2026.105694",
  "Microchip Technology. (s. f.). *ATmega328P: 8-bit AVR microcontroller with 32K bytes in-system programmable flash* [Hoja de datos]. https://www.microchip.com/en-us/product/atmega328p",
  "Ministerio de Ambiente y Desarrollo Sostenible. (2022). *Resolución 762 de 2022, por la cual se reglamentan los límites máximos permisibles de emisión de contaminantes que deberán cumplir las fuentes móviles terrestres*.",
  "Ministerio de Transporte de Colombia. (2013). *Resolución 3768 de 2013, por la cual se establecen las condiciones que deben cumplir los Centros de Diagnóstico Automotor para su habilitación y funcionamiento*.",
  "MongoDB, Inc. (s. f.). *MongoDB Atlas documentation*. https://www.mongodb.com/docs/atlas/",
  "Navarro-Alcendra, D.-C., Regino-Mancera, K., Zota-Rada, J., & Troncoso-Palacio, A. (2024). Análisis para reducir los tiempos de espera en un centro de diagnóstico automotor. *Boletín de Innovación, Logística y Operaciones, 6*(1), 26–34. https://doi.org/10.17981/bilo.6.1.2024.04",
  "Ogata, K. (2010). *Ingeniería de control moderna* (5.ª ed.). Pearson Educación.",
  "Organismo Nacional de Acreditación de Colombia. (s. f.). *Centros de diagnóstico automotor*. https://onac.org.co/servicios/centros-de-diagnostico-automotor/",
  "Pallás Areny, R. (2003). *Sensores y acondicionadores de señal* (4.ª ed.). Marcombo.",
  "Rivas, A. (2026, 8 de agosto). *Normas APA con plantilla y generador 2026: séptima edición*. Normas APA. https://normasapa.in/",
  "Santos, A. A., Rocha, F. A. S., Reis, A. J. da R., & Guimarães, F. G. (2020). Automatic system for visual detection of dirt buildup on conveyor belts using convolutional neural networks. *Sensors, 20*(20), 5762. https://doi.org/10.3390/s20205762",
  "Schulz, W. H., & Franck, O. (2021). An empirical study to estimate the economic effects of the introduction of a periodical technical inspection (PTI) for motor vehicles in Punjab (Pakistan). *The Open Transportation Journal, 15*. https://doi.org/10.2174/1874447802115010182",
  "Singh, S. A., Jiang, X., Hartley, T., VanMastrigt, B., Miller, B., Alsada, W., Luther, J., Bostic, M., & Farahani, S. (2026). Modernization framework for real-time monitoring of legacy belt conveyor systems. *The International Journal of Advanced Manufacturing Technology, 146*, 2231–2245. https://doi.org/10.1007/s00170-026-18919-4",
  "STMicroelectronics. (s. f.). *L298: Dual full-bridge driver* [Hoja de datos]. https://www.st.com/resource/en/datasheet/l298.pdf",
  "Szymlet, N., Rymaniak, Ł., & Lijewski, P. (2024). Two-wheeled urban vehicles—A review of emissions test regulations and literature. *Energies, 17*(3), 586. https://doi.org/10.3390/en17030586",
  "three.js authors. (s. f.). *three.js documentation*. https://threejs.org/docs/",
  "Vikash, M. S., Yogesh, P. P., Amar Raj, R. D., & Manimaran, S. (2027). A parameter-efficient entropy-guided feature suppression framework for accurate insulator fault detection in edge-compatible drone inspection. *Electric Power Systems Research, 265*, 114117. https://doi.org/10.1016/j.epsr.2026.114117",
  "Vojtisek-Lom, M., Zardini, A. A., Pechout, M., Dittrich, L., Forni, F., Montigny, F., Carriero, M., Giechaskiel, B., & Martini, G. (2020). A miniature portable emissions measurement system (PEMS) for real-driving monitoring of motorcycles. *Atmospheric Measurement Techniques, 13*, 5827–5843. https://doi.org/10.5194/amt-13-5827-2020",
  "Vrabel, J., Stopka, O., Palo, J., Stopkova, M., Droździel, P., & Michalsky, M. (2023). Research regarding different types of headlights on selected passenger vehicles when using sensor-related equipment. *Sensors, 23*(4), 1978. https://doi.org/10.3390/s23041978",
  "Zhao, J., Lu, J., Zhang, T., Wang, Y., Luo, Z., Cai, X., Yang, X., Zhang, L., Wang, Y., Wang, H., Chen, W., Yin, H., Liu, H., & Ding, Y. (2027). Balancing emission reduction and regulatory burden under inspection limits for diesel fleets. *Transportation Research Part D: Transport and Environment, 162*, 105665. https://doi.org/10.1016/j.trd.2026.105665",
];

module.exports = {
  NB, TITULO, TITULO_CORTO, INTRO, OBJ_GENERAL, OBJ_ESPECIFICOS, PROBLEMA, JUSTIFICACION, ANTECEDENTES, HISTORIA,
  NORMATIVA, GLOSARIO, METODOLOGIA, PROCESO, SOFTWARE, SIMULACION, EVIDENCIAS, CICLOS, FALLAS, PROTOCOLO, DISCUSION,
  CONCLUSIONES, AGRADECIMIENTOS, REFERENCIAS,
};
