#!/bin/bash
# Останавливает Пересменку и убирает её из автозапуска. Данные (папка data/) остаются на месте.
LABEL="com.peresmenka.server"
launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
rm -f "$HOME/Library/LaunchAgents/$LABEL.plist"
echo "Пересменка остановлена и убрана из автозапуска. Данные в папке data/ сохранены."
