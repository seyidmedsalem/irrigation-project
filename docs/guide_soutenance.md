# Guide de Démonstration et Soutenance Orale

Ce guide vous donne le fil conducteur idéal pour votre soutenance et votre démonstration en direct devant le jury.

---

## 🎯 1. Points Clés à Mettre en Valeur (Critères de Notation)

Le jury évalue principalement les aspects **spécifiques à l'IoT** et la robustesse de l'intégration globale :
1. **Le Protocole MQTT :**
   - Pourquoi MQTT plutôt que de simples requêtes HTTP ?
   - *Réponse :* Léger, orienté événements (Pub/Sub), faible consommation réseau/batterie pour microcontrôleurs, gestion native du Last Will & Testament (LWT) pour détecter les pannes immédiates.
2. **La Résilience & le Mode Secours (Offline Fallback) :**
   - Que se passe-t-il si la box Wi-Fi s'éteint ou si le serveur crash ?
   - *Réponse :* Le firmware ESP32 stocke le dernier seuil en mémoire locale et continue d'arroser de manière autonome. La pompe ne dépend pas du cloud pour survivre.
3. **La Sécurité Physique Anti-Débordement :**
   - Même si le serveur ordonne d'arroser 1 heure ou si un paquet d'arrêt est perdu, l'ESP32 possède un plafond matériel strict (`MAX_PUMP_RUN_MS = 30s`) et un capteur de niveau d'eau interdisant la marche à sec.
4. **Le Temps Réel Bout-en-Bout :**
   - Moins de 100 ms entre la variation sur le capteur et l'animation sur le Dashboard grâce à l'association MQTT + WebSockets.

---

## 🎬 2. Scénario de Démonstration en 5 Étapes (3 à 5 Minutes)

### Étape 1 : Présentation de l'Interface et Connexion
- Ouvrez le Dashboard web.
- Montrez la connexion sécurisée avec le compte administrateur (`admin@irrigation.io`).
- Présentez la jauge circulaire dynamique, l'état de la pompe et la météo locale.

### Étape 2 : Simulation de Sol Sec et Arrosage Automatique
- **Avec matériel :** Sortez le capteur du verre d'eau (sol sec) ou soufflez dessus.
- **Avec Wokwi / Simulateur :** Diminuez le potentiomètre d'humidité sous le seuil (ex: 25% < 35%).
- **Observer en direct :**
  - La jauge passe en rouge ("Sol trop sec").
  - Le voyant relais s'allume et la pompe démarre automatiquement.
  - Le Dashboard affiche instantanément l'animation d'arrosage.
  - La table "Journal des Arrosages" enregistre une ligne avec le tag `🤖 Automatique`.

### Étape 3 : Pilotage Manuel à Distance
- Réglez le curseur sur 10 secondes.
- Cliquez sur le bouton vert **"Arroser maintenant (10s)"**.
- Montrez que le relais s'enclenche immédiatement via le topic `irrigation/esp32-garden-01/pump/cmd`.
- Cliquez sur **"Arrêter immédiatement"** pour démontrer la réactivité d'arrêt d'urgence.

### Étape 4 : Gestion des Plannings & Configuration à Chaud
- Ouvrez la modale des réglages (icône ⚙️) et modifiez le seuil d'humidité (ex: de 35% à 45%).
- Montrez dans la console que l'ESP32 a reçu la nouvelle consigne sans redémarrage.
- Ouvrez la modale des plannings (icône ⏰) et montrez la programmation horaire hebdomadaire.

### Étape 5 : Déconnexion et Sécurité
- Déconnectez l'ESP32 ou coupez le Wi-Fi.
- Montrez que le Last Will MQTT fait basculer le voyant en "Hors Ligne" et génère une alerte dans le centre de notifications.
- Téléchargez l'export CSV pour montrer l'historisation complète des données.
