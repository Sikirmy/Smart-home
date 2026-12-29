# Einrichtung

Plane einen Nachmittag ein. Die Schritte 1 bis 3 bringen dich zur laufenden App, der Rest macht sie komfortabler.

## 1. Zentrale aufstellen

Home Assistant braucht ein kleines Gerät, das immer läuft und per Netzwerkkabel am Router hängt.

| Gerät | Passt, wenn |
|---|---|
| **Home Assistant Green** (Empfehlung) | du nichts basteln möchtest: einstecken, fertig |
| Mini-PC mit N100 oder N150 | du später viele Kameras aufzeichnen möchtest |
| Raspberry Pi 5 | du schon einen hast |

Nach dem Einschalten im Browser <http://homeassistant.local:8123> öffnen und ein Konto anlegen. Dieses erste Konto ist automatisch Administrator.

## 2. Geräte verbinden

In Home Assistant **Einstellungen → Geräte & Dienste** öffnen. Geräte aus deinem WLAN, die Home Assistant selbst findet, stehen oben. Alles andere kommt über **Integration hinzufügen**. Gib jedem Gerät gleich einen Raum, danach sortiert die App.

### Philips Hue
Integration **Philips Hue** wählen und den runden Knopf auf der Bridge drücken. Lampen und Bewegungsmelder kommen zusammen.
Hast du in der Hue-App schon „Licht bei Bewegung“ eingestellt, nutze nur eine der beiden Automatiken. Sonst arbeiten sie gegeneinander.

### Shelly Rollläden
Integration **Shelly** wählen. In der Shelly-App muss das Gerät als Rollladen eingestellt und **kalibriert** sein. Ohne Kalibrierung gibt es nur auf, zu und stopp, aber keine Prozentangabe.

### Tapo Kameras, Klingel und Kasa Thermostate
Integration **TP-Link Smart Home** wählen und mit dem TP-Link-Konto anmelden.
- **Livebild:** In der Tapo-App bei der Kamera unter *Erweiterte Einstellungen* ein **Kamerakonto** anlegen und diese Zugangsdaten in Home Assistant eintragen.
- **Verbindung klappt nicht:** In der Tapo-App unter *Tapo Lab* oder in der Kasa-App unter *Einstellungen* die **Kompatibilität mit Drittanbietern** (Third-Party Compatibility) einschalten.
- **Akkukameras und Klingeln am Hub** liefern kein Livebild.
- **Klingeln:** Home Assistant unterstützt unter anderem D100C, D130, D230 und TD21. Besitzer berichten aber, dass das Klingelsignal selbst nicht ankommt. Dann zeigt die App bei „Klingel aufs Handy“ einen Hinweis, und die Meldung kommt weiter aus der Tapo-App.

### X-Sense Rauchmelder
1. In Home Assistant die App (früher „Add-on“) **Mosquitto broker** installieren und starten, danach die Integration **MQTT** hinzufügen.
2. In der X-Sense-App die Basisstation SBS50 aktualisieren.
3. In den Kontoeinstellungen der X-Sense-App die Verbindung zu **Home Assistant** einrichten.

Nutzer berichten, dass die Basisstation nicht regelmäßig meldet, ob sie noch verbunden ist. **Löse nach der Einrichtung die Testtaste aus** und prüfe, was in der App ankommt. Ob ein Test wie ein echter Alarm gemeldet wird, kann vom Modell abhängen.

