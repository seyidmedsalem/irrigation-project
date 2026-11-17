/*
 * ==============================================================================
 * PROJET IoT : SYSTÈME D'ARROSAGE INTELLIGENT
 * Microcontrôleur : ESP32 (Wi-Fi + MQTT)
 * Fichier : irrigation_esp32.ino
 * ==============================================================================
 * Fonctionnalités implémentées :
 * - Connexion Wi-Fi résiliente avec reconnexion automatique non-bloquante
 * - Client MQTT avec authentification et Last Will & Testament (LWT)
 * - Lecture et moyenne glissante du capteur d'humidité du sol capacitif
 * - Calibration personnalisée (Air sec vs Eau) avec conversion en pourcentage [0-100%]
 * - Lecture température et humidité relative de l'air (DHT22 / DHT11)
 * - Gestion automatique de la pompe selon le seuil configuré
 * - Commandes manuelles à distance via MQTT (ON/OFF avec durée paramétrable)
 * - Sécurités critiques :
 *     * Durée maximale de fonctionnement de la pompe (anti-débordement matériel)
 *     * Période de temporisation / cooldown entre deux arrosages automatiques
 *     * Capteur de niveau d'eau (protection de la pompe contre la marche à sec)
 *     * Mode autonome / secours : maintien des cycles d'arrosage en cas de coupure réseau
 * ==============================================================================
 */

#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>
#include <ArduinoJson.h>

// ==========================================
// CONFIGURATION MATÉRIELLE (PINS)
// ==========================================
#define PIN_SOIL_ANALOG    34    // Broche analogique ADC pour capteur capacitif v1.2
#define PIN_DHT            4     // Broche de données DHT22
#define PIN_RELAY_PUMP     23    // Commande du relais 5V (Actif Haut ou Bas selon module)
#define PIN_WATER_LEVEL    19    // Flotteur / niveau d'eau (Entrée avec PULLUP interne)
#define PIN_LED_STATUS     2     // LED de statut embarquée

#define DHTTYPE            DHT22 // Type de capteur : DHT22 (AM2302) ou DHT11

// Inversion logique du relais si nécessaire (relais chinois souvent actifs au niveau BAS / LOW)
#define RELAY_ACTIVE_LEVEL HIGH
#define RELAY_INACTIVE_LEVEL (!RELAY_ACTIVE_LEVEL)

// ==========================================
// CALIBRATION CAPTEUR D'HUMIDITÉ CAPACITIF
// ==========================================
// Valeurs ADC brutes (12-bit ESP32 : 0 à 4095)
// Remplacez par vos mesures lors de l'étalonnage physique :
// AIR_VALUE : capteur à l'air libre (sol sec)
// WATER_VALUE : capteur plongé dans un verre d'eau jusqu'au repère
const int SOIL_AIR_VALUE   = 3200; // Sec (0%)
const int SOIL_WATER_VALUE = 1400; // Saturé d'eau (100%)

// ==========================================
// CONFIGURATION RÉSEAU ET MQTT
// ==========================================
const char* WIFI_SSID     = "Wokwi-GUEST";       // "Wokwi-GUEST" pour simulateur Wokwi ou SSID de votre box
const char* WIFI_PASSWORD = "";                  // Mot de passe Wi-Fi

const char* MQTT_BROKER   = "test.mosquitto.org"; // Ou IP locale du serveur Docker (ex: "192.168.1.100")
const int   MQTT_PORT     = 1883;
const char* MQTT_USER     = "";                  // Optionnel
const char* MQTT_PASSWORD = "";                  // Optionnel

// Identifiant unique de l'appareil
const char* DEVICE_ID     = "esp32-garden-01";

// Définition dynamique des topics MQTT
String topicData        = String("irrigation/") + DEVICE_ID + "/data";
String topicPumpState   = String("irrigation/") + DEVICE_ID + "/pump/state";
String topicPumpCmd     = String("irrigation/") + DEVICE_ID + "/pump/cmd";
String topicConfig      = String("irrigation/") + DEVICE_ID + "/config";
String topicStatus      = String("irrigation/") + DEVICE_ID + "/status";

