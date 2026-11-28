// pines.h — mapa de pines de MotoCheck Lab (Arduino UNO / placa UNO+WiFi, DIP 3 y 4 en ON).
// Maqueta: 3 estaciones (E1 temperatura, E2 faro, E3 gases) sobre 2 bandas.
// Fuente única: firmware/motocheck_uno/pines.h. El sketch de diagnóstico tiene
// una copia idéntica; compilar.sh falla si las dos difieren.
// Conexiones y resistencias: hardware/conexiones_uno.md
#pragma once
#include <Arduino.h>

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
