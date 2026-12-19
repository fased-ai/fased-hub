# Fased Hub — Verified Strategy, Script & Workflow Catalog

Official maintainer-verified catalog of **508 cryptographically signed packages** for [Fased App](https://github.com/fased-ai/fased-app). Browse all 508 packages live at **[fased.ai/hub](https://fased.ai/hub)**.

## Catalog Breakdown (508 Verified Packages)

| Package Kind | Total | Core (`index.json`) | Expansion Packs | Directory |
| :--- | ---: | ---: | ---: | :--- |
| **Strategy Scripts** (`fasedscript`) | **266** | 120 | +146 | `packages/scripts/` |
| **Visual Workflows** (`task_flow`) | **122** | 60 | +62 | `packages/workflows/` |
| **AI Analyst Skills** (`skill`) | **45** | 25 | +20 | `packages/skills/` |
| **Watchlist Packs** (`watchlist_pack`) | **40** | 20 | +20 | `packages/watchlists/` |
| **Desk Blueprints** (`desk_blueprint`) | **25** | 15 | +10 | `packages/blueprints/` |
| **WEN Mining Curves** (`wen_curve`) | **10** | 10 | — | `packages/curves/` |
| **Total** | **508** | **250** | **+258** | `catalog.json` |

## Sync Inside Fased App (100% Compatible With v0.7.6+ & Single-URL v0.7.7+)

`v0.7.7+` supports syncing all **508 packages** in a single URL (`catalog.json`, up to `2,000` packages / `8 MiB`), while `v0.7.6` stays 100% compatible via the default **Core 250** hub plus two optional 1-click Expansion Packs:

| Hub Source | Packages | Sync URL inside Fased App |
| :--- | ---: | :--- |
| **Full Catalog (`v0.7.7+` 1-Click)** | 508 | `https://raw.githubusercontent.com/fased-ai/fased-hub/main/catalog.json` |
| **Core Official Hub (Default)** | 250 | `https://github.com/fased-ai/fased-hub` |
| **Pro Strategy Scripts Pack** | +146 | `https://github.com/fased-ai/fased-hub/blob/main/packs/pro-strategies-pack.json` |
| **Pro Workflows, Skills & Desks Pack** | +112 | `https://github.com/fased-ai/fased-hub/blob/main/packs/pro-desks-workflows-pack.json` |

Every package is signed and maintainer-countersigned with Ed25519 (`fased-hub-manifest/3`) and verified locally on sync as well as in CI via `node scripts/verify-hub.mjs`.
