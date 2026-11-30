// GENERADO por firmware/compilar.sh: no editar aquí; editar el sketch y pines.h.
// MotoCheck Lab — firmware v0.4 (Arduino UNO / placa UNO+WiFi, DIP 3 y 4 en ON)
// Línea de preinspección a escala: 3 estaciones sobre 2 bandas.
//   E1 Temperatura: DS18B20 fijo al lado izquierdo
//   E2 Faro: fotocelda que acerca el servo de luz por delante del carro
//   E3 Gases: MQ-2 que acerca el servo de gases por detrás del carro
// Las dos bandas se mueven juntas (cada una con su PWM). La parada en cada
// estación es por tiempo (modo 0) o por sensor (modo 1 = IR FC-51, modo 2 = PIR).
// Comunicación: USB serial a 115200, una línea JSON por mensaje (docs/specs/protocolo_serial.md).
// Librerías: Servo (incluida en el IDE), OneWire, DallasTemperature.

#include <Servo.h>
#include <OneWire.h>
#include <DallasTemperature.h>

// ---------- Mapa de pines (copia de pines.h) ----------
// pines.h — mapa de pines de MotoCheck Lab (Arduino UNO / placa UNO+WiFi, DIP 3 y 4 en ON).
// Maqueta: 3 estaciones (E1 temperatura, E2 faro, E3 gases) sobre 2 bandas.
// Fuente única: firmware/motocheck_uno/pines.h. El sketch de diagnóstico tiene
// una copia idéntica; compilar.sh falla si las dos difieren.
// Conexiones y resistencias: hardware/conexiones_uno.md

// D0/D1 quedan para el USB serial.

// Sensores de posición/presencia por estación (PIR HC-SR501, o FC-51 si se cambian)
const uint8_t PIN_POS[3] = {2, 3, 4};   // E1, E2, E3

// Bandas (L298N: IN1/IN3 a 5V, IN2/IN4 a GND, sin jumpers en ENA/ENB)
const uint8_t PIN_BANDA[2] = {5, 6};    // ENA banda 1, ENB banda 2 (PWM Timer0)

// Sensores de las pruebas
const uint8_t PIN_DS18B20 = 7;          // E1 temperatura (1-Wire)
const uint8_t PIN_LDR = A0;             // E2 fotocelda
const uint8_t PIN_MQ2 = A1;             // E3 gases (AO)

// Servos: E1 no tiene servo (sensor fijo)
const uint8_t PIN_SERVO_LUZ = 9;        // E2
const uint8_t PIN_SERVO_GAS = 10;       // E3

// LEDs con resistencia de 330 ohmios: verde y rojo por estación
const uint8_t PIN_LED_VERDE[3] = {8, 12, A2};
const uint8_t PIN_LED_ROJO[3] = {11, 13, A3};

const uint8_t PIN_BUZZER = A4;          // tone(): sirve buzzer activo o pasivo
const uint8_t PIN_BOTON = A5;           // botón de inicio opcional, a GND (INPUT_PULLUP)

const char VERSION[] = "0.4-uno";

// ---------- Parámetros (se cambian por serial con CFG;clave=valor) ----------
struct Config {
  int pwmBanda[2] = {115, 115};     // 0-255, uno por banda para igualar velocidades
  int luzReposo = 90, luzMedida = 0;  // ángulos del servo de luz
  int gasReposo = 90, gasMedida = 0;  // ángulos del servo de gases
  float luzMinMv = 150;             // diferencia mínima |faro - ambiente| (mV)
  float tempMinC = 10;              // ventana de temperatura aceptada
  float tempMaxC = 65;
  float gasMinRel = 1.35;           // aumento mínimo respecto a la línea base
  int modoPosicion = 0;             // 0 tiempo, 1 IR obstáculo (LOW), 2 PIR (HIGH)
  unsigned long tTramo[3] = {250, 1200, 2550};  // ms de banda hasta E1, E2, E3 (modo 0)
  unsigned long tSalida = 1000;     // ms de banda para sacar el carro
  unsigned long timeoutMs = 15000;  // modos 1 y 2: tiempo máximo para llegar
  unsigned long calentamientoMs = 30000;  // precalentamiento del MQ-2
};
Config cfg;

