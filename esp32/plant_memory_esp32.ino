/*
  Plant Memory - ESP32 firmware
  Sensors: DHT22 (air temperature + humidity), capacitive soil moisture sensor (analog)
  Sends readings over HTTP POST to the FastAPI backend.

  Libraries (Arduino Library Manager):
    - "DHT sensor library" by Adafruit
    - "Adafruit Unified Sensor"
  Board: "ESP32 Dev Module" (esp32 board package by Espressif)

  Wiring:
    DHT22 data  -> GPIO 4  (+ 10k pull-up to 3.3V if your module has none)
    Soil sensor -> GPIO 34 (ADC1 pin; do not use ADC2 pins, they conflict with Wi-Fi)
    Power both sensors from 3.3V, GND to GND.
*/

#include <WiFi.h>
#include <HTTPClient.h>
#include <DHT.h>

// ====== EDIT THESE ======
const char* WIFI_SSID     = "YOUR_WIFI_NAME";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";

// IP of the computer running the backend (NOT localhost!). Example: 192.168.1.50
const char* SERVER_URL = "http://192.168.1.50:8000/api/sensors";

const int PLANT_ID = 1;                       // id of the plant created via POST /api/plants
const unsigned long SEND_INTERVAL_MS = 30000; // send every 30 seconds
// ========================

#define DHT_PIN  4
#define DHT_TYPE DHT22
#define SOIL_PIN 34

// Soil sensor calibration. THESE ARE PLACEHOLDERS - you must measure your own:
//   SOIL_DRY_RAW: raw value with the sensor in open air (dry)
//   SOIL_WET_RAW: raw value with the sensor in a glass of water (up to the line)
// Capacitive sensors usually give a HIGHER raw value when dry.
const int SOIL_DRY_RAW = 3000;
const int SOIL_WET_RAW = 1300;

DHT dht(DHT_PIN, DHT_TYPE);
unsigned long lastSend = 0;

bool connectWiFi(unsigned long timeoutMs = 15000) {
  if (WiFi.status() == WL_CONNECTED) return true;
  Serial.printf("Connecting to Wi-Fi '%s'...\n", WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < timeoutMs) {
    delay(500);
    Serial.print(".");
  }
  Serial.println();
  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("Connected, IP: ");
    Serial.println(WiFi.localIP());
    return true;
  }
  Serial.println("Wi-Fi connection failed");
  return false;
}

// Returns soil moisture in percent, or NAN if the raw value is clearly invalid.
float readSoilPercent() {
  long sum = 0;
  for (int i = 0; i < 10; i++) {           // average to reduce noise
    sum += analogRead(SOIL_PIN);
    delay(10);
  }
  int raw = sum / 10;
  Serial.printf("Soil raw: %d\n", raw);
  if (raw <= 0 || raw >= 4095) return NAN; // 0 or max usually means a disconnected/short-circuited sensor
  float pct = (float)(SOIL_DRY_RAW - raw) * 100.0f / (float)(SOIL_DRY_RAW - SOIL_WET_RAW);
  if (pct < 0) pct = 0;
  if (pct > 100) pct = 100;
  return pct;
}

// Append a number or JSON null if the value is missing. Nothing is ever invented.
void appendValue(String& json, const char* key, float v) {
  json += "\"";
  json += key;
  json += "\":";
  if (isnan(v)) json += "null";
  else json += String(v, 1);
}

void sendReading() {
  float t = dht.readTemperature();
  float h = dht.readHumidity();
  float s = readSoilPercent();

  if (isnan(t) || isnan(h)) Serial.println("DHT22 read failed");
  if (isnan(s)) Serial.println("Soil sensor value invalid");

  if (isnan(t) && isnan(h) && isnan(s)) {
    Serial.println("No valid sensor data - nothing sent");
    return;
  }

  if (!connectWiFi()) {
    Serial.println("Skipping send: no Wi-Fi");
    return;
  }

  String json = "{\"plant_id\":" + String(PLANT_ID) + ",";
  appendValue(json, "temperature", t);   json += ",";
  appendValue(json, "air_humidity", h);  json += ",";
  appendValue(json, "soil_moisture", s);
  json += "}";

  HTTPClient http;
  http.setTimeout(8000);
  if (!http.begin(SERVER_URL)) {
    Serial.println("HTTP begin failed (check SERVER_URL)");
    return;
  }
  http.addHeader("Content-Type", "application/json");
  Serial.println("POST " + json);
  int code = http.POST(json);
  if (code > 0) {
    Serial.printf("Server responded: %d\n", code);
    if (code != 201) Serial.println(http.getString());
  } else {
    Serial.printf("Send failed: %s\n", http.errorToString(code).c_str());
  }
  http.end();
}

void setup() {
  Serial.begin(115200);
  delay(500);
  analogReadResolution(12);
  dht.begin();
  connectWiFi();
  lastSend = millis() - SEND_INTERVAL_MS; // send first reading right away
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) connectWiFi(5000);
  if (millis() - lastSend >= SEND_INTERVAL_MS) {
    lastSend = millis();
    sendReading();
  }
  delay(100);
}
