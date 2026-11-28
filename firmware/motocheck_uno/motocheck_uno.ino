// MotoCheck Lab — firmware v0.3 para la placa UNO+WiFi R3 (ATmega328P, "Arduino Uno")
// Línea de preinspección a escala: 4 estaciones sobre una banda.
//   E1 Faro: LDR (servo 1 acerca la fotocelda)
//   E2 Temperatura: DS18B20 (servo 2 apoya la sonda en el motor simulado)
//   E3 Gases: MQ-2 (servo 3 acerca el sensor al escape)
//   E4 Rueda: Hall (servo 4 acerca el rodillo con motor a la rueda trasera)
// Comunicación: USB serial a 115200, una línea JSON por mensaje (docs/specs/protocolo_serial.md).
// Interruptores DIP de la placa: 3 y 4 en ON (USB <-> ATmega328P), los demás en OFF.
// Librerías: Servo (incluida en el IDE), OneWire, DallasTemperature.

#include <Servo.h>
#include <OneWire.h>
#include <DallasTemperature.h>

#include "pines.h"

const char VERSION[] = "0.3-uno";

// ---------- Parámetros (se cambian por serial con CFG;clave=valor) ----------
struct Config {
  int pwmBanda = 150;        // 0-255; el L298N pierde ~2 V
  int pwmRodillo = 170;
  int servoReposo = 0;       // grados, brazo retirado
  int servoMedida = 90;      // grados, brazo desplegado
  float luzMinMv = 900;      // contraste mínimo faro - ambiente (mV)
  float tempMinC = 30;       // ventana de temperatura de operación
  float tempMaxC = 60;
  float gasMaxRel = 1.5;     // lectura / línea base
  float rpmMin = 80;
  float rpmMax = 400;
  float cvMaxPct = 10;       // estabilidad: coef. de variación del periodo
  unsigned long timeoutEstacionMs = 15000;
  unsigned long calentamientoMq2Ms = 60000;
};
Config cfg;

// Tiempos fijos de la secuencia
const unsigned long T_SERVO_MS = 700;
const unsigned long T_LUZ_MS = 1500;
const unsigned long T_TEMP_MS = 6000;      // la sonda de acero responde lento
const unsigned long T_GAS_MS = 4000;
const unsigned long T_GIRO_MS = 3000;      // rodillo impulsando la rueda
const unsigned long T_INERCIA_MAX_MS = 4000;
const unsigned long T_SALIDA_MS = 3000;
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

Servo servos[4];
OneWire oneWire(PIN_DS18B20);
DallasTemperature ds18b20(&oneWire);

Estado estado = CALENTANDO;
unsigned long tEstado = 0;
uint8_t estacion = 0;
char placa[11] = "";
bool resultado[4];
bool aprobada = true;
unsigned long tInicioInspeccion = 0;

// Línea base tomada al iniciar cada inspección
float baseLuzMv = 0;
float baseGasMv = 0;

// Acumuladores de la medida en curso
float suma = 0;
int muestras = 0;
unsigned long tUltimaMuestra = 0;

// Hall: periodos entre pulsos capturados por interrupción (un imán por vuelta)
const uint8_t MAX_PERIODOS = 32;
volatile unsigned long periodos[MAX_PERIODOS];
volatile uint8_t nPeriodos = 0;
volatile unsigned long ultimoPulsoUs = 0;
volatile unsigned long ultimoPulsoMs = 0;
volatile unsigned long pulsos = 0;
bool rodilloEncendido = false;
unsigned long tApagadoRodillo = 0;
float rpmMedidas = 0;
float cvMedido = 0;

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

// ---------- Interrupción del Hall ----------
void isrHall() {
  unsigned long ahora = micros();
  unsigned long dt = ahora - ultimoPulsoUs;
  if (dt < 2000) return;  // antirrebote: >30 000 RPM no es físico
  if (ultimoPulsoUs != 0 && nPeriodos < MAX_PERIODOS) {
    periodos[nPeriodos] = dt;
    nPeriodos = nPeriodos + 1;
  }
  ultimoPulsoUs = ahora;
  ultimoPulsoMs = millis();
  pulsos = pulsos + 1;
}

