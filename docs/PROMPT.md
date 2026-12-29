# Prompt für die Smart-Home-App

Nach diesem Text ist die erste Version gebaut. Er lässt sich ergänzen und für spätere Änderungen wiederverwenden.

```text
Programmiere eine Smart-Home-App als Web-App (PWA) auf Deutsch, für Handy
und Tablet, zu Hause und unterwegs. Home Assistant ist die Zentrale. Die App
nutzt dessen WebSocket-API und spricht nicht direkt mit den Geräten.

Geräte: Gardena Bewässerung (mit Gateway), Philips Hue Lampen und
Bewegungsmelder (mit Bridge), X-Sense Rauchmelder (mit SBS50),
Kasa Thermostate, Tapo Kameras, Shelly Rollläden, TP-Link Funkklingel.
Die genauen Modelle liest die App aus Home Assistant aus und zeigt sie an.

Funktionen:
1. Übersicht nach Räumen mit Live-Status
2. Licht: an/aus, Helligkeit, Farbe
3. Rollläden: auf, zu, stopp, Position; einzeln und alle zusammen
4. Heizung: Ist- und Solltemperatur pro Raum
5. Bewässerung: Start mit Dauer, Stopp, Ventilstatus
6. Kameras: Livebild, sofern das Modell es unterstützt
7. Sicherheit: Rauchmelder, Batteriestand, Bewegung, Klingel
8. Szenen: Guten Morgen, Gute Nacht, Haus verlassen, Urlaub

Automatiken, in der App einstellbar, ausgeführt von der Zentrale:
- Rollläden nach Sonnenuntergang schließen und morgens öffnen
- Licht bei Bewegung im Dunkeln
- Rauchalarm: Eilmeldung, Licht an, Rollläden hoch
- Klingel: Nachricht mit Kamerabild
- Bewässerung nach Zeitplan, nicht bei Regen oder unter 5 °C
- Heizung nachts und bei Abwesenheit absenken
- Bewegung melden, wenn niemand zu Hause ist
- Schwache Batterien melden

Regeln:
- Geräte automatisch laden, nichts fest einprogrammieren
- Nicht erreichbare Geräte deutlich anzeigen
- Keine Passwörter oder Tokens im Code oder Repository
- Rauchalarm nur zusätzlich anzeigen; Melder und X-Sense-App bleiben maßgeblich
- Garagentore und Türen nie zusammen mit den Rollläden bewegen
- Demo-Modus mit Beispielgeräten zum Testen ohne echte Hardware
- Einrichtungsanleitung auf Deutsch für Einsteiger
```
