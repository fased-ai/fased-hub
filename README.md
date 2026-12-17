# Fased Hub

Official community package registry for **Fased App** (`fased-ai/fased-app`).

Every package published in this repository carries a cryptographic Ed25519 signature over its full manifest and payload digest so users can inspect, diff, and install community strategies, indicators, visual task workflows, watchlists, and WEN curves safely.

## Trust Tiers

- **Maintainer-verified**: Author signature plus countersignature from a maintainer key listed in `maintainers.json`.
- **Self-signed**: Valid Ed25519 author signature verified via Trust On First Use (TOFU) without maintainer countersignature.

## Repository Layout

- `index.json`: Verified catalog index synced directly by Fased App (`fased-ai/fased-hub`).
- `maintainers.json`: Pinned Ed25519 public keys for official registry maintainers.
- `packages/scripts/`: FasedScript indicators and strategies.
- `packages/workflows/`: Non-custodial visual task workflows.
- `packages/watchlists/`: Cross-market watchlist packs.
- `packages/curves/`: WEN mining bucket distribution curves.
- `packages/blueprints/`: Overview desk layouts and execution playbooks.
- `packages/skills/`: Non-custodial AI analysis and risk-audit runbooks.

## Verified Starter Catalog (47 Packages)

| Kind | Count | Highlights |
| :--- | :---: | :--- |
| **FasedScript (`packages/scripts/`)** | 17 | HAR-RV Volatility Forecast, Daily 00:00 UTC Vol-Targeted Trend, EMA Pullback Pro, Supertrend ATR, RSI Momentum, Volatility Squeeze Momentum, VWAP Sigma Bands, Orderflow CVD Absorption, Donchian 20/10 Breakout, Keltner ATR, Hull Ribbon, Z-Score Mean Reversion, Ichimoku Flow, OBV Breakout, MFI+CMF Capital Flow, Triple EMA Regime, Volatility-Weighted Smart Dip DCA |
| **Visual Task Workflows (`packages/workflows/`)** | 14 | Multi-Book Daily 00:00 UTC Trend Autopilot, HIP-3 Weekend Reversion, Hyperliquid/Lighter Funding Arb, Spot-Leads-Perp CVD Absorption, Liquidation Cascade Catch, Solana Smart Dip DCA, Tier-1 News to Polymarket Latency Arb, Macro/Geo Lead-Lag, Exploit Circuit Breaker, Listing Orderflow, Macro Blackout Sizer |
| **Desk Blueprints (`packages/blueprints/`)** | 5 | Command Desk Default, Pro Perps & Orderflow Desk, WEN Multi-Wallet Miner Desk, Macro/News & Polymarket Desk, Autonomous Fleet & Risk Control Desk |
| **AI Skills (`packages/skills/`)** | 6 | Orderflow & Footprint Analyst, Perps Risk & Liquidation Auditor, Polymarket UMA Rule Auditor, Tier-1 News Catalyst Triager, Journal MAE/MFE Coach, WEN Multi-Wallet Fleet Monitor |
| **Watchlist Packs (`packages/watchlists/`)** | 3 | Core Crypto & Macro, Solana Ecosystem & LST Leaders, Perp Funding & Momentum Rotators |
| **WEN Mining Curves (`packages/curves/`)** | 2 | Balanced Volatility Curve, Trend-Up Skew Curve |

## Submitting a Package

1. Export a signed package JSON directly from Fased App (**Copy signed JSON** in Strategies or Indicators).
2. Place non-custodial package JSON under `packages/{scripts,workflows,blueprints,skills,watchlists,curves}/<id>.json` and register its entry in `index.json`.
3. Open a pull request. Automated checks verify schema validity, semver ordering, and Ed25519 signatures before maintainer review.
