// MotoCheck Lab — sketch de diagnóstico (placa UNO+WiFi, se programa como "Arduino Uno").
// Sirve para probar cada sensor y actuador por separado mientras se arma la maqueta.
// Interruptores DIP: 3 y 4 en ON. Monitor serie a 115200 baudios, con "Nueva línea".
//
// Comandos (una letra + Enter):
//   s      lecturas de todos los sensores cada 300 ms (otra vez 's' para parar)
//   1..4   mueve el servo N entre 0° y 90°
//   a      ángulo libre: "a2 45" pone el servo 2 en 45°
//   b      banda: "b 150" pone PWM 150 en el motor de la banda (b 0 = parar)
//   r      rodillo: "r 170" igual para el motor del rodillo
//   l      prueba de LEDs
//   z      buzzer (3 pitidos)
//   x      apaga todo

#include <Servo.h>
#include <OneWire.h>
#include <DallasTemperature.h>

#include "pines.h"

Servo servos[4];
OneWire oneWire(PIN_DS18B20);
DallasTemperature ds18b20(&oneWire);

volatile unsigned long pulsosHall = 0;
volatile unsigned long ultimoPeriodoUs = 0;
volatile unsigned long ultimoPulsoUs = 0;
bool streaming = false;
bool servoArriba[4] = {false, false, false, false};
unsigned long tUltimaLectura = 0;

void isrHall() {
  unsigned long ahora = micros();
  if (ahora - ultimoPulsoUs < 2000) return;
  ultimoPeriodoUs = ahora - ultimoPulsoUs;
  ultimoPulsoUs = ahora;
  pulsosHall = pulsosHall + 1;
}

#if USAR_74HC595
void escribirLeds(uint8_t bits) {
  digitalWrite(PIN_595_CERROJO, LOW);
  shiftOut(PIN_595_DATOS, PIN_595_RELOJ, MSBFIRST, bits);
  digitalWrite(PIN_595_CERROJO, HIGH);
}
#endif

void ledsApagados() {
#if USAR_74HC595
  escribirLeds(0);
#else
  digitalWrite(PIN_LED_VERDE, LOW);
  digitalWrite(PIN_LED_ROJO, LOW);
  digitalWrite(PIN_LED_AMARILLO, LOW);
#endif
}

void apagarTodo() {
  analogWrite(PIN_MOTOR_BANDA, 0);
  analogWrite(PIN_MOTOR_RODILLO, 0);
  for (uint8_t i = 0; i < 4; i++) {
    servos[i].write(0);
    servoArriba[i] = false;
  }
  ledsApagados();
  digitalWrite(PIN_BUZZER, LOW);
  Serial.println(F("Todo apagado."));
}

void imprimirLecturas() {
  float temp = ds18b20.getTempCByIndex(0);
  ds18b20.requestTemperatures();
  noInterrupts();
  unsigned long periodo = ultimoPeriodoUs, ultimo = ultimoPulsoUs, pulsos = pulsosHall;
  interrupts();
  float rpm = (periodo > 0 && micros() - ultimo < 2000000UL) ? 60e6 / periodo : 0;

  Serial.print(F("LDR "));
  Serial.print(analogRead(PIN_LDR) * (5000.0 / 1023.0), 0);
  Serial.print(F(" mV | MQ2 "));
  Serial.print(analogRead(PIN_MQ2) * (5000.0 / 1023.0), 0);
  Serial.print(F(" mV | IR "));
  for (uint8_t i = 0; i < 4; i++) Serial.print(digitalRead(PIN_IR[i]) == LOW ? '1' : '0');
  Serial.print(F(" | Hall "));
  Serial.print(pulsos);
  Serial.print(F(" pulsos "));
  Serial.print(rpm, 0);
  Serial.print(F(" RPM | Temp "));
  if (temp > -100) Serial.println(temp, 2);
  else Serial.println(F("sin sensor"));
}

