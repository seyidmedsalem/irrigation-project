# 🌱 Système d'Arrosage Intelligent IoT (ESP32 • MQTT • Web Dashboard)

[![CI](https://github.com/seyidmedsalem/irrigation-project/actions/workflows/ci.yml/badge.svg)](https://github.com/seyidmedsalem/irrigation-project/actions/workflows/ci.yml)

Système complet de bout en bout pour la surveillance et l'automatisation de l'arrosage de plantes ou de cultures maraîchères, associant un microcontrôleur **ESP32**, un broker **MQTT Mosquitto**, un backend **Node.js (API REST + WebSockets)** et une interface web moderne **React**.

---

## 📸 Aperçu du Projet

```
+-----------------------------------------------------------------------------------+
| ESP32 + Capteurs                                                                 |
|   - Humidité sol capacitif (ADC)                                                 |
|   - Température & Humidité air (DHT22)     ======[ MQTT 1883 ]=====>  Mosquitto   |
|   - Relais 5V + Pompe à eau (GPIO)                                       |        |
|   - Mode secours autonome offline                                        v        |
+-----------------------------------------------------------------------------------+
                                                                       Backend Node.js
                                                                    (REST + WebSockets)
                                                                           |
                                                                           v
                                                                   Dashboard Web React
                                                                (Jauges, Graphiques SVG,
                                                                 Commandes & Plannings)
```

---

## 📁 Structure du Dépôt

```
irrigation-project/
├── backend/                  # API REST, client MQTT, WebSockets, base SQLite
│   ├── src/
│   │   ├── config/           # Base de données (node:sqlite) et connexion MQTT
│   │   ├── controllers/      # Logique métier (Auth, Devices, Mesures, Pompe, Plannings, Alertes)
│   │   ├── middlewares/      # Authentification JWT
│   │   ├── routes/           # Définition des endpoints REST
│   │   ├── services/         # Tâches cron (arrosage programmé), détection hors-ligne, simulateur
│   │   ├── seed.js           # Injection des comptes et 48h de données de test
│   │   └── server.js         # Point d'entrée HTTP & WebSockets
│   ├── Dockerfile
│   └── package.json
├── frontend/                 # Application web React + Tailwind CSS
│   ├── src/
│   │   ├── components/       # Jauge circulaire, contrôle pompe, cartes métriques, graphiques, logs
│   │   ├── context/          # Contexte d'authentification JWT
│   │   ├── services/         # Client d'appels API REST
│   │   ├── App.jsx           # Vue principale et gestion temps réel
│   │   └── main.jsx
│   ├── Dockerfile
│   ├── nginx.conf
│   └── package.json
├── firmware/                 # Code C++ ESP32 & Simulation
│   ├── irrigation_esp32/
│   │   └── irrigation_esp32.ino # Sketch Arduino complet avec MQTT, sécurités & mode secours
│   ├── diagram.json          # Circuit virtuel complet pour le simulateur Wokwi
│   ├── wokwi.toml            # Configuration Wokwi
│   └── libraries.txt         # Dépendances Arduino
├── docs/                     # Livrables académiques
│   ├── cahier_des_charges.md # Spécifications fonctionnelles et techniques
│   ├── architecture.md       # Schémas et diagrammes de séquence (Mermaid)
│   ├── schema_cablage.md     # Schéma de branchement et broches ESP32
│   ├── api_endpoints.md      # Spécification exhaustive REST & MQTT
│   ├── mcd_erd.md            # Modèle de données MCD / ERD
│   └── guide_soutenance.md   # Fil conducteur et scénario de démo pour le jury
├── mosquitto/                # Configuration du broker MQTT
│   └── config/mosquitto.conf
├── docker-compose.yml        # Déploiement conteneurisé en 1 seule commande
└── README.md
```

---

## 🚀 Démarrage Rapide

### Option 1 : Déploiement tout-en-un avec Docker Compose (Recommandé)

Assurez-vous que Docker est lancé, puis à la racine du projet :

```bash
docker compose up --build
```

Les services sont alors immédiatement disponibles :
- **Dashboard Web :** [http://localhost:3000](http://localhost:3000)
- **API REST Backend :** [http://localhost:5000/api](http://localhost:5000/api)
- **Broker MQTT :** `localhost:1883` (WebSockets sur le port `9001`)

---

### Option 2 : Lancement en Développement Local

#### 1. Initialiser le Backend
```bash
cd backend
npm install
npm run seed     # Crée la base de données SQLite et injecte l'utilisateur démo
npm start        # Démarre le serveur sur http://localhost:5000
```

#### 2. Démarrer le Simulateur ESP32 (si vous n'avez pas encore le matériel)
Dans un autre terminal :
```bash
cd backend
npm run simulator
```
Le simulateur injecte des variations d'humidité du sol en temps réel et réagit aux ordres d'arrosage !

#### 3. Démarrer le Frontend
Dans un troisième terminal :
```bash
cd frontend
npm install
npm run dev      # Démarre Vite sur http://localhost:5173
```

---

## 🔑 Identifiants de Test (Pré-configurés)

Un compte de démonstration contenant 48 heures de données historiques est prêt à l'emploi :
- **Email :** `admin@irrigation.io`
- **Mot de passe :** `password123`
- **Station associée :** `esp32-garden-01`

---

## 🧪 Simulation Matérielle avec Wokwi (Sans Composants Physiques)

Vous pouvez tester l'ESP32 directement dans votre navigateur :
1. Rendez-vous sur [Wokwi ESP32](https://wokwi.com/projects/new/esp32).
2. Copiez le contenu de `firmware/irrigation_esp32/irrigation_esp32.ino` dans l'éditeur de code.
3. Remplacez le fichier `diagram.json` par celui présent dans `firmware/diagram.json`.
4. Dans le gestionnaire de bibliothèques Wokwi, ajoutez :
   - `PubSubClient`
   - `DHT sensor library`
   - `ArduinoJson`
5. Lancez la simulation : l'ESP32 virtuel se connecte au Wi-Fi `Wokwi-GUEST` et au broker `test.mosquitto.org`.
6. Tournez le potentiomètre pour faire varier l'humidité du sol : observez la pompe s'enclencher lorsque le seuil est franchi !

---

## 📡 Matrice des Topics MQTT

| Topic | Sens | Description |
| :--- | :--- | :--- |
| `irrigation/{deviceId}/data` | ESP32 ➔ Serveur | Télémétrie (`{"soil":42, "temp":24, "hum":55}`) |
| `irrigation/{deviceId}/pump/state` | ESP32 ➔ Serveur | État instantané de la pompe (`{"state":"ON"}`) |
| `irrigation/{deviceId}/pump/cmd` | Serveur ➔ ESP32 | Ordre d'arrosage (`{"cmd":"ON","duration":15}`) |
| `irrigation/{deviceId}/config` | Serveur ➔ ESP32 | Réglage à chaud du seuil et du mode auto/manuel |
| `irrigation/{deviceId}/status` | ESP32 ➔ Serveur | Présence en ligne & Last Will Testament (`offline`) |

---

## 🛡️ Sécurités Intégrées

1. **Anti-débordement matériel :** Plafond d'arrosage maximum codé en dur dans le microcontrôleur (`MAX_PUMP_RUN_MS = 30s`).
2. **Protection marche à sec :** Arrêt immédiat de la pompe si le capteur de niveau d'eau signale un réservoir vide.
3. **Mode Secours (Offline Fallback) :** Si la connexion Wi-Fi ou MQTT est coupée, l'ESP32 continue d'assurer les cycles d'arrosage localement selon la dernière consigne.
4. **Sécurité Web :** Hachage des mots de passe (bcrypt/scrypt), authentification par jetons JWT signés et requêtes SQL préparées.

---

## ✅ Tests Automatiques

Prérequis : Node.js 22.13 ou plus récent. Ni broker MQTT, ni ESP32, ni base de données à installer.

```bash
cd backend && npm install && npm test
cd frontend && npm install && npm test
```

Les 41 tests couvrent la connexion et les jetons, le cloisonnement des données entre utilisateurs, les messages MQTT,
les alertes, la commande de la pompe, les plannings et les statistiques. Ils utilisent une base SQLite temporaire
et un faux client MQTT. GitHub Actions les relance à chaque push sur `main` et à chaque pull request.

Le firmware de l'ESP32 n'est pas couvert par ces tests : il se vérifie avec Wokwi ou sur le montage réel.

---

## 📚 Documentation Complète

Retrouvez tous les livrables détaillés dans le dossier [`docs/`](./docs) :
- [Cahier des charges fonctionnel et technique](./docs/cahier_des_charges.md)
- [Architecture et diagrammes de séquence](./docs/architecture.md)
- [Schéma de câblage et brochage ESP32](./docs/schema_cablage.md)
- [Spécification exhaustive de l'API REST](./docs/api_endpoints.md)
- [Modèle Conceptuel de Données (MCD / ERD)](./docs/mcd_erd.md)
- [Guide de soutenance et scénario de démo orale](./docs/guide_soutenance.md)