// ---------- Actuadores ----------
#if USAR_74HC595
uint8_t bitsLeds = 0;
void escribirLeds() {
  digitalWrite(PIN_595_CERROJO, LOW);
  shiftOut(PIN_595_DATOS, PIN_595_RELOJ, MSBFIRST, bitsLeds);
  digitalWrite(PIN_595_CERROJO, HIGH);
}
// Q(2i) = verde de la estación i, Q(2i+1) = rojo
void semaforo(uint8_t i, bool verde, bool rojo) {
  bitWrite(bitsLeds, 2 * i, verde);
  bitWrite(bitsLeds, 2 * i + 1, rojo);
  escribirLeds();
}
void apagarSemaforos() { bitsLeds = 0; escribirLeds(); }
void todosRojos() { bitsLeds = 0b10101010; escribirLeds(); }
void indicarMidiendo(bool) {}
#else
// Con 3 LEDs: verde/rojo muestran el resultado de la última estación y, al final, el global
void semaforo(uint8_t, bool verde, bool rojo) {
  digitalWrite(PIN_LED_VERDE, verde);
  digitalWrite(PIN_LED_ROJO, rojo);
}
void apagarSemaforos() { semaforo(0, LOW, LOW); digitalWrite(PIN_LED_AMARILLO, LOW); }
void todosRojos() { semaforo(0, LOW, HIGH); digitalWrite(PIN_LED_AMARILLO, LOW); }
void indicarMidiendo(bool on) { digitalWrite(PIN_LED_AMARILLO, on); }
#endif

void banda(bool on) { analogWrite(PIN_MOTOR_BANDA, on ? cfg.pwmBanda : 0); }

void rodillo(bool on) {
  analogWrite(PIN_MOTOR_RODILLO, on ? cfg.pwmRodillo : 0);
  rodilloEncendido = on;
}

void apagarTodo() {
  banda(false);
  rodillo(false);
  indicarMidiendo(false);
  for (uint8_t i = 0; i < 4; i++) servos[i].write(cfg.servoReposo);
}

void pitar(uint8_t veces) {
  for (uint8_t i = 0; i < veces; i++) {
    digitalWrite(PIN_BUZZER, HIGH);
    delay(120);
    digitalWrite(PIN_BUZZER, LOW);
    delay(120);
  }
}

// ---------- Utilidades ----------
float leerMv(uint8_t pin) { return analogRead(pin) * (5000.0 / 1023.0); }

bool motoEnEstacion(uint8_t i) { return digitalRead(PIN_IR[i]) == LOW; }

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

void reiniciarHall() {
  noInterrupts();
  nPeriodos = 0;
  ultimoPulsoUs = 0;
  ultimoPulsoMs = 0;
  pulsos = 0;
  interrupts();
}

// RPM y coeficiente de variación a partir de los periodos capturados.
void calcularRpm() {
  unsigned long copia[MAX_PERIODOS];
  noInterrupts();
  uint8_t n = nPeriodos;
  for (uint8_t i = 0; i < n; i++) copia[i] = periodos[i];
  interrupts();
  uint8_t desde = n > 4 ? 2 : 0;  // se descartan las 2 primeras vueltas (arranque)
  uint8_t m = n - desde;
  if (m < 2) {
    rpmMedidas = 0;
    cvMedido = 100;
    return;
  }
  float media = 0;
  for (uint8_t i = desde; i < n; i++) media += copia[i];
  media /= m;
  float var = 0;
  for (uint8_t i = desde; i < n; i++) var += (copia[i] - media) * (copia[i] - media);
  var /= (m - 1);
  rpmMedidas = 60e6 / media;
  cvMedido = 100.0 * sqrt(var) / media;
}

