# Fased Hub — Verified Strategy, Script & Workflow Catalog

Official maintainer-verified catalog of **500 cryptographically signed packages** for [Fased App](https://github.com/fased-ai/fased-app). Browse all 500 packages live at **[fased.ai/hub](https://fased.ai/hub)**.

## Catalog Breakdown (500 Verified Packages)

| Package Kind | Total | Core (`index.json`) | Expansion Packs | Directory |
| :--- | ---: | ---: | ---: | :--- |
| **Strategy Scripts** (`fasedscript`) | **260** | 120 | +140 | `packages/scripts/` |
| **Visual Workflows** (`task_flow`) | **120** | 60 | +60 | `packages/workflows/` |
| **AI Analyst Skills** (`skill`) | **45** | 25 | +20 | `packages/skills/` |
| **Watchlist Packs** (`watchlist_pack`) | **40** | 20 | +20 | `packages/watchlists/` |
| **Desk Blueprints** (`desk_blueprint`) | **25** | 15 | +10 | `packages/blueprints/` |
| **WEN Mining Curves** (`wen_curve`) | **10** | 10 | — | `packages/curves/` |
| **Total** | **500** | **250** | **+250** | `catalog.json` |

## Sync Inside Fased App (100% Compatible With v0.7.6+)

Fased App enforces a `250`-package per-index safety cap for fast local syncing. All **500 packages** are cleanly partitioned into the default **Core 250** hub plus two optional 1-click Expansion Packs:

| Hub Source | Packages | Sync URL inside Fased App |
| :--- | ---: | :--- |
| **Core Official Hub (Default)** | 250 | `https://github.com/fased-ai/fased-hub` |
| **Pro Strategy Scripts Pack** | +140 | `https://github.com/fased-ai/fased-hub/blob/main/packs/pro-strategies-pack.json` |
| **Pro Workflows, Skills & Desks Pack** | +110 | `https://github.com/fased-ai/fased-hub/blob/main/packs/pro-desks-workflows-pack.json` |

Every package is signed and maintainer-countersigned with Ed25519 (`fased-hub-manifest/3`) and verified locally on sync as well as in CI via `node scripts/verify-hub.mjs`.
