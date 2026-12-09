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

## Submitting a Package

1. Export a signed package JSON directly from Fased App (**Copy signed JSON** in Strategies or Indicators).
2. Place non-custodial package JSON under `packages/{scripts,workflows,watchlists,curves}/<id>.json` and register its entry in `index.json`.
3. Open a pull request. Automated checks verify schema validity, semver ordering, and Ed25519 signatures before maintainer review.
