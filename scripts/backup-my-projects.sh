#!/usr/bin/env bash
# Full backup of your private data repo (all files and history). Usage: ./scripts/backup-my-projects.sh <github-username> [repo]
set -euo pipefail
USER_NAME="${1:?GitHub username}"; REPO="${2:-my-projects}"
DEST="$HOME/radar-backups/${REPO}-$(date +%Y-%m-%d).git"
git clone --mirror "https://github.com/${USER_NAME}/${REPO}.git" "$DEST"
echo "Backup saved to $DEST (copy it to a second location such as an external drive)"