void tomarLineasBase() {
  // Brazo de luz desplegado sin moto: luz ambiente dentro de la cámara oscura
  servos[0].write(cfg.servoMedida);
  delay(T_SERVO_MS);
  float s = 0;
  for (uint8_t i = 0; i < 20; i++) { s += leerMv(PIN_LDR); delay(10); }
  baseLuzMv = s / 20;
  servos[0].write(cfg.servoReposo);
  s = 0;
  for (uint8_t i = 0; i < 20; i++) { s += leerMv(PIN_MQ2); delay(10); }
  baseGasMv = max(s / 20, 1.0f);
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
  banda(true);
  cambiarEstado(AVANZANDO);
}

void iniciarMedida() {
  suma = 0;
  muestras = 0;
  tUltimaMuestra = 0;
  indicarMidiendo(true);
  if (estacion == 1) ds18b20.requestTemperatures();
  if (estacion == 3) {
    tApagadoRodillo = 0;
    reiniciarHall();
    rodillo(true);
  }
}

// Devuelve true cuando la medida de la estación terminó.
bool medir() {
  unsigned long t = enEstado();
  switch (estacion) {
    case 0:  // Faro
    case 2:  // Gases
      if (millis() - tUltimaMuestra >= T_MUESTREO_MS) {
        suma += leerMv(estacion == 0 ? PIN_LDR : PIN_MQ2);
        muestras++;
        tUltimaMuestra = millis();
      }
      return t >= (estacion == 0 ? T_LUZ_MS : T_GAS_MS);
    case 1:  // Temperatura: lecturas no bloqueantes; queda la última (sonda estabilizada)
      if (ds18b20.isConversionComplete()) {
        float c = ds18b20.getTempCByIndex(0);
        if (c > -100) { suma = c; muestras = 1; }
        ds18b20.requestTemperatures();
      }
      return t >= T_TEMP_MS;
    case 3:  // Rueda: giro impulsado y luego inercia libre
      if (rodilloEncendido && t >= T_GIRO_MS) {
        calcularRpm();
        rodillo(false);
        tApagadoRodillo = millis();
      }
      if (!rodilloEncendido) {
        noInterrupts();
        unsigned long ultimo = ultimoPulsoMs;
        interrupts();
        unsigned long sinPulso = millis() - max(ultimo, tApagadoRodillo);
        return sinPulso > 1000 || millis() - tApagadoRodillo > T_INERCIA_MAX_MS;
      }
      return false;
  }
  return true;
}