const unsigned long T_SERVO_MS = 700;
const unsigned long T_MEDIDA_MS[3] = {4000, 1500, 4000};  // temp, luz, gas
const unsigned long T_MUESTREO_MS = 50;

enum Estado : uint8_t {
  CALENTANDO, ESPERA, AVANZANDO, DESPLEGANDO, MIDIENDO, RETIRANDO,
  SALIENDO, FIN, ERROR_LINEA
};
const char N0[] PROGMEM = "CALENTANDO";
const char N1[] PROGMEM = "ESPERA";
const char N2[] PROGMEM = "AVANZANDO";
const char N3[] PROGMEM = "DESPLEGANDO";
const char N4[] PROGMEM = "MIDIENDO";
const char N5[] PROGMEM = "RETIRANDO";
const char N6[] PROGMEM = "SALIENDO";
const char N7[] PROGMEM = "FIN";
const char N8[] PROGMEM = "ERROR";
const char *const NOMBRE_ESTADO[] PROGMEM = {N0, N1, N2, N3, N4, N5, N6, N7, N8};

Servo servoLuz;
Servo servoGas;
OneWire oneWire(PIN_DS18B20);
DallasTemperature ds18b20(&oneWire);

Estado estado = CALENTANDO;
unsigned long tEstado = 0;
uint8_t estacion = 0;
char placa[11] = "";
bool resultado[3];
bool aprobada = true;
unsigned long tInicioInspeccion = 0;
uint8_t demos = 0;

float baseLuzMv = 0;
float baseGasMv = 0;

float suma = 0;
int muestras = 0;
unsigned long tUltimaMuestra = 0;

// ---------- JSON por serial (sin printf: en AVR no imprime float) ----------
void jAbrir(const __FlashStringHelper *evt) {
  Serial.print(F("{\"evt\":\""));
  Serial.print(evt);
  Serial.print('"');
}
void jClave(const __FlashStringHelper *k) {
  Serial.print(F(",\""));
  Serial.print(k);
  Serial.print(F("\":"));
}
void jTexto(const __FlashStringHelper *k, const char *v) {
  jClave(k);
  Serial.print('"');
  Serial.print(v);
  Serial.print('"');
}
void jEntero(const __FlashStringHelper *k, long v) {
  jClave(k);
  Serial.print(v);
}
void jDecimal(const __FlashStringHelper *k, float v, uint8_t dec) {
  jClave(k);
  Serial.print(v, dec);
}
void jBool(const __FlashStringHelper *k, bool v) {
  jClave(k);
  Serial.print(v ? F("true") : F("false"));
}
void jCerrar() { Serial.println('}'); }

void imprimirNombreEstado(Estado e) {
  char buf[12];
  strcpy_P(buf, (const char *)pgm_read_word(&NOMBRE_ESTADO[e]));
  Serial.print(buf);
}

// ---------- Actuadores ----------
void bandas(bool on) {
  for (uint8_t i = 0; i < 2; i++) analogWrite(PIN_BANDA[i], on ? cfg.pwmBanda[i] : 0);
}

bool tieneServo(uint8_t e) { return e == 1 || e == 2; }

void moverServo(uint8_t e, bool medida) {
  if (e == 1) servoLuz.write(medida ? cfg.luzMedida : cfg.luzReposo);
  if (e == 2) servoGas.write(medida ? cfg.gasMedida : cfg.gasReposo);
}

void semaforo(uint8_t e, bool verde, bool rojo) {
  digitalWrite(PIN_LED_VERDE[e], verde);
  digitalWrite(PIN_LED_ROJO[e], rojo);
}

void apagarSemaforos() {
  for (uint8_t e = 0; e < 3; e++) semaforo(e, LOW, LOW);
}

