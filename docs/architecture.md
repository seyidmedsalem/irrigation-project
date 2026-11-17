# Architecture Globale et Diagrammes de Séquence

---

## 1. Schéma d'Architecture Système

```mermaid
flowchart TD
    subgraph IoT_Hardware ["Couche Matérielle (ESP32)"]
        Sensors["Capteur Sol Capacitif + DHT22 + Flotteur"] -->|ADC / GPIO| ESP32["Microcontrôleur ESP32"]
        ESP32 -->|GPIO 23| Relay["Module Relais 5V"]
        Relay --> Pump["Mini-Pompe à Eau"]
    end

    subgraph Communication ["Couche Communication (MQTT)"]
        ESP32 -->|"irrigation/{id}/data"| Mosquitto["Broker Eclipse Mosquitto (1883)"]
        ESP32 -->|"irrigation/{id}/pump/state"| Mosquitto
        Mosquitto -->|"irrigation/{id}/pump/cmd"| ESP32
        Mosquitto -->|"irrigation/{id}/config"| ESP32
    end

    subgraph Backend_Layer ["Couche Backend (Node.js)"]
        Mosquitto <-->|"Client MQTT (mqtt.js)"| Backend["Serveur Express & Socket.io"]
        Backend <-->|"SQL Queries"| DB[("Base de Données SQLite / Postgres")]
        Scheduler["Service Cron (node-cron)"] -->|Commande programmée| Backend
        OfflineDetector["Détecteur Hors-Ligne"] -->|Vérification timeout| Backend
    end

    subgraph Frontend_Layer ["Couche Présentation (React Web)"]
        Backend <-->|"API REST (HTTP / JSON)"| WebApp["Dashboard React (Tailwind CSS)"]
        Backend <-->|"WebSockets (Socket.io)"| WebApp
    end
```

---

## 2. Diagramme de Séquence : Cycle de Mesure et Arrosage Automatique

```mermaid
sequenceDiagram
    autonumber
    actor ESP32 as ESP32 (Firmware)
    actor Broker as Mosquitto MQTT
    actor Backend as Backend (Node.js)
    actor DB as SQLite Database
    actor UI as Dashboard React

    ESP32->>ESP32: Lecture ADC humidité (moyenne 8 échantillons)
    ESP32->>Broker: PUBLISH irrigation/esp32-01/data {"soil": 28.5, "temp": 24}
    Broker->>Backend: Message reçu sur irrigation/+/data
    Backend->>DB: INSERT INTO measurements (...)
    Backend->>UI: Socket.io emit('measurement:new')
    UI->>UI: Mise à jour jauge & courbe temps réel

    alt Humidité < Seuil (28.5% < 35%) & Mode Auto
        ESP32->>ESP32: Déclenchement local pompe (Relais ON)
        ESP32->>Broker: PUBLISH irrigation/esp32-01/pump/state {"state":"ON"}
        Broker->>Backend: Message reçu
        Backend->>DB: INSERT INTO irrigation_logs (debut, 'auto')
        Backend->>UI: Socket.io emit('pump:state', 'ON')
        UI->>UI: Animation arrosage activée

        Note over ESP32: Sécurité : temporisation 12s
        ESP32->>ESP32: Fin de temporisation (Relais OFF)
        ESP32->>Broker: PUBLISH irrigation/esp32-01/pump/state {"state":"OFF"}
        Broker->>Backend: Clôture log d'arrosage (calcul durée)
        Backend->>UI: Socket.io emit('pump:state', 'OFF')
    end
```

---

## 3. Diagramme de Cas d'Utilisation

```mermaid
graph LR
    User((Utilisateur / Jardinier))

    subgraph Plateforme IoT Arrosage
        UC1[S'inscrire / Se connecter]
        UC2[Consulter le tableau de bord en direct]
        UC3[Activer / Arrêter la pompe manuellement]
        UC4[Ajuster le seuil d'humidité et le mode]
        UC5[Programmer un planning hebdomadaire]
        UC6[Exporter l'historique en CSV]
        UC7[Consulter et acquitter les alertes]
    end

    User --> UC1
    User --> UC2
    User --> UC3
    User --> UC4
    User --> UC5
    User --> UC6
    User --> UC7
```
