# Brain Puzzle

A web-based brain training game with seven mini-puzzles, sound effects, a daily challenge, and 2-player hot-seat multiplayer.

## Games

| Puzzle | Description |
|--------|-------------|
| **Memory Tiles** | Simon-style pattern recall |
| **Quick Math** | Timed arithmetic (+, −, ×) |
| **Odd One Out** | Spot the mismatched tile |
| **Tap Order** | Tap numbers 1→N in sequence |
| **Word Scramble** | Unscramble the letters |
| **Color Match** | Stroop test — tap ink color, not word meaning |
| **Reaction** | Tap when the circle turns green |

## Features

- **Sound effects** — synthesized via Web Audio (toggle with 🔊 in the header)
- **Daily Challenge** — 5 seeded puzzles per day, same for everyone; tracks daily best & streak
- **Multiplayer Battle** — 2-player hot-seat, 5 rounds, alternating turns on identical puzzles
- **Share results** — copy battle outcome to clipboard
- **Persistent scores** — saved in browser local storage

## Play on the go (mobile + offline)

Brain Puzzle is a **Progressive Web App (PWA)** — install it to your phone and play offline.

### Option 1: Install on your phone (recommended)

1. Double-click **`start-server.bat`** on your PC (or run `python -m http.server 8080` in this folder).
2. On your phone (same Wi‑Fi), open `http://YOUR-PC-IP:8080` (find your IP with `ipconfig` on Windows).
3. **Android (Chrome):** tap **Install** when prompted, or Menu → *Install app*.
4. **iPhone (Safari):** tap **Share** → **Add to Home Screen**.

The app caches itself and works **offline** after the first load.

### Option 2: Desktop only

Open `index.html` in your browser, or run:

```bash
python -m http.server 8080
```

Then visit `http://localhost:8080`.

> **Note:** Opening `index.html` directly (`file://`) works on desktop but won't enable install/offline. Use a local server for mobile.

## GitHub Pages (play anywhere)

### One-click deploy

1. Double-click **`deploy-github.bat`**
2. Log in to GitHub when prompted (browser opens)
3. Wait ~1–2 minutes for the workflow to finish

Your game will be live at:

**https://Daniels-EL.github.io/brain-puzzle/**

### Manual deploy

```bash
gh auth login
git remote add origin https://github.com/Daniels-EL/brain-puzzle.git
gh repo create brain-puzzle --public --source=. --remote=origin --push
gh api -X PUT repos/Daniels-EL/brain-puzzle/pages -f build_type=workflow
```

The workflow in `.github/workflows/deploy.yml` publishes automatically on every push to `main`.