void pruebaLeds() {
#if USAR_74HC595
  for (uint8_t b = 0; b < 8; b++) {
    Serial.print(F("Estacion "));
    Serial.print(b / 2 + 1);
    Serial.println(b % 2 ? F(": rojo") : F(": verde"));
    escribirLeds(1 << b);
    delay(400);
  }
#else
  const uint8_t pines[] = {PIN_LED_VERDE, PIN_LED_ROJO, PIN_LED_AMARILLO};
  const char *const nombres[] = {"verde", "rojo", "amarillo"};
  for (uint8_t i = 0; i < 3; i++) {
    Serial.print(F("LED "));
    Serial.println(nombres[i]);
    digitalWrite(pines[i], HIGH);
    delay(500);
    digitalWrite(pines[i], LOW);
  }
#endif
  ledsApagados();
}

void pitar() {
  for (uint8_t i = 0; i < 3; i++) {
    digitalWrite(PIN_BUZZER, HIGH);
    delay(150);
    digitalWrite(PIN_BUZZER, LOW);
    delay(150);
  }
}

void atender(char *linea) {
  char c = linea[0];
  char *resto = linea + 1;
  while (*resto == ' ') resto++;

  if (c == 's') {
    streaming = !streaming;
    Serial.println(streaming ? F("Lecturas: ON") : F("Lecturas: OFF"));
  } else if (c >= '1' && c <= '4') {
    uint8_t i = c - '1';
    servoArriba[i] = !servoArriba[i];
    servos[i].write(servoArriba[i] ? 90 : 0);
    Serial.print(F("Servo "));
    Serial.print(i + 1);
    Serial.println(servoArriba[i] ? F(" -> 90") : F(" -> 0"));
  } else if (c == 'a') {
    // "a2 45"
    int n = resto[0] - '0';
    int angulo = atoi(resto + 1);
    if (n >= 1 && n <= 4 && angulo >= 0 && angulo <= 180) {
      servos[n - 1].write(angulo);
      Serial.print(F("Servo "));
      Serial.print(n);
      Serial.print(F(" -> "));
      Serial.println(angulo);
    } else {
      Serial.println(F("Uso: a<servo 1-4> <angulo 0-180>, por ejemplo: a2 45"));
    }
  } else if (c == 'b' || c == 'r') {
    int pwm = constrain(atoi(resto), 0, 255);
    analogWrite(c == 'b' ? PIN_MOTOR_BANDA : PIN_MOTOR_RODILLO, pwm);
    Serial.print(c == 'b' ? F("Motor banda -> PWM ") : F("Motor rodillo -> PWM "));
    Serial.println(pwm);
  } else if (c == 'l') {
    pruebaLeds();
  } else if (c == 'z') {
    pitar();
  } else if (c == 'x') {
    apagarTodo();
  } else {
    Serial.println(F("Comandos: s, 1-4, a<n> <angulo>, b <pwm>, r <pwm>, l, z, x"));
  }
}

void setup() {
  Serial.begin(115200);
  for (uint8_t i = 0; i < 4; i++) {
    pinMode(PIN_IR[i], INPUT);
    servos[i].attach(PIN_SERVO[i], 500, 2400);
  }
  pinMode(PIN_HALL, INPUT_PULLUP);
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
  ds18b20.requestTemperatures();
  attachInterrupt(digitalPinToInterrupt(PIN_HALL), isrHall, FALLING);
  apagarTodo();
  Serial.print(F("MotoCheck diagnostico (UNO). DS18B20 encontrados: "));
  Serial.println(ds18b20.getDeviceCount());
  Serial.println(F("Comandos: s, 1-4, a<n> <angulo>, b <pwm>, r <pwm>, l, z, x"));
}

void loop() {
  static char buf[24];
  static uint8_t n = 0;
  while (Serial.available()) {
    char c = Serial.read();
    if (c == '\n' || c == '\r') {
      if (n) { buf[n] = '\0'; atender(buf); n = 0; }
    } else if (n < sizeof(buf) - 1) {
      buf[n++] = c;
    }
  }
  if (streaming && millis() - tUltimaLectura >= 300) {
    tUltimaLectura = millis();
    imprimirLecturas();
  }
}
