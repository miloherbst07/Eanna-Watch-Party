#!/bin/zsh
# Copy the control panel + overlay pages from the Watch Party folder into this site repo, then push.
set -e
SRC="/Users/milosfolder/Documents/Eanna 2026:27/Eanna Watch Party"
cd ${0:A:h}
cp "$SRC"/{control.html,shared.js,sync.js,overlay.html,overlay-break.html,starting-soon.html,be-right-back.html} .
mkdir -p v2 && rsync -a --delete --exclude '*.pre-purple' --exclude '*.md' --exclude 'All 3D logos.jpg' "$SRC/v2/" v2/
git add -A && (git diff --cached --quiet || git commit -qm "Sync from Watch Party folder $(date +%F)

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>") && git push -q 2>/dev/null || true
