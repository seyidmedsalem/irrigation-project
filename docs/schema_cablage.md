# Schéma de Câblage et Guide Électronique

---

## 1. Vue d'Ensemble des Composants

```
                    +------------------------+
                    |      ESP32 DevKit      |
                    |                        |
[Capteur Humidite]  | GPIO 34 (ADC)          |
  Signal (AOUT) --->|                        |
  VCC (3.3V)   <---| 3V3                    |
  GND          <---| GND                    |
                    |                        |
[Capteur DHT22]     |                        |
  DATA         --->| GPIO 4                 |
  VCC (3.3V)   <---| 3V3                    |
  GND          <---| GND                    |
                    |                        |
[Module Relais 5V]  |                        |
  IN (Signal)  <---| GPIO 23                |
  VCC (5V)     <---| VIN                    |
  GND          <---| GND                    |
                    |                        |
[Flotteur Niveau]   |                        |
  Contact 1    --->| GPIO 19 (PULLUP)       |
  Contact 2    <---| GND                    |
                    +------------------------+
```

---

## 2. Tableau de Câblage Détallé

| Composant | Broche Composant | Broche ESP32 | Description & Rôle |
| :--- | :--- | :--- | :--- |
| **Capteur d'humidité capacitif v1.2** | VCC | `3V3` | Alimentation régulée 3.3V (éviter 5V pour ne pas dépasser l'ADC ESP32) |
| | GND | `GND` | Masse commune |
| | AOUT | `GPIO 34` | Entrée analogique ADC1_CH6 (haute impédance) |
| **Capteur d'ambiance DHT22** | VCC (Broche 1) | `3V3` | Alimentation positive |
| | DATA (Broche 2) | `GPIO 4` | Bus de communication OneWire (résistance de pull-up 10k conseillée) |
| | NC (Broche 3) | Non connectée | Broche non utilisée |
| | GND (Broche 4) | `GND` | Masse commune |
| **Module Relais 5V** | VCC | `VIN` | Alimentation de la bobine du relais (5V issu du port USB) |
| | GND | `GND` | Masse commune |
| | IN | `GPIO 23` | Signal de commande logique envoyé par l'ESP32 |
| **Pompe à eau 5V / 12V** | Borne (+) | Borne `NO` du Relais | Circuit de puissance commuté |
| | Borne (-) | GND de l'alimentation externe | Masse du circuit de puissance |
| **Capteur de niveau d'eau** | Fil 1 | `GPIO 19` | Entrée numérique configurée en `INPUT_PULLUP` |
| | Fil 2 | `GND` | Fermé lorsque le niveau d'eau est haut (LOW) |

---

## 3. Raccordement de Puissance (Pompe)
Le relais agit comme un interrupteur électromécanique :
- Connectez le **5V / 12V** de votre alimentation externe au plot central **COM** (Commun) du relais.
- Connectez le plot **NO** (Normalement Ouvert) au fil positif (+) de la pompe à eau.
- Reliez le fil négatif (-) de la pompe directement au GND de l'alimentation externe.
- Ainsi, lorsque le GPIO 23 passe à l'état HAUT, la bobine s'arme, le contact `COM - NO` se ferme et la pompe s'active.

---

## 4. Précautions et Bonnes Pratiques
1. **Séparation des masses :** Bien relier le GND de l'ESP32 au GND de l'alimentation de la pompe pour un référentiel commun.
2. **Diode de roue libre :** La plupart des modules relais du commerce intègrent déjà une diode 1N4148 et un optocoupleur pour absorber les surtensions inductives de la bobine.
3. **Capteur capacitif vs résistif :** Ne jamais utiliser de capteur à deux lames nues (résistif) dans la terre : le courant continu provoque une électrolyse détruisant les pistes en quelques jours. Le capteur capacitif v1.2 est isolé par vernis époxy et mesure la constante diélectrique de la terre sans contact métallique direct avec l'eau.
