import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const indexPath = path.join(root, "index.json");
const maintainersPath = path.join(root, "maintainers.json");

const indexDoc = JSON.parse(fs.readFileSync(indexPath, "utf8"));
const maintDoc = JSON.parse(fs.readFileSync(maintainersPath, "utf8"));

if (indexDoc.schema !== "fased-hub-index/2") {
  throw new Error(`Unexpected index schema: ${indexDoc.schema}`);
}
if (!Array.isArray(indexDoc.packages) || indexDoc.packages.length === 0) {
  throw new Error("index.json must contain at least one package");
}

const pinnedKeys = new Set(
  (maintDoc.maintainers || []).map((m) => String(m.pubKeyHex || "").toLowerCase()),
);

// Ed25519 SPKI DER header (RFC 8410) + 32-byte raw public key
const ED25519_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");

function verifyEd25519(pubHex, messageBuf, sigHex) {
  const pubBytes = Buffer.from(String(pubHex || "").trim(), "hex");
  const sigBytes = Buffer.from(String(sigHex || "").trim(), "hex");
  if (pubBytes.length !== 32 || sigBytes.length !== 64) {
    return false;
  }
  const keyObj = crypto.createPublicKey({
    key: Buffer.concat([ED25519_SPKI_PREFIX, pubBytes]),
    format: "der",
    type: "spki",
  });
  return crypto.verify(null, messageBuf, keyObj, sigBytes);
}

const VALID_KINDS = new Set([
  "fasedscript",
  "desk_blueprint",
  "skill",
  "watchlist_pack",
  "task_flow",
  "wen_curve",
]);
const SEMVER_RE = /^v?\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/;
const ID_RE = /^[a-z0-9][a-z0-9-]{2,63}$/;
const seenIds = new Set();

for (const pkg of indexDoc.packages) {
  const id = String(pkg.id || "").toLowerCase().trim();
  if (!ID_RE.test(id)) throw new Error(`Invalid package id: ${pkg.id}`);
  if (seenIds.has(id)) throw new Error(`Duplicate package id: ${id}`);
  seenIds.add(id);

  const kind = String(pkg.kind || "").toLowerCase().trim();
  if (!VALID_KINDS.has(kind)) throw new Error(`Unsupported kind for ${id}: ${kind}`);
  if (!SEMVER_RE.test(String(pkg.version || "").trim())) {
    throw new Error(`Invalid semver for ${id}: ${pkg.version}`);
  }
  const payload = String(pkg.payload || "");
  if (!payload || Buffer.byteLength(payload, "utf8") > 256 * 1024) {
    throw new Error(`Invalid payload size for ${id}`);
  }
  const payloadSha256 = crypto.createHash("sha256").update(payload, "utf8").digest("hex");
  const usd = Number(pkg.priceMonthlyUsd || 0);
  const fcod = Number(pkg.priceMonthlyFcod || 0);
  let platformFeePct = Number(pkg.platformFeePct || 0);
  if ((usd > 0 || fcod > 0) && (platformFeePct < 10 || platformFeePct > 20)) {
    platformFeePct = 15;
  }
  const canonical = JSON.stringify({
    schema: "fased-hub-manifest/3",
    id,
    kind,
    version: String(pkg.version).trim(),
    name: String(pkg.name || "").trim(),
    authorName: String(pkg.authorName || "").trim().slice(0, 64),
    authorPubKeyHex: String(pkg.authorPubKeyHex || "").toLowerCase().trim(),
    description: String(pkg.description || "").trim().slice(0, 280),
    category: String(pkg.category || "").toLowerCase().trim().slice(0, 32),
    priceMonthlyUsd: usd.toFixed(6),
    priceMonthlyFcod: fcod.toFixed(6),
    platformFeePct,
    verified4Gate: Boolean(pkg.verified4Gate),
    satBondAmount: Math.max(0, Number(pkg.amountSat || 0)),
    satBondStatus: "deferred_wen_hold",
    payloadSha256,
  });

  if (!verifyEd25519(pkg.authorPubKeyHex, Buffer.from(canonical, "utf8"), pkg.signatureHex)) {
    throw new Error(`Author Ed25519 signature verification failed for ${id}`);
  }

  if (pkg.maintainerPubKeyHex || pkg.maintainerSignatureHex) {
    const mPub = String(pkg.maintainerPubKeyHex || "").toLowerCase().trim();
    if (!pinnedKeys.has(mPub)) {
      throw new Error(`Unpinned maintainer key on ${id}: ${mPub}`);
    }
    const manifestSha256 = crypto.createHash("sha256").update(canonical, "utf8").digest("hex");
    const approval = JSON.stringify({
      schema: "fased-hub-maintainer-approval/1",
      id,
      version: String(pkg.version).trim(),
      authorPubKeyHex: String(pkg.authorPubKeyHex || "").toLowerCase().trim(),
      signatureHex: String(pkg.signatureHex || "").toLowerCase().trim(),
      manifestSha256,
    });
    if (!verifyEd25519(mPub, Buffer.from(approval, "utf8"), pkg.maintainerSignatureHex)) {
      throw new Error(`Maintainer countersignature failed for ${id}`);
    }
  }
  console.log(`VERIFIED ${id}@${pkg.version} (${kind})`);
}
console.log(`All ${indexDoc.packages.length} packages verified.`);