### Gardena
Nur Geräte aus dem **smart system** mit Gateway funktionieren, reine Bluetooth-Geräte nicht.
1. Im [Husqvarna Developer Portal](https://developer.husqvarnagroup.cloud) mit dem Gardena-Konto anmelden und eine *Application* mit der Redirect-URI `https://localhost` anlegen.
2. Dort die **Authentication API** und die **GARDENA smart system API** verbinden. Application Key und Secret notieren.
3. In Home Assistant [HACS](https://hacs.xyz) installieren und darin die Integration [hass-gardena-smart-system](https://github.com/py-smart-gardena/hass-gardena-smart-system) laden.
4. Neu starten, Integration hinzufügen, Key und Secret eintragen.

Mit dieser Integration beendet Gardena die Bewässerung nach der eingestellten Zeit selbst. Andere Gardena-Integrationen kennen die Laufzeit eventuell nicht. Die App bietet dann nur „Ohne Zeitlimit starten“ an.

## 3. App installieren

1. Auf der [Projektseite](https://github.com/sikirmy/smart-home) **Code → Download ZIP** wählen und entpacken.
2. In Home Assistant die App **Samba share** installieren, ein Passwort setzen und starten.
3. Am Computer die Netzwerkfreigabe `\\homeassistant.local` öffnen (Mac: Finder → *Gehe zu* → *Mit Server verbinden* → `smb://homeassistant.local`).
4. Im Ordner `config` einen Ordner `www` anlegen, falls er fehlt.
5. Den Ordner `app` aus dem ZIP dort hineinkopieren und in `smarthome` umbenennen. Es muss `config/www/smarthome/index.html` geben.
6. Home Assistant neu starten.
7. <http://homeassistant.local:8123/local/smarthome/index.html> öffnen und anmelden.

Auf dem iPhone legst du die Seite über *Teilen → Zum Home-Bildschirm* ab, auf Android über *Menü → Zum Startbildschirm hinzufügen*.

Dateien im Ordner `www` kann jeder abrufen, der deine Home-Assistant-Adresse erreicht. Dort liegt nur das Programm. Geräte und Kameras sieht man erst nach der Anmeldung. Lege in diesen Ordner nichts Privates.

## 4. Zugriff von unterwegs

| Weg | Kosten | Aufwand |
|---|---|---|
| **Home Assistant Link** (früher Home Assistant Cloud) | 7,50 € im Monat oder 75 € im Jahr | einschalten, fertig |
| **Tailscale** | kostenlos | App in Home Assistant und auf jedem Handy installieren |

Danach öffnest du die App unter der neuen Adresse, wieder mit `/local/smarthome/index.html` am Ende. Lege am besten nur diese Adresse auf den Startbildschirm, sie funktioniert auch zu Hause.

**Richte keine Portfreigabe im Router ein.** Damit wäre dein Haus direkt aus dem Internet erreichbar. Nutze ein langes Passwort und schalte im Profil von Home Assistant die Zwei-Faktor-Anmeldung ein.

## 5. Nachrichten und Anwesenheit

Installiere auf jedem Handy die kostenlose App **Home Assistant** und melde dich dort an. Sie schickt die Nachrichten bei Rauch, Klingel und Bewegung. Mit Standortfreigabe weiß die Zentrale auch, ob jemand zu Hause ist. Ordne dafür unter *Einstellungen → Personen* jeder Person ihr Handy zu.

## 6. Automatiken einschalten

In der Smart-Home-App unter **Automatik** eine Vorlage antippen, Geräte wählen, speichern. Dafür brauchst du ein Administrator-Konto. Bedienen dürfen alle.

**Prüfe jede Automatik einmal von Hand**, vor allem Rauchalarm und Bewässerung: in Home Assistant unter *Einstellungen → Automatisierungen* beim Eintrag *Aktionen ausführen* wählen.

## Wichtig bei Rauch

Die App ist eine zusätzliche Anzeige und ersetzt keinen Rauchmelder. Fällt Strom, WLAN oder die Zentrale aus, kommt keine Nachricht. Lass die X-Sense-App deshalb installiert und ihre Meldungen eingeschaltet.

## Wenn etwas nicht klappt

| Problem | Lösung |
|---|---|
| Seite nicht gefunden | Ordner `www` war neu: Home Assistant neu starten |
| Nach einem Update sieht alles aus wie vorher | Browser-Speicher für die Seite leeren; Home Assistant erlaubt sonst 31 Tage alte Dateien |
| Gerät fehlt oder steht unter „Ohne Raum“ | Raum in Home Assistant zuordnen |
| Automatik „Fehlerhaft“ | antippen, Geräte neu wählen, speichern |