void evaluar() {
  bool ok = false;
  jAbrir(F("prueba"));
  switch (estacion) {
    case 0: {
      float valor = muestras ? suma / muestras : 0;
      ok = (valor - baseLuzMv) >= cfg.luzMinMv;
      Serial.print(F(",\"tipo\":\"luz\""));
      jDecimal(F("valor"), valor, 0);
      jDecimal(F("base"), baseLuzMv, 0);
      Serial.print(F(",\"unidad\":\"mV\""));
      jDecimal(F("min"), cfg.luzMinMv, 0);
      jBool(F("ok"), ok);
      jEntero(F("n"), muestras);
      break;
    }
    case 1: {
      float valor = muestras ? suma : -999.0;
      ok = muestras && valor >= cfg.tempMinC && valor <= cfg.tempMaxC;
      Serial.print(F(",\"tipo\":\"temp\""));
      jDecimal(F("valor"), valor, 2);
      Serial.print(F(",\"unidad\":\"C\""));
      jDecimal(F("min"), cfg.tempMinC, 1);
      jDecimal(F("max"), cfg.tempMaxC, 1);
      jBool(F("ok"), ok);
      break;
    }
    case 2: {
      float valor = muestras ? (suma / muestras) / baseGasMv : 0;
      ok = valor <= cfg.gasMaxRel;
      Serial.print(F(",\"tipo\":\"gas\""));
      jDecimal(F("valor"), valor, 2);
      jDecimal(F("base_mv"), baseGasMv, 0);
      Serial.print(F(",\"unidad\":\"rel\""));
      jDecimal(F("max"), cfg.gasMaxRel, 2);
      jBool(F("ok"), ok);
      jEntero(F("n"), muestras);
      break;
    }
    case 3: {
      noInterrupts();
      unsigned long ultimo = ultimoPulsoMs;
      unsigned long nPulsos = pulsos;
      interrupts();
      // Tiempo que la rueda siguió girando sola tras apagar el rodillo (indicador de fricción)
      unsigned long inercia = ultimo > tApagadoRodillo ? ultimo - tApagadoRodillo : 0;
      ok = rpmMedidas >= cfg.rpmMin && rpmMedidas <= cfg.rpmMax && cvMedido <= cfg.cvMaxPct;
      Serial.print(F(",\"tipo\":\"rpm\""));
      jDecimal(F("valor"), rpmMedidas, 1);
      jDecimal(F("cv"), cvMedido, 1);
      jEntero(F("inercia_ms"), inercia);
      jEntero(F("pulsos"), nPulsos);
      Serial.print(F(",\"unidad\":\"rpm\""));
      jDecimal(F("min"), cfg.rpmMin, 0);
      jDecimal(F("max"), cfg.rpmMax, 0);
      jBool(F("ok"), ok);
      break;
    }
  }
  jCerrar();
  resultado[estacion] = ok;
  aprobada = aprobada && ok;
  indicarMidiendo(false);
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
  todosRojos();
  pitar(5);
  cambiarEstado(ERROR_LINEA);
}

void enviarConfig() {
  jAbrir(F("config"));
  jEntero(F("pwm_banda"), cfg.pwmBanda);
  jEntero(F("pwm_rodillo"), cfg.pwmRodillo);
  jEntero(F("servo_reposo"), cfg.servoReposo);
  jEntero(F("servo_medida"), cfg.servoMedida);
  jDecimal(F("luz_min"), cfg.luzMinMv, 0);
  jDecimal(F("temp_min"), cfg.tempMinC, 1);
  jDecimal(F("temp_max"), cfg.tempMaxC, 1);
  jDecimal(F("gas_max"), cfg.gasMaxRel, 2);
  jDecimal(F("rpm_min"), cfg.rpmMin, 0);
  jDecimal(F("rpm_max"), cfg.rpmMax, 0);
  jDecimal(F("cv_max"), cfg.cvMaxPct, 1);
  jEntero(F("timeout"), cfg.timeoutEstacionMs);
  jCerrar();
}

void enviarLecturas() {
  jAbrir(F("lecturas"));
  jDecimal(F("luz_mv"), leerMv(PIN_LDR), 0);
  jDecimal(F("gas_mv"), leerMv(PIN_MQ2), 0);
  Serial.print(F(",\"ir\":["));
  for (uint8_t i = 0; i < 4; i++) {
    if (i) Serial.print(',');
    Serial.print(motoEnEstacion(i) ? 1 : 0);
  }
  Serial.print(']');
  noInterrupts();
  unsigned long nPulsos = pulsos;
  interrupts();
  jEntero(F("pulsos"), nPulsos);
  jCerrar();
}