// ==========================================
// PARAMÈTRES ET SÉCURITÉS MÉTIER
// ==========================================
float humidityThreshold      = 35.0;            // Seuil d'humidité par défaut (%)
bool  autoModeEnabled        = true;            // Mode automatique activé par défaut
const unsigned long MAX_PUMP_RUN_MS = 30000;    // Sécurité dure : 30 secondes max d'arrosage continu
const unsigned long COOLDOWN_MS     = 60000;    // Délai minimum entre deux arrosages auto (60s)
const unsigned long SENSOR_INTERVAL = 15000;    // Mesure et envoi toutes les 15 secondes

// ==========================================
// VARIABLES GLOBALES D'ÉTAT
// ==========================================
WiFiClient espClient;
PubSubClient mqttClient(espClient);
DHT dht(PIN_DHT, DHTTYPE);

bool pumpActive = false;
unsigned long pumpStartTime = 0;
unsigned long pumpTargetDuration = 10000; // Durée demandée pour arrosage en cours
unsigned long lastPumpStop = 0;
unsigned long lastSensorRead = 0;
unsigned long lastMqttRetry = 0;
unsigned long lastWifiRetry = 0;

float currentSoilMoisture = 0.0;
float currentTemp = 0.0;
float currentHum = 0.0;
bool isWaterLevelOk = true;

// ==========================================
// FONCTIONS DE PILOTAGE DE LA POMPE
// ==========================================
void publishPumpState(bool active) {
  StaticJsonDocument<128> doc;
  doc["state"] = active ? "ON" : "OFF";
  doc["deviceId"] = DEVICE_ID;
  doc["waterLevelOk"] = isWaterLevelOk;

  char buffer[128];
  serializeJson(doc, buffer);
  mqttClient.publish(topicPumpState.c_str(), buffer, true);
}

void startPump(unsigned long durationMs, const char* reason) {
  // Vérification de sécurité du réservoir
  if (!isWaterLevelOk) {
    Serial.println(F("[SÉCURITÉ] Démarrage impossible : Réservoir d'eau vide !"));
    return;
  }

  // Plafonnement matériel de la durée
  if (durationMs > MAX_PUMP_RUN_MS) {
    durationMs = MAX_PUMP_RUN_MS;
  }
  if (durationMs < 1000) {
    durationMs = 5000; // Durée minimum 5s
  }

  pumpActive = true;
  pumpStartTime = millis();
  pumpTargetDuration = durationMs;

  digitalWrite(PIN_RELAY_PUMP, RELAY_ACTIVE_LEVEL);
  digitalWrite(PIN_LED_STATUS, HIGH);

  Serial.printf("[POMPE] DÉMARRÉE (%s) pour une durée de %lu ms\n", reason, durationMs);
  publishPumpState(true);
}

void stopPump(const char* reason) {
  if (pumpActive) {
    pumpActive = false;
    lastPumpStop = millis();

    digitalWrite(PIN_RELAY_PUMP, RELAY_INACTIVE_LEVEL);
    digitalWrite(PIN_LED_STATUS, LOW);

    unsigned long actualRunTime = millis() - pumpStartTime;
    Serial.printf("[POMPE] ARRÊTÉE (%s) après %lu ms de fonctionnement\n", reason, actualRunTime);
    publishPumpState(false);
  }
}

// ==========================================
// LECTURE ET CONVERSION DES CAPTEURS
// ==========================================
float readSoilMoisturePercentage() {
  // Moyenne de 8 lectures consécutives pour stabiliser le signal ADC
  long sum = 0;
  const int SAMPLES = 8;
  for (int i = 0; i < SAMPLES; i++) {
    sum += analogRead(PIN_SOIL_ANALOG);
    delay(5);
  }
  int rawValue = sum / SAMPLES;

  // Conversion inversée : tension plus haute = sol plus sec
  float percentage = map(rawValue, SOIL_AIR_VALUE, SOIL_WATER_VALUE, 0, 100);
  percentage = constrain(percentage, 0.0f, 100.0f);

  return percentage;
}

void readSensors() {
  currentSoilMoisture = readSoilMoisturePercentage();

  float t = dht.readTemperature();
  float h = dht.readHumidity();

  if (!isnan(t)) currentTemp = t;
  if (!isnan(h)) currentHum = h;

  // Lecture du flotteur : LOW signifie niveau OK avec PULLUP
  isWaterLevelOk = (digitalRead(PIN_WATER_LEVEL) == LOW);

  Serial.printf("[CAPTEURS] Humidité Sol: %.1f%% | Temp: %.1f°C | Humidité Air: %.1f%% | Eau réservoir: %s\n",
                currentSoilMoisture, currentTemp, currentHum, isWaterLevelOk ? "OK" : "VIDE");
}

