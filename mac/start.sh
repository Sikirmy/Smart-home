#!/bin/bash
# Startet Home Assistant und die Smart-Home-App zum Ausprobieren auf einem Mac mit Apple-Chip.
# Alles liegt in einem Ordner (~/SmartHomeTest). Zum Entfernen diesen Ordner löschen.
# Braucht kein Administrator-Passwort und ändert nichts am System.
set -euo pipefail

ORDNER="${SMARTHOME_ORDNER:-$HOME/SmartHomeTest}"
HA_VERSION="2026.12.4"
UV_VERSION="0.11.32"
BRANCH="claude/gracious-euler-vysq5c"
PORT=8123
ADRESSE="http://localhost:$PORT"

ende() { echo; echo "Fehler: $1" >&2; exit 1; }

case "$(uname -s)-$(uname -m)" in
  Darwin-arm64)
    PAKET="uv-aarch64-apple-darwin"
    PRUEFSUMME="ed336d0ba49db8ef89b2b41fffa372ce63bd032f22a56f001c265891aec32829"
    [ "$(sw_vers -productVersion | cut -d. -f1)" -ge 14 ] || ende "Bitte zuerst macOS auf Version 14 oder neuer aktualisieren." ;;
  Darwin-*) ende "Dieser Mac hat einen Intel-Chip. Dafür gibt es einige Bausteine nicht fertig." ;;
  Linux-x86_64) # nur für Tests
    PAKET="uv-x86_64-unknown-linux-gnu"
    PRUEFSUMME="aab924fd522efd06f1c5f3b93a243864fc453132c94b2dc49f1371b528a4b967" ;;
  *) ende "Dieses Skript ist für Macs gedacht." ;;
esac

if curl -s -o /dev/null --max-time 3 --noproxy '*' "$ADRESSE"; then
  ende "Auf $ADRESSE läuft schon etwas. Vermutlich ist Home Assistant in einem anderen Fenster offen."
fi

mkdir -p "$ORDNER/config/www" "$ORDNER/programme"
cd "$ORDNER"
TMP="$(mktemp -d "$ORDNER/tmp.XXXXXX")"
trap 'rm -rf "$TMP"' EXIT

# Alles, was uv ablegt, bleibt in diesem Ordner.
export UV_CACHE_DIR="$ORDNER/programme/cache"
export UV_PYTHON_INSTALL_DIR="$ORDNER/programme/python"
export UV_PYTHON_BIN_DIR="$ORDNER/programme/bin"
export UV_NO_CONFIG=1

# Handy-Nachrichten brauchen Pakete, die nur mit Apples Entwicklerwerkzeugen entstehen. Fehlen sie,
# lassen wir diesen Teil weg und verhindern, dass macOS dafür ein Installationsfenster öffnet.
NACHRICHTEN="mobile_app:"
if ! xcode-select -p >/dev/null 2>&1; then
  NACHRICHTEN=""
  export CC=/usr/bin/false CXX=/usr/bin/false
fi
unset VIRTUAL_ENV PYTHONPATH PYTHONHOME CONDA_PREFIX

if [ ! -f programme/fertig-$HA_VERSION ]; then
  echo "Home Assistant wird eingerichtet. Das passiert nur beim ersten Mal und dauert einige Minuten."
  curl -fL --progress-bar -o "$TMP/uv.tar.gz" "https://github.com/astral-sh/uv/releases/download/$UV_VERSION/$PAKET.tar.gz" || ende "Download fehlgeschlagen. Besteht eine Internetverbindung?"
  if command -v shasum >/dev/null; then SUMME="$(shasum -a 256 "$TMP/uv.tar.gz")"; else SUMME="$(sha256sum "$TMP/uv.tar.gz")"; fi
  [ "${SUMME%% *}" = "$PRUEFSUMME" ] || ende "Der Download ist beschädigt. Bitte noch einmal starten."
  tar -xzf "$TMP/uv.tar.gz" -C "$TMP"
  cp "$TMP/$PAKET/uv" programme/uv
  programme/uv python install --no-bin 3.14 || ende "Python konnte nicht geladen werden."
  rm -rf programme/ha
  programme/uv venv --python-preference only-managed --python 3.14 programme/ha
  programme/uv pip install --python programme/ha/bin/python "homeassistant==$HA_VERSION" "imageio-ffmpeg==0.8.2" || ende "Home Assistant konnte nicht installiert werden."
  touch programme/fertig-$HA_VERSION
