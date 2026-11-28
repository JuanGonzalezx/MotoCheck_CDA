// pines.h — mapa de pines de MotoCheck Lab en la placa UNO+WiFi R3
// (lado ATmega328P, programado como "Arduino Uno"; lógica de 5 V).
// Fuente única: firmware/motocheck_uno/pines.h. El sketch de diagnóstico
// tiene una copia idéntica; compilar.sh falla si las dos difieren.
// Detalle eléctrico: hardware/conexiones_uno.md
#pragma once
#include <Arduino.h>

// D0/D1 quedan para el USB serial (interruptores DIP 3 y 4 en ON).

// Entradas
const uint8_t PIN_LDR = A0;        // divisor: 5V -> LDR -> A0 -> 10k -> GND
const uint8_t PIN_MQ2 = A1;        // AO del módulo MQ-2, directo (5 V)
const uint8_t PIN_DS18B20 = A2;    // OneWire, pull-up 4k7 a 5V
const uint8_t PIN_HALL = 2;        // INT0. A3144 a 5V, pull-up 10k a 5V
const uint8_t PIN_IR[4] = {4, 7, 8, 12};  // FC-51: LOW = moto detectada

// Salidas
const uint8_t PIN_SERVO[4] = {3, 9, 10, 11};  // la librería Servo usa el Timer1
const uint8_t PIN_MOTOR_BANDA = 5;    // L298N ENA (PWM Timer0). IN1=5V, IN2=GND
const uint8_t PIN_MOTOR_RODILLO = 6;  // L298N ENB (PWM Timer0). IN3=5V, IN4=GND
const uint8_t PIN_BUZZER = 13;        // también enciende el LED "L" de la placa

// Señalización: 3 pines libres (A3, A4, A5).
// 0 = 3 LEDs globales directos (verde, rojo, amarillo "midiendo").
// 1 = registro 74HC595 con 8 LEDs (verde/rojo por estación: Q0..Q7 = V1 R1 V2 R2 V3 R3 V4 R4).
#define USAR_74HC595 0

#if USAR_74HC595
const uint8_t PIN_595_DATOS = A3;    // DS    (pin 14 del 74HC595)
const uint8_t PIN_595_RELOJ = A4;    // SH_CP (pin 11)
const uint8_t PIN_595_CERROJO = A5;  // ST_CP (pin 12)
#else
const uint8_t PIN_LED_VERDE = A3;
const uint8_t PIN_LED_ROJO = A4;
const uint8_t PIN_LED_AMARILLO = A5;
#endif
