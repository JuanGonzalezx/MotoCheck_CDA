// MotoCheck Lab — sketch de diagnóstico (Arduino UNO / placa UNO+WiFi, DIP 3 y 4 en ON).
// Prueba cada sensor y actuador por separado mientras se arma la maqueta.
// Monitor serie a 115200 baudios, con "Nueva línea".
//
// Comandos (una letra + Enter):
//   s       lecturas de todos los sensores cada 300 ms (otra vez 's' para parar)
//   1 / 2   mueve el servo de luz (1) o de gases (2) entre 0° y 90°
//   a       ángulo libre: "a1 45" pone el servo de luz en 45°
//   b / c   banda 1 / banda 2: "b 160" pone PWM 160 (b 0 = parar)
//   l       prueba de LEDs (verde y rojo de cada estación)
//   z       buzzer (3 pitidos)
//   x       apaga todo

#include <Servo.h>
#include <OneWire.h>
#include <DallasTemperature.h>

#include "pines.h"

Servo servoLuz;
Servo servoGas;
OneWire oneWire(PIN_DS18B20);
DallasTemperature ds18b20(&oneWire);

bool streaming = false;
bool arriba[2] = {false, false};
unsigned long tUltimaLectura = 0;

void apagarTodo() {
  analogWrite(PIN_BANDA[0], 0);
  analogWrite(PIN_BANDA[1], 0);
  servoLuz.write(0);
  servoGas.write(0);
  arriba[0] = arriba[1] = false;
  for (uint8_t e = 0; e < 3; e++) {
    digitalWrite(PIN_LED_VERDE[e], LOW);
    digitalWrite(PIN_LED_ROJO[e], LOW);
  }
  noTone(PIN_BUZZER);
  Serial.println(F("Todo apagado."));
}

void imprimirLecturas() {
  float temp = ds18b20.getTempCByIndex(0);
  ds18b20.requestTemperatures();
  Serial.print(F("Temp "));
  if (temp > -100) Serial.print(temp, 2);
  else Serial.print(F("sin sensor"));
  Serial.print(F(" C | LDR "));
  Serial.print(analogRead(PIN_LDR) * (5000.0 / 1023.0), 0);
  Serial.print(F(" mV | MQ2 "));
  Serial.print(analogRead(PIN_MQ2) * (5000.0 / 1023.0), 0);
  Serial.print(F(" mV | Sensores E1 E2 E3: "));
  for (uint8_t i = 0; i < 3; i++) Serial.print(digitalRead(PIN_POS[i]) == HIGH ? '1' : '0');
  Serial.print(F(" | Boton "));
  Serial.println(digitalRead(PIN_BOTON) == LOW ? F("presionado") : F("suelto"));
}

void pruebaLeds() {
  for (uint8_t e = 0; e < 3; e++) {
    Serial.print(F("E"));
    Serial.print(e + 1);
    Serial.println(F(": verde"));
    digitalWrite(PIN_LED_VERDE[e], HIGH);
    delay(500);
    digitalWrite(PIN_LED_VERDE[e], LOW);
    Serial.print(F("E"));
    Serial.print(e + 1);
    Serial.println(F(": rojo"));
    digitalWrite(PIN_LED_ROJO[e], HIGH);
    delay(500);
    digitalWrite(PIN_LED_ROJO[e], LOW);
  }
}

void pitar() {
  for (uint8_t i = 0; i < 3; i++) {
    tone(PIN_BUZZER, 2200);
    delay(150);
    noTone(PIN_BUZZER);
    delay(150);
  }
}

Servo &servo(uint8_t n) { return n == 1 ? servoLuz : servoGas; }

void atender(char *linea) {
  char c = linea[0];
  char *resto = linea + 1;
  while (*resto == ' ') resto++;

  if (c == 's') {
    streaming = !streaming;
    Serial.println(streaming ? F("Lecturas: ON") : F("Lecturas: OFF"));
  } else if (c == '1' || c == '2') {
    uint8_t n = c - '0';
    arriba[n - 1] = !arriba[n - 1];
    servo(n).write(arriba[n - 1] ? 90 : 0);
    Serial.print(n == 1 ? F("Servo luz -> ") : F("Servo gases -> "));
    Serial.println(arriba[n - 1] ? 90 : 0);
  } else if (c == 'a') {
    // "a1 45"
    int n = resto[0] - '0';
    int angulo = atoi(resto + 1);
    if ((n == 1 || n == 2) && angulo >= 0 && angulo <= 180) {
      servo(n).write(angulo);
      Serial.print(n == 1 ? F("Servo luz -> ") : F("Servo gases -> "));
      Serial.println(angulo);
    } else {
      Serial.println(F("Uso: a<1 luz | 2 gases> <angulo 0-180>, por ejemplo: a1 45"));
    }
  } else if (c == 'b' || c == 'c') {
    int pwm = constrain(atoi(resto), 0, 255);
    analogWrite(PIN_BANDA[c == 'b' ? 0 : 1], pwm);
    Serial.print(c == 'b' ? F("Banda 1 -> PWM ") : F("Banda 2 -> PWM "));
    Serial.println(pwm);
  } else if (c == 'l') {
    pruebaLeds();
  } else if (c == 'z') {
    pitar();
  } else if (c == 'x') {
    apagarTodo();
  } else {
    Serial.println(F("Comandos: s, 1, 2, a<n> <angulo>, b <pwm>, c <pwm>, l, z, x"));
  }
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
  Serial.print(F("MotoCheck diagnostico (UNO). DS18B20 encontrados: "));
  Serial.println(ds18b20.getDeviceCount());
  Serial.println(F("Comandos: s, 1, 2, a<n> <angulo>, b <pwm>, c <pwm>, l, z, x"));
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