fi

if [ ! -f config/configuration.yaml ]; then
  FFMPEG="$(programme/ha/bin/python -c 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())')"
  touch config/automations.yaml config/scripts.yaml config/scenes.yaml
  cat > config/configuration.yaml <<YAML
# Testaufbau auf dem Mac
frontend:
config:
history:
logbook:
my:
ssdp:
sun:
zeroconf:
ffmpeg:
  ffmpeg_bin: "$FFMPEG"
$NACHRICHTEN
automation: !include automations.yaml
script: !include scripts.yaml
scene: !include scenes.yaml
YAML
fi

# Bei jedem Start die neueste Fassung der App holen. Ohne Internet bleibt die vorhandene.
if curl -fsSL -o "$TMP/app.tar.gz" "https://codeload.github.com/Sikirmy/Smart-home/tar.gz/refs/heads/$BRANCH" ||
   curl -fsSL -o "$TMP/app.tar.gz" "https://codeload.github.com/Sikirmy/Smart-home/tar.gz/refs/heads/main"; then
  mkdir "$TMP/app"
  tar -xzf "$TMP/app.tar.gz" -C "$TMP/app" --strip-components 1
  if [ -f "$TMP/app/app/index.html" ]; then
    rm -rf config/www/smarthome
    mv "$TMP/app/app" config/www/smarthome
  fi
fi
rm -rf programme/cache # wird sonst über 1 GB groß
[ -f config/www/smarthome/index.html ] || ende "Die Smart-Home-App konnte nicht geladen werden."

# Sobald alles bereit ist, die passende Seite öffnen.
(
  BEREIT=""
  for _ in $(seq 300); do
    if curl -sf -o /dev/null --max-time 3 --noproxy '*' "$ADRESSE/auth/authorize"; then BEREIT=1; break; fi
    sleep 2
  done
  [ -n "$BEREIT" ] || exit 0
  # Nach der Einrichtung gibt es diese Auskunft nicht mehr, dann bleibt STAND ohne "done": false.
  STAND="$(curl -s --max-time 5 --noproxy '*' "$ADRESSE/api/onboarding" || true)"
  NAME="$(scutil --get LocalHostName 2>/dev/null || hostname)"
  echo
  echo "Home Assistant läuft."
  echo "  Einrichten und Geräte verbinden:  $ADRESSE"
  echo "  Deine Smart-Home-App:             $ADRESSE/local/smarthome/index.html"
  echo "  Die App auf dem Handy (im WLAN):  http://$NAME.local:$PORT/local/smarthome/index.html"
  echo
  echo "Dieses Fenster offen lassen. Beenden mit ctrl + C."
  if command -v open >/dev/null; then
    case "$STAND" in *'"done":false'*|*'"done": false'*) open "$ADRESSE" ;; *) open "$ADRESSE/local/smarthome/index.html" ;; esac
  fi
) &
MELDER=$!
trap 'kill "$MELDER" 2>/dev/null || true; rm -rf "$TMP"' EXIT

echo "Home Assistant startet. Beim ersten Mal kann das ein paar Minuten dauern."
export PATH="$ORDNER/programme/ha/bin:$ORDNER/programme:$PATH"
ulimit -n 4096 2>/dev/null || true # macOS erlaubt sonst nur 256 offene Dateien
WACH=""
if command -v caffeinate >/dev/null; then WACH="caffeinate -i"; fi # hält den Mac wach, solange er aufgeklappt ist
while true; do
  STATUS=0
  # shellcheck disable=SC2086
  $WACH programme/ha/bin/hass -c config --log-file "$ORDNER/protokoll.log" >/dev/null 2>&1 || STATUS=$?
  [ "$STATUS" -eq 100 ] || break # 100 = Neustart aus Home Assistant heraus
  echo "Home Assistant startet neu."
done
[ "$STATUS" -eq 0 ] || [ "$STATUS" -eq 130 ] || ende "Home Assistant wurde unerwartet beendet (Code $STATUS). Details stehen in $ORDNER/protokoll.log"
echo "Home Assistant ist beendet."