void aplicarConfig(char *par) {
  char *igual = strchr(par, '=');
  if (!igual) return;
  *igual = '\0';
  const char *k = par;
  float v = atof(igual + 1);
  if (!strcmp_P(k, PSTR("pwm_banda"))) cfg.pwmBanda = v;
  else if (!strcmp_P(k, PSTR("pwm_rodillo"))) cfg.pwmRodillo = v;
  else if (!strcmp_P(k, PSTR("servo_reposo"))) cfg.servoReposo = v;
  else if (!strcmp_P(k, PSTR("servo_medida"))) cfg.servoMedida = v;
  else if (!strcmp_P(k, PSTR("luz_min"))) cfg.luzMinMv = v;
  else if (!strcmp_P(k, PSTR("temp_min"))) cfg.tempMinC = v;
  else if (!strcmp_P(k, PSTR("temp_max"))) cfg.tempMaxC = v;
  else if (!strcmp_P(k, PSTR("gas_max"))) cfg.gasMaxRel = v;
  else if (!strcmp_P(k, PSTR("rpm_min"))) cfg.rpmMin = v;
  else if (!strcmp_P(k, PSTR("rpm_max"))) cfg.rpmMax = v;
  else if (!strcmp_P(k, PSTR("cv_max"))) cfg.cvMaxPct = v;
  else if (!strcmp_P(k, PSTR("timeout"))) cfg.timeoutEstacionMs = v;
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

// Comandos: START;PLACA · STOP · CFG;clave=valor · CONFIG · PING · LEER
void procesarComando(char *linea) {
  if (!strncmp_P(linea, PSTR("START;"), 6)) {
    if (estado == ESPERA || estado == FIN || estado == ERROR_LINEA) {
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

void setup() {
  Serial.begin(115200);
  for (uint8_t i = 0; i < 4; i++) {
    pinMode(PIN_IR[i], INPUT);
    servos[i].attach(PIN_SERVO[i], 500, 2400);
  }
  pinMode(PIN_HALL, INPUT_PULLUP);  // además de la pull-up externa de 10k
  pinMode(PIN_BUZZER, OUTPUT);
#if USAR_74HC595
  pinMode(PIN_595_DATOS, OUTPUT);
  pinMode(PIN_595_RELOJ, OUTPUT);
  pinMode(PIN_595_CERROJO, OUTPUT);
#else
  pinMode(PIN_LED_VERDE, OUTPUT);
  pinMode(PIN_LED_ROJO, OUTPUT);
  pinMode(PIN_LED_AMARILLO, OUTPUT);
#endif
  ds18b20.begin();
  ds18b20.setWaitForConversion(false);
  attachInterrupt(digitalPinToInterrupt(PIN_HALL), isrHall, FALLING);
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
      if (enEstado() >= cfg.calentamientoMq2Ms) cambiarEstado(ESPERA);
      break;

    case ESPERA:
    case FIN:
    case ERROR_LINEA:
      break;

    case AVANZANDO:
      if (motoEnEstacion(estacion)) {
        banda(false);
        servos[estacion].write(cfg.servoMedida);
        cambiarEstado(DESPLEGANDO);
      } else if (enEstado() > cfg.timeoutEstacionMs) {
        fallar(F("la moto no llego a la estacion"));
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
        servos[estacion].write(cfg.servoReposo);
        cambiarEstado(RETIRANDO);
      }
      break;

    case RETIRANDO:
      if (enEstado() >= T_SERVO_MS) {
        banda(true);
        if (estacion < 3) {
          estacion++;
          cambiarEstado(AVANZANDO);
        } else {
          cambiarEstado(SALIENDO);
        }
      }
      break;

    case SALIENDO:
      if (enEstado() >= T_SALIDA_MS) {
        banda(false);
        unsigned long duracion = millis() - tInicioInspeccion;
        jAbrir(F("fin"));
        jTexto(F("placa"), placa);
        jBool(F("aprobada"), aprobada);
        Serial.print(F(",\"pruebas\":["));
        for (uint8_t i = 0; i < 4; i++) {
          if (i) Serial.print(',');
          Serial.print(resultado[i] ? F("true") : F("false"));
        }
        Serial.print(']');
        jEntero(F("duracion_ms"), duracion);
        jCerrar();
#if !USAR_74HC595
        semaforo(0, aprobada, !aprobada);  // resultado global en los 3 LEDs
#endif
        pitar(aprobada ? 1 : 3);
        cambiarEstado(FIN);
      }
      break;
  }
}
