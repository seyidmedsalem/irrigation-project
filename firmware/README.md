# Firmware ESP32 - Système d'Arrosage Intelligent

Ce dossier contient le code source C++ pour le microcontrôleur **ESP32** (compatible Arduino IDE, PlatformIO et simulateur Wokwi).

---

## 📋 Fonctionnalités Embarquées

- **Réseau résilient :** Reconnexion automatique au Wi-Fi et au broker MQTT sans bloquer la boucle d'exécution (`loop()`).
- **Last Will & Testament (LWT) :** Publication automatique d'un statut `offline` sur `irrigation/{deviceId}/status` en cas de coupure brutale.
- **Lecture stabilisée :** Moyenne glissante (8 échantillons) sur le capteur analogique d'humidité pour éliminer le bruit électrique.
- **Étalonnage :** Conversion des valeurs ADC (0-4095) en pourcentage d'humidité `[0% - 100%]`.
- **Contrôle manuel et automatique :** Pilotage de la pompe via MQTT (`irrigation/{deviceId}/pump/cmd`) ou asservissement local basé sur le seuil d'humidité.
- **Sécurités physiques :**
  - **Plafond anti-débordement :** Durée d'arrosage matériellement limitée à 30s max par cycle.
  - **Temporisation (cooldown) :** Délai minimum de 60s entre deux arrosages automatiques pour laisser l'eau s'infiltrer jusqu'aux racines.
  - **Sécurité réservoir vide :** Coupure immédiate de la pompe si le capteur de niveau d'eau signale un manque d'eau (protection contre la marche à sec).
- **Mode Secours (Offline Fallback) :** Si la connexion Wi-Fi ou MQTT est perdue, l'ESP32 continue d'arroser localement en utilisant la dernière consigne mémorisée.

---

## 🔌 Schéma de Câblage (Brochage ESP32)

| Composant | Broche Composant | Broche ESP32 | Remarque |
| :--- | :--- | :--- | :--- |
| **Capteur d'humidité capacitif v1.2** | VCC | `3V3` | Alimentation 3.3V stable |
| | GND | `GND` | Masse commune |
| | AOUT (Signal) | `GPIO 34` (ADC1) | Entrée analogique |
| **Capteur DHT22 (Temp & Hum)** | VCC | `3V3` | Alimentation |
| | DATA / OUT | `GPIO 4` | Bus OneWire avec pullup |
| | GND | `GND` | Masse |
| **Module Relais 5V (Pompe)** | VCC | `VIN` (ou 5V) | Alimentation de la bobine |
| | IN (Commande) | `GPIO 23` | Commande logique |
| | GND | `GND` | Masse |
| **Capteur Niveau d'Eau (Flotteur)** | Broche 1 | `GPIO 19` | Configuré en `INPUT_PULLUP` |
| | Broche 2 | `GND` | Fermé = niveau OK |
| **LED Témoin intégrée** | Interne | `GPIO 2` | S'allume quand la pompe tourne |

---

## 🧪 Simulation en ligne avec Wokwi

Vous pouvez tester l'intégralité du comportement sans matériel physique :
1. Rendez-vous sur [Wokwi ESP32](https://wokwi.com/projects/new/esp32).
2. Copiez le code de `irrigation_esp32/irrigation_esp32.ino` dans l'éditeur.
3. Remplacez le fichier `diagram.json` par celui présent dans ce dossier.
4. Dans l'onglet **Library Manager**, ajoutez :
   - `PubSubClient`
   - `DHT sensor library`
   - `ArduinoJson`
5. Lancez la simulation : l'ESP32 se connecte au Wi-Fi virtuel `Wokwi-GUEST` et au broker public `test.mosquitto.org`.
6. En faisant tourner le potentiomètre, vous modifiez l'humidité du sol simulée.

---

## ⚙️ Étalonnage du Capteur Capacitif Réel

Les capteurs capacitifs v1.2 ne s'usent pas par électrolyse mais varient d'une pièce à l'autre.
Pour calibrer votre capteur physique :
1. Téléversez un sketch de test affichant `analogRead(34)` dans le moniteur série.
2. Notez la valeur obtenue **à l'air libre** (sol sec) : par exemple `3200`. Renseignez cette valeur dans `SOIL_AIR_VALUE`.
3. Plongez le capteur jusqu'au trait repère dans un **verre d'eau** (sol saturé) : par exemple `1400`. Renseignez cette valeur dans `SOIL_WATER_VALUE`.
