# Smart Home

Eine App für Licht, Rollläden, Heizung, Bewässerung, Kameras und Rauchmelder. Sie läuft im Browser auf Handy, Tablet und Computer. Die Zentrale ist [Home Assistant](https://www.home-assistant.io/): Dort werden die Geräte verbunden, die App zeigt und steuert sie.

- **[Einrichtung Schritt für Schritt](docs/EINRICHTUNG.md)**
- [Erst einmal auf dem Mac ausprobieren](docs/MAC-TEST.md)
- [Prompt, nach dem die App gebaut ist](docs/PROMPT.md)

## Was die App kann

- **Haus:** Jeder Raum ist ein Fenster. Es leuchtet, wenn dort Licht brennt, und der Rollladen steht so wie in echt.
- **Szenen:** Guten Morgen, Gute Nacht, Haus verlassen, Urlaub
- **Sicherheit:** Kameras, Klingel, Rauchmelder, Bewegung, schwache Batterien
- **Automatik:** zehn Vorlagen, von „Rollläden abends schließen“ bis „Hilfe bei Rauchalarm“
- **Geräte:** alle gefundenen Geräte mit genauem Modell

Geräte sind nirgends fest eingetragen. Was in Home Assistant dazukommt, erscheint in der App von selbst.

## Demo starten

```bash
npm run demo
```

Danach <http://localhost:8080> öffnen und „Demo ansehen“ wählen.

## Für Entwickler

Reines HTML, CSS und JavaScript ohne Abhängigkeiten und ohne Build-Schritt.

| Datei | Aufgabe |
|---|---|
| `app/js/ha.js` | Anmeldung und Verbindung zu Home Assistant |
| `app/js/model.js` | ordnet Geräte nach Räumen und Aufgaben |
| `app/js/automations.js` | Vorlagen für Automatiken |
| `app/js/app.js` | Oberfläche und Bedienung |
| `app/js/demo.js` | erfundenes Haus für die Demo |

```bash
npm test
```

Die Schrift Hanken Grotesk steht unter der SIL Open Font License (`app/fonts`).