void apagarTodo() {
  bandas(false);
  moverServo(1, false);
  moverServo(2, false);
}

void pitar(uint8_t veces) {
  for (uint8_t i = 0; i < veces; i++) {
    tone(PIN_BUZZER, 2200);
    delay(150);
    noTone(PIN_BUZZER);
    delay(120);
  }
}

// ---------- Utilidades ----------
float leerMv(uint8_t pin) { return analogRead(pin) * (5000.0 / 1023.0); }

bool sensorPosicion(uint8_t e) {
  bool alto = digitalRead(PIN_POS[e]) == HIGH;
  return cfg.modoPosicion == 1 ? !alto : alto;  // FC-51 detecta en LOW, PIR en HIGH
}

void cambiarEstado(Estado nuevo) {
  estado = nuevo;
  tEstado = millis();
  Serial.print(F("{\"evt\":\"estado\",\"fase\":\""));
  imprimirNombreEstado(nuevo);
  Serial.print('"');
  jEntero(F("estacion"), estacion + 1);
  jCerrar();
}

unsigned long enEstado() { return millis() - tEstado; }

void tomarLineasBase() {
  // Referencia de luz ambiente con el brazo en reposo para despejar la entrada.
  float s = 0;
  for (uint8_t i = 0; i < 20; i++) { s += leerMv(PIN_LDR); delay(10); }
  baseLuzMv = s / 20;
  s = 0;
  for (uint8_t i = 0; i < 20; i++) { s += leerMv(PIN_MQ2); delay(10); }
  baseGasMv = s / 20;
  jAbrir(F("base"));
  jDecimal(F("luz_mv"), baseLuzMv, 0);
  jDecimal(F("gas_mv"), baseGasMv, 0);
  jCerrar();
}

void iniciarInspeccion(const char *p) {
  strncpy(placa, p, sizeof(placa) - 1);
  placa[sizeof(placa) - 1] = '\0';
  aprobada = true;
  estacion = 0;
  apagarSemaforos();
  tomarLineasBase();
  tInicioInspeccion = millis();
  jAbrir(F("inicio"));
  jTexto(F("placa"), placa);
  jCerrar();
  bandas(true);
  cambiarEstado(AVANZANDO);
}

bool llegoAEstacion() {
  if (cfg.modoPosicion == 0) return enEstado() >= cfg.tTramo[estacion];
  return sensorPosicion(estacion);
}

void iniciarMedida() {
  suma = 0;
  muestras = 0;
  tUltimaMuestra = 0;
  if (estacion == 0) ds18b20.requestTemperatures();
}

// Devuelve true cuando la medida de la estación terminó.
bool medir() {
  if (estacion == 0) {  // Temperatura: lecturas no bloqueantes; queda la última
    if (ds18b20.isConversionComplete()) {
      float c = ds18b20.getTempCByIndex(0);
      if (c > -100) { suma = c; muestras = 1; }
      ds18b20.requestTemperatures();
    }
  } else if (millis() - tUltimaMuestra >= T_MUESTREO_MS) {  // Luz o gases: promedio
    suma += leerMv(estacion == 1 ? PIN_LDR : PIN_MQ2);
    muestras++;
    tUltimaMuestra = millis();
  }
  return enEstado() >= T_MEDIDA_MS[estacion];
}

