# Cahier des Charges Fonctionnel et Technique
## Projet IoT : Système d'Arrosage Intelligent

---

## 1. Contexte et Problématique
Le gaspillage d'eau en agriculture et jardinage domestique représente un enjeu écologique et économique majeur. L'arrosage manuel ou par minuteur aveugle est inefficace : il arrose souvent un sol déjà détrempé ou oublie les plantes en période de canicule.
Ce projet conçoit une solution IoT autonome, connectée et pilotable à distance pour maintenir un taux d'humidité optimal dans le sol tout en préservant la ressource hydrique.

---

## 2. Objectifs du Projet
- **Mesurer en continu** l'humidité du sol et les conditions ambiantes (température, humidité relative de l'air).
- **Asservir l'arrosage :** déclencher une pompe immergée uniquement si l'humidité descend en dessous d'un seuil ajustable.
- **Offrir un pilotage manuel :** permettre à l'utilisateur de forcer un arrosage depuis une interface web avec durée de sécurité.
- **Sécuriser le système physique :**
  - Arrêt automatique en cas de réservoir vide (anti-marche à sec).
  - Durée maximale d'arrosage codée en dur dans le microcontrôleur (anti-débordement).
  - Période de temporisation (cooldown) pour laisser l'eau diffuser.
  - Mode secours local en cas de coupure réseau Wi-Fi/MQTT.
- **Historiser et visualiser :** courbes d'évolution temporelle, journal des déclenchements et alertes d'anomalies.

---

## 3. Spécifications Fonctionnelles
| ID | Fonctionnalité | Description | Priorité |
| :--- | :--- | :--- | :--- |
| **F01** | Mesure de l'humidité du sol | Échantillonnage analogique stabilisé par moyenne glissante | Obligatoire |
| **F02** | Mesure d'ambiance | Lecture de la température et humidité d'air (DHT22) | Obligatoire |
| **F03** | Arrosage automatique | Déclenchement de la pompe si humidité < seuil défini | Obligatoire |
| **F04** | Commande manuelle Web | Bouton Marche/Arrêt avec minuterie réglable (5 à 60s) | Obligatoire |
| **F05** | Historique et télémétrie | Enregistrement régulier des mesures et des cycles d'arrosage | Obligatoire |
| **F06** | Authentification JWT | Inscription et connexion sécurisée avec mot de passe haché | Obligatoire |
| **F07** | Gestion des alertes | Notification si réservoir vide, capteur déconnecté, sol sec | Obligatoire |
| **F08** | Plannings d'arrosage | Programmation horaire hebdomadaire récurrente | Bonus |
| **F09** | Recommandations météo | Conseils basés sur la météo locale (OpenWeather) | Bonus |
| **F10** | Multi-appareils | Gestion de plusieurs stations/plantes par utilisateur | Bonus |

---

## 4. Spécifications Techniques

### 4.1 Matériel (Hardware)
- **ESP32 NodeMCU-32S** (Microcontrôleur double cœur Wi-Fi 802.11 b/g/n & Bluetooth)
- **Capteur d'humidité capacitif v1.2** (résistant à la corrosion, sortie analogique 0 - 3.3V)
- **Capteur d'ambiance DHT22 / AM2302** (plage -40 à +80°C, 0-100% RH)
- **Module Relais 5V opto-isolé** (supporte jusqu'à 10A / 250VAC)
- **Mini-pompe à eau submersible 5V/12V** + tuyau silicone souple
- **Capteur de niveau d'eau à flotteur** (contact sec sur GPIO en PULLUP)

### 4.2 Logiciel et Protocoles
- **Firmware :** C++ / FreeRTOS (Arduino IDE, PlatformIO, Wokwi)
- **Protocole IoT :** MQTT v3.1.1 (Broker Eclipse Mosquitto)
- **Backend :** Node.js v24 (Express, Socket.io, Node-cron, DatabaseSync SQLite / PostgreSQL)
- **Frontend :** Single Page Application React (Tailwind CSS, graphiques SVG dynamiques, responsive mobile)
- **Conteneurisation :** Docker & Docker Compose