void publishSensorData() {
  StaticJsonDocument<256> doc;
  doc["deviceId"] = DEVICE_ID;
  doc["soil"] = round(currentSoilMoisture * 10.0) / 10.0;
  doc["temp"] = round(currentTemp * 10.0) / 10.0;
  doc["hum"] = round(currentHum * 10.0) / 10.0;
  doc["waterLevelOk"] = isWaterLevelOk;
  doc["pumpActive"] = pumpActive;
  doc["mode"] = autoModeEnabled ? "auto" : "manual";
  doc["threshold"] = humidityThreshold;

  char buffer[256];
  serializeJson(doc, buffer);
  mqttClient.publish(topicData.c_str(), buffer);
}

// ==========================================
// RÉCEPTION DES COMMANDES MQTT
// ==========================================
void onMqttMessage(char* topic, byte* payload, unsigned int length) {
  char message[length + 1];
  memcpy(message, payload, length);
  message[length] = '\0';

  Serial.printf("[MQTT] Message reçu sur %s : %s\n", topic, message);

  StaticJsonDocument<256> doc;
  DeserializationError err = deserializeJson(doc, message);
  if (err) {
    Serial.printf("[MQTT] Erreur JSON : %s\n", err.c_str());
    return;
  }

  // 1. Commande de la pompe
  if (String(topic) == topicPumpCmd) {
    const char* cmd = doc["cmd"] | "";
    unsigned long duration = (doc["duration"] | 10) * 1000UL; // Convertir secondes en ms

    if (strcasecmp(cmd, "ON") == 0) {
      startPump(duration, "Commande manuelle MQTT");
    } else if (strcasecmp(cmd, "OFF") == 0) {
      stopPump("Commande d'arrêt manuel MQTT");
    }
  }

  // 2. Configuration à chaud (seuil, mode auto/manuel)
  else if (String(topic) == topicConfig) {
    if (doc.containsKey("threshold")) {
      humidityThreshold = doc["threshold"];
      Serial.printf("[CONFIG] Nouveau seuil d'humidité configuré : %.1f%%\n", humidityThreshold);
    }
    if (doc.containsKey("mode")) {
      const char* mode = doc["mode"];
      autoModeEnabled = (strcasecmp(mode, "auto") == 0);
      Serial.printf("[CONFIG] Mode de fonctionnement changé : %s\n", autoModeEnabled ? "AUTOMATIQUE" : "MANUEL");
    }
    // Confirmer en renvoyant l'état mis à jour
    publishSensorData();
  }
}

// ==========================================
// GESTION RÉSEAU & RECONNEXION
// ==========================================
void connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;

  Serial.print(F("[WIFI] Connexion à : "));
  Serial.println(WIFI_SSID);

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  unsigned long startAttempt = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - startAttempt < 8000) {
    delay(500);
    Serial.print(".");
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.printf("\n[WIFI] Connecté ! IP : %s\n", WiFi.localIP().toString().c_str());
  } else {
    Serial.println(F("\n[WIFI] Échec temporaire. Fonctionnement en mode secours autonome."));
  }
}

void connectMQTT() {
  if (mqttClient.connected() || WiFi.status() != WL_CONNECTED) return;

  if (millis() - lastMqttRetry < 5000) return; // Éviter de saturer le réseau
  lastMqttRetry = millis();

  Serial.print(F("[MQTT] Connexion au broker... "));

  // Configuration du Last Will & Testament (LWT) pour signaler la déconnexion inattendue
  StaticJsonDocument<128> lwtDoc;
  lwtDoc["deviceId"] = DEVICE_ID;
  lwtDoc["status"] = "offline";
  char lwtPayload[128];
  serializeJson(lwtDoc, lwtPayload);

  bool connected = false;
  if (strlen(MQTT_USER) > 0) {
    connected = mqttClient.connect(DEVICE_ID, MQTT_USER, MQTT_PASSWORD,
                                   topicStatus.c_str(), 1, true, lwtPayload);
  } else {
    connected = mqttClient.connect(DEVICE_ID, topicStatus.c_str(), 1, true, lwtPayload);
  }

  if (connected) {
    Serial.println(F("OK !"));

    // Publier le statut en ligne
    StaticJsonDocument<128> onlineDoc;
    onlineDoc["deviceId"] = DEVICE_ID;
    onlineDoc["status"] = "online";
    onlineDoc["ip"] = WiFi.localIP().toString();
    char onlinePayload[128];
    serializeJson(onlineDoc, onlinePayload);
    mqttClient.publish(topicStatus.c_str(), onlinePayload, true);

    // S'abonner aux canaux de commande et configuration
    mqttClient.subscribe(topicPumpCmd.c_str());
    mqttClient.subscribe(topicConfig.c_str());

    Serial.printf("[MQTT] Abonné à : %s et %s\n", topicPumpCmd.c_str(), topicConfig.c_str());
  } else {
    Serial.printf("Échec, rc=%d. Réessai plus tard.\n", mqttClient.state());
  }
}