void evaluar() {
  bool ok = false;
  jAbrir(F("prueba"));
  if (estacion == 0) {
    float valor = muestras ? suma : -999.0;
    ok = muestras && valor >= cfg.tempMinC && valor <= cfg.tempMaxC;
    Serial.print(F(",\"tipo\":\"temp\""));
    jDecimal(F("valor"), valor, 2);
    Serial.print(F(",\"unidad\":\"C\""));
    jDecimal(F("min"), cfg.tempMinC, 1);
    jDecimal(F("max"), cfg.tempMaxC, 1);
    jBool(F("ok"), ok);
  } else if (estacion == 1) {
    float valor = muestras ? suma / muestras : 0;
    ok = fabs(valor - baseLuzMv) >= cfg.luzMinMv;  // sirve si el módulo sube o baja con la luz
    Serial.print(F(",\"tipo\":\"luz\""));
    jDecimal(F("valor"), valor, 0);
    jDecimal(F("base"), baseLuzMv, 0);
    Serial.print(F(",\"unidad\":\"mV\""));
    jDecimal(F("min"), cfg.luzMinMv, 0);
    jBool(F("ok"), ok);
    jEntero(F("n"), muestras);
  } else {
    float valor = muestras && baseGasMv > 0 ? (suma / muestras) / baseGasMv : 0;
    ok = valor >= cfg.gasMinRel;
    Serial.print(F(",\"tipo\":\"gas\""));
    jDecimal(F("valor"), valor, 2);
    jDecimal(F("base_mv"), baseGasMv, 0);
    Serial.print(F(",\"unidad\":\"rel\""));
    jDecimal(F("min"), cfg.gasMinRel, 2);
    jBool(F("ok"), ok);
    jEntero(F("n"), muestras);
  }
  jCerrar();
  resultado[estacion] = ok;
  aprobada = aprobada && ok;
  semaforo(estacion, ok, !ok);
}

void fallar(const __FlashStringHelper *motivo) {
  apagarTodo();
  jAbrir(F("error"));
  jEntero(F("estacion"), estacion + 1);
  jClave(F("motivo"));
  Serial.print('"');
  Serial.print(motivo);
  Serial.print('"');
  jCerrar();
  for (uint8_t e = 0; e < 3; e++) semaforo(e, LOW, HIGH);
  pitar(5);
  cambiarEstado(ERROR_LINEA);
}

void enviarConfig() {
  jAbrir(F("config"));
  jEntero(F("pwm_banda1"), cfg.pwmBanda[0]);
  jEntero(F("pwm_banda2"), cfg.pwmBanda[1]);
  jEntero(F("luz_reposo"), cfg.luzReposo);
  jEntero(F("luz_medida"), cfg.luzMedida);
  jEntero(F("gas_reposo"), cfg.gasReposo);
  jEntero(F("gas_medida"), cfg.gasMedida);
  jDecimal(F("luz_min"), cfg.luzMinMv, 0);
  jDecimal(F("temp_min"), cfg.tempMinC, 1);
  jDecimal(F("temp_max"), cfg.tempMaxC, 1);
  jDecimal(F("gas_min"), cfg.gasMinRel, 2);
  jEntero(F("modo_posicion"), cfg.modoPosicion);
  jEntero(F("t_e1"), cfg.tTramo[0]);
  jEntero(F("t_e2"), cfg.tTramo[1]);
  jEntero(F("t_e3"), cfg.tTramo[2]);
  jEntero(F("t_salida"), cfg.tSalida);
  jEntero(F("timeout"), cfg.timeoutMs);
  jCerrar();
}

void enviarLecturas() {
  jAbrir(F("lecturas"));
  jDecimal(F("luz_mv"), leerMv(PIN_LDR), 0);
  jDecimal(F("gas_mv"), leerMv(PIN_MQ2), 0);
  float c = ds18b20.getTempCByIndex(0);
  jDecimal(F("temp_c"), c > -100 ? c : -999.0, 2);
  ds18b20.requestTemperatures();
  Serial.print(F(",\"pos\":["));
  for (uint8_t i = 0; i < 3; i++) {
    if (i) Serial.print(',');
    Serial.print(digitalRead(PIN_POS[i]) == HIGH ? 1 : 0);
  }
  Serial.print(']');
  jBool(F("boton"), digitalRead(PIN_BOTON) == LOW);
  jCerrar();
}

