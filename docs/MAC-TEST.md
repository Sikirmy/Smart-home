# Auf dem Mac ausprobieren

So testest du die App mit echten Geräten, ohne etwas zu kaufen. Der Mac ist dabei die Zentrale, aber nur solange er aufgeklappt ist und das Fenster offen bleibt. Für den Dauerbetrieb ist das nichts.

**Voraussetzungen:** Mac mit Apple-Chip (M1 oder neuer), macOS 14 oder neuer, etwa 3 GB freier Speicher. Nachsehen kannst du das unter Apfel-Menü → *Über diesen Mac*. Der Mac muss im selben WLAN sein wie die Geräte, nicht im Gäste-WLAN.

## 1. Starten

Das Programm **Terminal** öffnen (cmd + Leertaste, „Terminal“ tippen, Enter). Dann nacheinander diese zwei Befehle einfügen und jeweils Enter drücken.

Startskript laden:

```bash
curl -fsSL --create-dirs -o ~/SmartHomeTest/start.sh https://raw.githubusercontent.com/Sikirmy/Smart-home/claude/gracious-euler-vysq5c/mac/start.sh
```

Starten:

```bash
bash ~/SmartHomeTest/start.sh
```

Beim ersten Mal dauert es einige Minuten. Danach öffnet sich der Browser von selbst. Fragt der Mac, ob eingehende Verbindungen oder der Zugriff aufs lokale Netzwerk erlaubt sind: **Erlauben**. Bluetooth wird nicht gebraucht.

## 2. Einrichten

1. Im Browser „Mein Smart Home erstellen“ wählen und ein Konto anlegen. Das Konto liegt nur auf deinem Mac. Merke dir das Passwort.
2. Unter **Einstellungen → Geräte & Dienste** die Geräte verbinden. Fang mit **Philips Hue** an, das geht am schnellsten: Integration hinzufügen, dann den runden Knopf auf der Bridge drücken.
3. Danach **Shelly** und **TP-Link Smart Home** (Tapo, Kasa, Klingel). Einzelheiten stehen in der [Einrichtung](EINRICHTUNG.md#2-geräte-verbinden).
4. Jedem Gerät einen Raum geben.
5. Die App öffnen: <http://localhost:8123/local/smarthome/index.html>

Die Adresse für dein Handy steht im Terminal-Fenster. Sie funktioniert nur zu Hause im WLAN.

**Nachrichten aufs Handy** gehören nicht zum Test. **X-Sense und Gardena** lass beim Test noch weg. Sie brauchen Zusatzprogramme, die auf der richtigen Zentrale viel einfacher einzurichten sind.

## 3. Beenden, wieder starten, entfernen

- **Beenden:** im Terminal-Fenster ctrl + C drücken.
- **Wieder starten:** nur den zweiten Befehl noch einmal ausführen. Deine Einstellungen bleiben erhalten.
- **Entfernen:** den Ordner `SmartHomeTest` in deinem Benutzerordner löschen. Mehr wurde nicht installiert.

Verlass dich in dieser Zeit nicht auf Automatiken. Klappst du den Mac zu, laufen sie nicht.

## Wenn etwas nicht klappt

| Problem | Lösung |
|---|---|
| Keine Geräte gefunden | Ist der Mac im selben WLAN? VPN ausschalten |
| Handy erreicht die App nicht | *Systemeinstellungen → Netzwerk → Firewall* prüfen, Handy ins gleiche WLAN |
| „läuft schon etwas“ | Home Assistant ist in einem anderen Terminal-Fenster offen |
| Unerwartet beendet | Die letzten Zeilen aus dem Terminal kopieren und hier im Chat schicken |
