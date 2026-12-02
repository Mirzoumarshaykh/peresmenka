#!/bin/bash
# Устанавливает Пересменку как фоновый сервис macOS:
# запускается при входе в систему, перезапускается при сбое и не даёт Маку уснуть.
# Запуск:  bash install.sh
set -e

SRC="$(cd "$(dirname "$0")" && pwd)"
PORT="${PORT:-3000}"
LABEL="com.peresmenka.server"

# macOS не пускает фоновые программы в Desktop / Documents / Downloads — переносим папку в домашнюю.
case "$SRC" in
  "$HOME/Desktop"*|"$HOME/Documents"*|"$HOME/Downloads"*)
    DEST="$HOME/peresmenka"
    if [ -e "$DEST" ] && [ "$DEST" != "$SRC" ]; then
      echo "Папка $DEST уже существует. Обновляю в ней программу, данные (data/) не трогаю."
      cp -R "$SRC/server.js" "$SRC/public" "$SRC/install.sh" "$SRC/uninstall.sh" "$SRC/README.md" "$DEST/"
    else
      echo "Переношу программу в $DEST (macOS не даёт фоновым сервисам работать из Рабочего стола, Документов и Загрузок)."
      cp -R "$SRC" "$DEST"
    fi
    exec bash "$DEST/install.sh"
    ;;
esac
DIR="$SRC"

NODE="$(command -v node || true)"
if [ -z "$NODE" ]; then
  for p in /opt/homebrew/bin/node /usr/local/bin/node; do [ -x "$p" ] && NODE="$p" && break; done
fi
if [ -z "$NODE" ]; then
  echo "Node.js не найден."
  echo "Скачайте установщик LTS (файл .pkg) с https://nodejs.org, установите и запустите этот скрипт ещё раз."
  exit 1
fi
MAJOR="$("$NODE" -p 'process.versions.node.split(".")[0]')"
if [ "$MAJOR" -lt 18 ]; then
  echo "Нужен Node.js 18 или новее, сейчас $("$NODE" -v). Обновите с https://nodejs.org"
  exit 1
fi

mkdir -p "$DIR/logs" "$DIR/data" "$HOME/Library/LaunchAgents"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
cat > "$PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key>
  <array>
    <string>/usr/bin/caffeinate</string>
    <string>-is</string>
    <string>$NODE</string>
    <string>$DIR/server.js</string>
  </array>
  <key>WorkingDirectory</key><string>$DIR</string>
  <key>EnvironmentVariables</key>
  <dict><key>PORT</key><string>$PORT</string></dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>$DIR/logs/server.log</string>
  <key>StandardErrorPath</key><string>$DIR/logs/server.log</string>
</dict>
</plist>
EOF

launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"
sleep 2

echo
if curl -fsS -o /dev/null "http://localhost:$PORT/"; then
  echo "Готово: Пересменка работает и будет запускаться сама."
else
  echo "Сервис установлен, но страница пока не отвечает. Посмотрите журнал: $DIR/logs/server.log"
fi
echo "Папка программы: $DIR"
echo "На этом Маке:    http://localhost:$PORT"

TS="$(command -v tailscale || true)"
[ -z "$TS" ] && [ -x /Applications/Tailscale.app/Contents/MacOS/Tailscale ] && TS=/Applications/Tailscale.app/Contents/MacOS/Tailscale
if [ -n "$TS" ]; then
  TSIP="$("$TS" ip -4 2>/dev/null | head -n1 || true)"
  [ -n "$TSIP" ] && echo "Для ребят (Tailscale): http://$TSIP:$PORT"
else
  echo "Tailscale не найден — ребята пока не смогут зайти из дома. См. README.md, шаг 3."
fi

if [ -f "$DIR/data/owner-code.txt" ]; then
  echo
  cat "$DIR/data/owner-code.txt"
fi
