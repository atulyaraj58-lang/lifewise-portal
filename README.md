# LIFEWISE Unified Portal — App + 3D Game + Subscriptions

One self-contained platform serving:
- `/` — Unified Portal Website, Install Guide (Android, iPhone, Windows, Mac), Subscriptions & Owner Dashboard
- `/app/` — **LIFEWISE INDIA** (17-pillar life education web app & PWA)
- `/game/` — **LIFE — THE REAL WORLD** (3D open-world life simulation game & PWA)
- `/arcade/` — **BlockCity 3D Arcade** (3D voxel multiplayer Hub City, Sandbox, Spleef, TNT Bomb Tag, Color Drop + `/arcade/download`)
- `/robots.txt` & `/sitemap.xml` — Search-engine indexing endpoints

## Run Locally (Zero Dependencies)

```bash
cd lifewise-portal
python3 server.py
```

Open **http://127.0.0.1:8000**:
- Portal Website: `http://127.0.0.1:8000/`
- LIFEWISE INDIA App: `http://127.0.0.1:8000/app/`
- LIFE — THE REAL WORLD Game: `http://127.0.0.1:8000/game/`
- BlockCity 3D Multiplayer Arcade: `http://127.0.0.1:8000/arcade/` (APK page: `/arcade/download`)

## Default Accounts
- **Demo Learner:** `learner@lifewiseindia.in` / `LifewiseDemo#2026`
- **Owner / Admin:** `admin@lifewiseindia.in` / `LifewiseAdmin#2026`

## Automated Tests

```bash
python3 -m unittest discover -s tests -v
```

See [DEPLOYMENT_CHECKLIST.md](./DEPLOYMENT_CHECKLIST.md) for the exact step-by-step free publishing, bank payout, and Google Search Console instructions.