void aplicarConfig(char *par) {
  char *igual = strchr(par, '=');
  if (!igual) return;
  *igual = '\0';
  const char *k = par;
  float v = atof(igual + 1);
  if (!strcmp_P(k, PSTR("pwm_banda1"))) cfg.pwmBanda[0] = v;
  else if (!strcmp_P(k, PSTR("pwm_banda2"))) cfg.pwmBanda[1] = v;
  else if (!strcmp_P(k, PSTR("luz_reposo"))) { cfg.luzReposo = v; moverServo(1, false); }
  else if (!strcmp_P(k, PSTR("luz_medida"))) cfg.luzMedida = v;
  else if (!strcmp_P(k, PSTR("gas_reposo"))) { cfg.gasReposo = v; moverServo(2, false); }
  else if (!strcmp_P(k, PSTR("gas_medida"))) cfg.gasMedida = v;
  else if (!strcmp_P(k, PSTR("luz_min"))) cfg.luzMinMv = v;
  else if (!strcmp_P(k, PSTR("temp_min"))) cfg.tempMinC = v;
  else if (!strcmp_P(k, PSTR("temp_max"))) cfg.tempMaxC = v;
  else if (!strcmp_P(k, PSTR("gas_min")) && v >= 1.01f && v <= 10.0f) cfg.gasMinRel = v;
  else if (!strcmp_P(k, PSTR("modo_posicion"))) cfg.modoPosicion = constrain((int)v, 0, 2);
  else if (!strcmp_P(k, PSTR("t_e1"))) cfg.tTramo[0] = v;
  else if (!strcmp_P(k, PSTR("t_e2"))) cfg.tTramo[1] = v;
  else if (!strcmp_P(k, PSTR("t_e3"))) cfg.tTramo[2] = v;
  else if (!strcmp_P(k, PSTR("t_salida"))) cfg.tSalida = v;
  else if (!strcmp_P(k, PSTR("timeout"))) cfg.timeoutMs = v;
  else {
    jAbrir(F("cfg"));
    jBool(F("ok"), false);
    jTexto(F("clave"), k);
    jCerrar();
    return;
  }
  jAbrir(F("cfg"));
  jBool(F("ok"), true);
  jTexto(F("clave"), k);
  jDecimal(F("valor"), v, 2);
  jCerrar();
}

bool lineaLibre() { return estado == ESPERA || estado == FIN || estado == ERROR_LINEA; }

// Comandos: START;PLACA · STOP · CFG;clave=valor · CONFIG · PING · LEER
void procesarComando(char *linea) {
  if (!strncmp_P(linea, PSTR("START;"), 6)) {
    if (lineaLibre()) {
      iniciarInspeccion(linea + 6);
    } else {
      Serial.print(F("{\"evt\":\"rechazado\",\"motivo\":\"linea ocupada ("));
      imprimirNombreEstado(estado);
      Serial.println(F(")\"}"));
    }
  } else if (!strcmp_P(linea, PSTR("STOP"))) {
    apagarTodo();
    Serial.println(F("{\"evt\":\"detenido\"}"));
    cambiarEstado(ESPERA);
  } else if (!strncmp_P(linea, PSTR("CFG;"), 4)) {
    aplicarConfig(linea + 4);
  } else if (!strcmp_P(linea, PSTR("PING"))) {
    Serial.print(F("{\"evt\":\"pong\",\"estado\":\""));
    imprimirNombreEstado(estado);
    Serial.println(F("\"}"));
  } else if (!strcmp_P(linea, PSTR("LEER"))) {
    enviarLecturas();
  } else if (!strcmp_P(linea, PSTR("CONFIG"))) {
    enviarConfig();
  } else if (linea[0]) {
    Serial.println(F("{\"evt\":\"rechazado\",\"motivo\":\"comando desconocido\"}"));
  }
}

void atenderSerial() {
  static char buf[40];
  static uint8_t n = 0;
  while (Serial.available()) {
    char c = Serial.read();
    if (c == '\n' || c == '\r') {
      if (n) {
        buf[n] = '\0';
        procesarComando(buf);
        n = 0;
      }
    } else if (n < sizeof(buf) - 1) {
      buf[n++] = c;
    }
  }
}

