# Modèle Conceptuel et Relationnel de Données (MCD / ERD)

---

## 1. Diagramme Entité-Relation (ERD)

```mermaid
erDiagram
    USERS ||--o{ DEVICES : "possède"
    DEVICES ||--o{ MEASUREMENTS : "enregistre"
    DEVICES ||--o{ IRRIGATION_LOGS : "historise"
    DEVICES ||--o{ SCHEDULES : "programme"
    DEVICES ||--o{ ALERTS : "déclenche"

    USERS {
        int id PK
        string nom
        string email UK
        string mot_de_passe_hash
        string role
        datetime date_creation
    }

    DEVICES {
        int id PK
        int user_id FK
        string nom
        string device_key UK
        string emplacement
        float seuil_humidite
        string mode
        string statut
        datetime derniere_connexion
    }

    MEASUREMENTS {
        int id PK
        int device_id FK
        float humidite_sol
        float temperature
        float humidite_air
        datetime horodatage
    }

    IRRIGATION_LOGS {
        int id PK
        int device_id FK
        datetime debut
        datetime fin
        int duree
        string declencheur
        string statut
    }

    SCHEDULES {
        int id PK
        int device_id FK
        string heure
        string jours
        int duree
        int actif
    }

    ALERTS {
        int id PK
        int device_id FK
        string type
        string message
        int lue
        datetime horodatage
    }
```

---

## 2. Dictionnaire des Données

### Table `users`
| Champ | Type | Contraintes | Description |
| :--- | :--- | :--- | :--- |
| `id` | INTEGER | PK, AUTOINCREMENT | Identifiant unique de l'utilisateur |
| `nom` | VARCHAR(100) | NOT NULL | Nom et prénom |
| `email` | VARCHAR(150) | UNIQUE, NOT NULL | Adresse de connexion |
| `mot_de_passe_hash` | VARCHAR(255) | NOT NULL | Empreinte chiffrée (bcrypt / scrypt) |
| `role` | VARCHAR(20) | DEFAULT 'user' | Rôle d'accès ('admin', 'user') |
| `date_creation` | DATETIME | DEFAULT NOW() | Date d'inscription |

### Table `devices`
| Champ | Type | Contraintes | Description |
| :--- | :--- | :--- | :--- |
| `id` | INTEGER | PK, AUTOINCREMENT | Identifiant unique interne |
| `user_id` | INTEGER | FK -> users(id) | Propriétaire de l'appareil |
| `nom` | VARCHAR(100) | NOT NULL | Nom convivial (ex: "Potager Sud") |
| `device_key` | VARCHAR(64) | UNIQUE, NOT NULL | Clé technique MQTT (ex: "esp32-garden-01") |
| `emplacement` | VARCHAR(100) | NULL | Localisation physique |
| `seuil_humidite` | REAL | DEFAULT 35.0 | Consigne d'arrosage en % |
| `mode` | VARCHAR(10) | DEFAULT 'auto' | Mode 'auto' ou 'manual' |
| `statut` | VARCHAR(20) | DEFAULT 'offline' | Statut de liaison ('online', 'offline') |
| `derniere_connexion`| DATETIME | NULL | Timestamp du dernier message reçu |

### Table `measurements`
| Champ | Type | Contraintes | Description |
| :--- | :--- | :--- | :--- |
| `id` | INTEGER | PK, AUTOINCREMENT | Identifiant de la mesure |
| `device_id` | INTEGER | FK -> devices(id) | Appareil émetteur |
| `humidite_sol` | REAL | NOT NULL | Humidité du sol mesurée (%) |
| `temperature` | REAL | NULL | Température ambiante (°C) |
| `humidite_air` | REAL | NULL | Humidité relative de l'air (%) |
| `horodatage` | DATETIME | DEFAULT NOW() | Date et heure de la mesure |

### Table `irrigation_logs`
| Champ | Type | Contraintes | Description |
| :--- | :--- | :--- | :--- |
| `id` | INTEGER | PK, AUTOINCREMENT | Identifiant de l'arrosage |
| `device_id` | INTEGER | FK -> devices(id) | Appareil ayant arrosé |
| `debut` | DATETIME | DEFAULT NOW() | Heure de démarrage de la pompe |
| `fin` | DATETIME | NULL | Heure d'arrêt de la pompe |
| `duree` | INTEGER | DEFAULT 0 | Durée effective d'arrosage (secondes) |
| `declencheur` | VARCHAR(20) | DEFAULT 'auto' | 'auto', 'manuel', ou 'planning' |
| `statut` | VARCHAR(20) | DEFAULT 'TERMINE' | 'EN_COURS' ou 'TERMINE' |
