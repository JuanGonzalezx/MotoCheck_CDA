// Prueba de servos SG90 — placa UNO+WiFi R3 (lado ATmega328P, se programa como "Arduino Uno").
// Interruptores DIP de la placa: 3 y 4 en ON, los demás en OFF (modo USB <-> ATmega328).
//
// Conexión de cada servo (cables macho-macho):
//   marrón -> GND   ·   rojo -> 5V   ·   naranja -> pin 9 (servo de luz) o 10 (servo de gases)
// Con el USB del computador, probar UN servo a la vez (consumen hasta ~600 mA al arrancar).
//
// Monitor serie a 115200 baudios, con "Nueva línea":
//   b        activa o detiene el barrido automático 0° -> 180° -> 0°
//   0..180   detiene el barrido y lleva todos los servos a ese ángulo (por ejemplo: 90)

#include <Servo.h>

const int PINES[] = {9, 10};
const int N_SERVOS = sizeof(PINES) / sizeof(PINES[0]);
const int PASO_GRADOS = 2;
const unsigned long PASO_MS = 15;  // velocidad del barrido

Servo servos[N_SERVOS];
bool barrido = true;
int angulo = 0;
int sentido = 1;
unsigned long tUltimoPaso = 0;

void moverTodos(int a) {
  for (int i = 0; i < N_SERVOS; i++) servos[i].write(a);
}

void atenderSerial() {
  if (!Serial.available()) return;
  String linea = Serial.readStringUntil('\n');
  linea.trim();
  if (linea.length() == 0) return;

  if (linea == "b") {
    barrido = !barrido;
    Serial.println(barrido ? F("Barrido: ON") : F("Barrido: OFF"));
  } else if (isDigit(linea.charAt(0))) {
    int a = constrain(linea.toInt(), 0, 180);
    barrido = false;
    angulo = a;
    moverTodos(a);
    Serial.print(F("Servos -> "));
    Serial.print(a);
    Serial.println(F(" grados"));
  } else {
    Serial.println(F("Comandos: b (barrido) o un angulo de 0 a 180"));
  }
}

void setup() {
  Serial.begin(115200);
  Serial.setTimeout(50);
  for (int i = 0; i < N_SERVOS; i++) servos[i].attach(PINES[i]);
  moverTodos(0);
  Serial.println(F("MotoCheck - prueba de servos (UNO). Pines 9 (luz) y 10 (gases)."));
  Serial.println(F("Comandos: b (barrido) o un angulo de 0 a 180"));
}

void loop() {
  atenderSerial();
  if (barrido && millis() - tUltimoPaso >= PASO_MS) {
    tUltimoPaso = millis();
    angulo += sentido * PASO_GRADOS;
    if (angulo >= 180 || angulo <= 0) {
      angulo = constrain(angulo, 0, 180);
      sentido = -sentido;
      Serial.print(F("Extremo: "));
      Serial.println(angulo);
    }
    moverTodos(angulo);
  }
}