// Botón físico de inicio: inspección "DEMO01", "DEMO02"… sin necesidad del PC
void atenderBoton() {
  static unsigned long tPresionado = 0;
  if (digitalRead(PIN_BOTON) == HIGH) { tPresionado = 0; return; }
  if (tPresionado == 0) { tPresionado = millis(); return; }
  if (millis() - tPresionado < 50 || !lineaLibre()) return;
  char p[8];
  demos = demos % 99 + 1;
  snprintf(p, sizeof(p), "DEMO%02u", demos);
  iniciarInspeccion(p);
  tPresionado = 0;
  while (digitalRead(PIN_BOTON) == LOW) {}  // esperar a que se suelte
}

void setup() {
  Serial.begin(115200);
  for (uint8_t i = 0; i < 3; i++) {
    pinMode(PIN_POS[i], INPUT);
    pinMode(PIN_LED_VERDE[i], OUTPUT);
    pinMode(PIN_LED_ROJO[i], OUTPUT);
  }
  pinMode(PIN_BOTON, INPUT_PULLUP);
  pinMode(PIN_BUZZER, OUTPUT);
  servoLuz.attach(PIN_SERVO_LUZ, 500, 2400);
  servoGas.attach(PIN_SERVO_GAS, 500, 2400);
  ds18b20.begin();
  ds18b20.setWaitForConversion(false);
  ds18b20.requestTemperatures();
  apagarTodo();
  apagarSemaforos();
  jAbrir(F("hola"));
  Serial.print(F(",\"equipo\":\"MotoCheck Lab\""));
  jTexto(F("version"), VERSION);
  jCerrar();
  enviarConfig();
  cambiarEstado(CALENTANDO);
}

void loop() {
  atenderSerial();

  switch (estado) {
    case CALENTANDO:  // el MQ-2 necesita calentar su resistencia interna
      if (enEstado() >= cfg.calentamientoMs) cambiarEstado(ESPERA);
      break;

    case ESPERA:
    case FIN:
    case ERROR_LINEA:
      atenderBoton();
      break;

    case AVANZANDO:
      if (llegoAEstacion()) {
        bandas(false);
        if (tieneServo(estacion)) {
          moverServo(estacion, true);
          cambiarEstado(DESPLEGANDO);
        } else {
          iniciarMedida();
          cambiarEstado(MIDIENDO);
        }
      } else if (cfg.modoPosicion != 0 && enEstado() > cfg.timeoutMs) {
        fallar(F("el carro no llego a la estacion"));
      }
      break;

    case DESPLEGANDO:
      if (enEstado() >= T_SERVO_MS) {
        iniciarMedida();
        cambiarEstado(MIDIENDO);
      }
      break;

    case MIDIENDO:
      if (medir()) {
        evaluar();
        if (tieneServo(estacion)) {
          moverServo(estacion, false);
          cambiarEstado(RETIRANDO);
        } else {
          estacion++;
          bandas(true);
          cambiarEstado(AVANZANDO);
        }
      }
      break;

    case RETIRANDO:
      if (enEstado() >= T_SERVO_MS) {
        bandas(true);
        if (estacion < 2) {
          estacion++;
          cambiarEstado(AVANZANDO);
        } else {
          cambiarEstado(SALIENDO);
        }
      }
      break;

    case SALIENDO:
      if (enEstado() >= cfg.tSalida) {
        bandas(false);
        unsigned long duracion = millis() - tInicioInspeccion;
        jAbrir(F("fin"));
        jTexto(F("placa"), placa);
        jBool(F("aprobada"), aprobada);
        Serial.print(F(",\"pruebas\":["));
        for (uint8_t i = 0; i < 3; i++) {
          if (i) Serial.print(',');
          Serial.print(resultado[i] ? F("true") : F("false"));
        }
        Serial.print(']');
        jEntero(F("duracion_ms"), duracion);
        jCerrar();
        pitar(aprobada ? 1 : 3);
        cambiarEstado(FIN);
      }
      break;
  }
}
