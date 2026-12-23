# Spécification de l'API REST et des Topics MQTT

---

## 1. Protocole MQTT

### Topics et Formats des Payloads

| Topic | Sens | Rôle | Exemple de Payload JSON |
| :--- | :--- | :--- | :--- |
| `irrigation/{deviceId}/data` | ESP32 ➔ Serveur | Envoi périodique des mesures de télémétrie | `{"deviceId":"esp32-01","soil":42.5,"temp":24.5,"hum":55,"waterLevelOk":true,"pumpActive":false}` |
| `irrigation/{deviceId}/pump/state` | ESP32 ➔ Serveur | Rapport d'état instantané de la pompe | `{"state":"ON","deviceId":"esp32-01","waterLevelOk":true}` |
| `irrigation/{deviceId}/pump/cmd` | Serveur ➔ ESP32 | Ordre d'allumage ou d'extinction de la pompe | `{"cmd":"ON","duration":15}` ou `{"cmd":"OFF"}` |
| `irrigation/{deviceId}/config` | Serveur ➔ ESP32 | Mise à jour à chaud du seuil et du mode | `{"threshold":38.0,"mode":"auto"}` |
| `irrigation/{deviceId}/status` | ESP32 ➔ Serveur | Statut de connexion et Last Will Testament | `{"deviceId":"esp32-01","status":"online"}` ou `{"status":"offline"}` |

---

## 2. API REST (HTTP / JSON)

Base URL : `http://localhost:5000/api`

### Authentification

#### `POST /auth/register`
- **Body :**
  ```json
  { "nom": "Jean Dupont", "email": "jean@example.com", "mot_de_passe": "secret123" }
  ```
- **Réponse (201) :**
  ```json
  { "message": "Inscription réussie", "token": "eyJhbGciOi...", "user": { "id": 1, "nom": "Jean Dupont", "email": "jean@example.com" } }
  ```

#### `POST /auth/login`
- **Body :**
  ```json
  { "email": "admin@irrigation.io", "mot_de_passe": "password123" }
  ```
- **Réponse (200) :**
  ```json
  { "message": "Connexion réussie", "token": "eyJhbGciOi...", "user": { "id": 1, "email": "admin@irrigation.io" } }
  ```

---

### Gestion des Appareils (`/devices`)

*Nécessite le header `Authorization: Bearer <token>`*

#### `GET /devices`
- **Rôle :** Lister tous les appareils de l'utilisateur connecté.

#### `POST /devices`
- **Rôle :** Enregistrer une nouvelle station ESP32.
- **Body :**
  ```json
  { "nom": "Serre Tomates", "device_key": "esp32-serre-02", "emplacement": "Nord", "seuil_humidite": 40.0 }
  ```

#### `GET /devices/:id/measurements?timeframe=24h`
- **Rôle :** Récupérer l'historique des mesures (`timeframe` : `24h`, `7d`, `30d`).

#### `GET /devices/:id/measurements/latest`
- **Rôle :** Obtenir la dernière valeur instantanée reçue.

#### `GET /devices/:id/measurements/export`
- **Rôle :** Télécharger le fichier CSV complet des mesures.

#### `POST /devices/:id/pump`
- **Rôle :** Commander la pompe à eau à distance.
- **Body :**
  ```json
  { "cmd": "ON", "duration": 20 }
  ```
- **Durée :** de 1 à 30 secondes, la limite de sécurité de l'ESP32 (15 par défaut).

#### `PUT /devices/:id/config`
- **Rôle :** Modifier le seuil d'humidité et le mode de fonctionnement.
- **Body :**
  ```json
  { "threshold": 32.5, "mode": "auto" }
  ```

#### `GET /devices/:id/irrigations`
- **Rôle :** Obtenir l'historique des cycles d'arrosage.

---

### Plannings d'Arrosage (`/devices/:id/schedules`)

#### `GET /devices/:id/schedules`
- **Rôle :** Lister les créneaux programmés pour cet appareil.

#### `POST /devices/:id/schedules`
- **Body :**
  ```json
  { "heure": "07:30", "jours": "1,2,3,4,5", "duree": 20, "actif": 1 }
  ```

#### `PUT /devices/:id/schedules/:scheduleId`
- **Rôle :** Activer/désactiver ou modifier un créneau.

#### `DELETE /devices/:id/schedules/:scheduleId`
- **Rôle :** Supprimer un créneau.

---

### Alertes (`/alerts`)

#### `GET /alerts`
- **Rôle :** Obtenir la liste des notifications et le nombre de non-lues.

#### `PUT /alerts/:id/read`
- **Rôle :** Marquer une alerte spécifique comme lue.

#### `POST /alerts/read-all`
- **Rôle :** Marquer toutes les alertes de l'utilisateur comme lues.