// ==========================================
// LOGIQUE D'ARROSAGE AUTOMATIQUE (MODE LOCAL/SECOURS)
// ==========================================
void checkAutoIrrigationLogic() {
  // Ne pas déclencher si le mode auto est désactivé
  if (!autoModeEnabled) return;

  // Ne pas déclencher si la pompe tourne déjà
  if (pumpActive) return;

  // Vérifier la temporisation (cooldown) pour laisser le temps à l'eau de s'infiltrer
  if (millis() - lastPumpStop < COOLDOWN_MS && lastPumpStop != 0) {
    return;
  }

  // Si l'humidité du sol est inférieure au seuil limite
  if (currentSoilMoisture > 0 && currentSoilMoisture < humidityThreshold) {
    Serial.printf("[AUTO] Sol trop sec (%.1f%% < %.1f%%). Déclenchement automatique de l'arrosage.\n",
                  currentSoilMoisture, humidityThreshold);
    // Arrosage par défaut de 12 secondes
    startPump(12000, "Seuil automatique atteint");
  }
}

// ==========================================
// SETUP & LOOP
// ==========================================
void setup() {
  Serial.begin(115200);
  delay(1000);
  Serial.println(F("\n=============================================="));
  Serial.println(F("  ESP32 SMART IRRIGATION SYSTEM - DÉMARRAGE  "));
  Serial.println(F("=============================================="));

  // Configuration des broches
  pinMode(PIN_RELAY_PUMP, OUTPUT);
  digitalWrite(PIN_RELAY_PUMP, RELAY_INACTIVE_LEVEL);

  pinMode(PIN_LED_STATUS, OUTPUT);
  digitalWrite(PIN_LED_STATUS, LOW);

  pinMode(PIN_WATER_LEVEL, INPUT_PULLUP);

  // Initialisation capteur d'ambiance
  dht.begin();

  // Initialisation MQTT
  mqttClient.setServer(MQTT_BROKER, MQTT_PORT);
  mqttClient.setCallback(onMqttMessage);

  // Première connexion Wi-Fi
  connectWiFi();
  connectMQTT();

  // Première lecture des capteurs
  readSensors();
}

void loop() {
  unsigned long now = millis();

  // 1. Maintien et reconnexion réseau non-bloquante
  if (WiFi.status() != WL_CONNECTED) {
    if (now - lastWifiRetry > 10000) {
      lastWifiRetry = now;
      connectWiFi();
    }
  } else {
    if (!mqttClient.connected()) {
      connectMQTT();
    } else {
      mqttClient.loop();
    }
  }

  // 2. Sécurité d'arrêt de la pompe (anti-débordement & dépassement temps)
  if (pumpActive) {
    // Sécurité niveau d'eau : si le réservoir devient vide pendant l'arrosage, arrêt d'urgence
    if (digitalRead(PIN_WATER_LEVEL) != LOW) {
      isWaterLevelOk = false;
      stopPump("Arrêt d'urgence : niveau d'eau insuffisant !");
    }
    // Sécurité temporisation programmée ou max
    else if (now - pumpStartTime >= pumpTargetDuration || now - pumpStartTime >= MAX_PUMP_RUN_MS) {
      stopPump("Fin de durée d'arrosage programmée");
    }
  }

  // 3. Cycle de mesure des capteurs et publication MQTT
  if (now - lastSensorRead >= SENSOR_INTERVAL) {
    lastSensorRead = now;
    readSensors();

    // Publier si MQTT est disponible
    if (mqttClient.connected()) {
      publishSensorData();
    }

    // 4. Exécuter la logique d'arrosage (fonctionne AUSSI en mode secours sans Wi-Fi !)
    checkAutoIrrigationLogic();
  }

  delay(20); // Petite pause pour la stabilité de l'ordonnanceur FreeRTOS
}
