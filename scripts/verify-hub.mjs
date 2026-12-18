import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const maintDoc = JSON.parse(fs.readFileSync(path.join(root, "maintainers.json"), "utf8"));
const pinnedKeys = new Set((maintDoc.maintainers || []).map((m) => String(m.pubKeyHex || "").toLowerCase()));
const ED25519_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");

function verifyEd25519(pubHex, messageBuf, sigHex) {
  const pubBytes = Buffer.from(String(pubHex || "").trim(), "hex");
  const sigBytes = Buffer.from(String(sigHex || "").trim(), "hex");
  if (pubBytes.length !== 32 || sigBytes.length !== 64) return false;
  const keyObj = crypto.createPublicKey({
    key: Buffer.concat([ED25519_SPKI_PREFIX, pubBytes]),
    format: "der",
    type: "spki",
  });
  return crypto.verify(null, messageBuf, keyObj, sigBytes);
}

const VALID_KINDS = new Set(["fasedscript", "desk_blueprint", "skill", "watchlist_pack", "task_flow", "wen_curve"]);
const SEMVER_RE = /^v?\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/;
const ID_RE = /^[a-z0-9][a-z0-9-]{2,63}$/;

function verifyIndexFile(relPath, { maxPackages, maxBytes } = {}) {
  const fullPath = path.join(root, relPath);
  const raw = fs.readFileSync(fullPath, "utf8");
  const bytes = Buffer.byteLength(raw, "utf8");
  if (maxBytes && bytes > maxBytes) {
    throw new Error(`${relPath} exceeds byte cap: ${bytes} > ${maxBytes}`);
  }
  const doc = JSON.parse(raw);
  if (doc.schema !== "fased-hub-index/2") {
    throw new Error(`${relPath}: unexpected schema ${doc.schema}`);
  }
  if (!Array.isArray(doc.packages) || doc.packages.length === 0) {
    throw new Error(`${relPath}: must contain at least one package`);
  }
  if (maxPackages && doc.packages.length > maxPackages) {
    throw new Error(`${relPath}: exceeds maxPackages limit (${doc.packages.length} > ${maxPackages})`);
  }
  const seenIds = new Set();
  for (const pkg of doc.packages) {
    const id = String(pkg.id || "").toLowerCase().trim();
    if (!ID_RE.test(id)) throw new Error(`${relPath}: invalid id ${pkg.id}`);
    if (seenIds.has(id)) throw new Error(`${relPath}: duplicate id ${id}`);
    seenIds.add(id);
    const kind = String(pkg.kind || "").toLowerCase().trim();
    if (!VALID_KINDS.has(kind)) throw new Error(`${relPath}: unsupported kind ${kind} on ${id}`);
    if (!SEMVER_RE.test(String(pkg.version || "").trim())) throw new Error(`${relPath}: invalid semver on ${id}`);
    const payload = String(pkg.payload || "");
    if (!payload || Buffer.byteLength(payload, "utf8") > 256 * 1024) throw new Error(`${relPath}: invalid payload size on ${id}`);
    const payloadSha256 = crypto.createHash("sha256").update(payload, "utf8").digest("hex");
    const usd = Number(pkg.priceMonthlyUsd || 0);
    const fcod = Number(pkg.priceMonthlyFcod || 0);
    let platformFeePct = Number(pkg.platformFeePct || 0);
    if ((usd > 0 || fcod > 0) && (platformFeePct < 10 || platformFeePct > 20)) platformFeePct = 15;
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
      throw new Error(`${relPath}: author Ed25519 signature failed for ${id}`);
    }
    if (pkg.maintainerPubKeyHex || pkg.maintainerSignatureHex) {
      const mPub = String(pkg.maintainerPubKeyHex || "").toLowerCase().trim();
      if (!pinnedKeys.has(mPub)) throw new Error(`${relPath}: unpinned maintainer key on ${id}`);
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
        throw new Error(`${relPath}: maintainer countersignature failed for ${id}`);
      }
    }
  }
  console.log(`VERIFIED ${relPath}: ${doc.packages.length} packages (${(bytes / 1024).toFixed(1)} KiB)`);
  return seenIds;
}

const MAX_APP_PACKAGES = 250;
const MAX_APP_BYTES = 2 * 1024 * 1024;
const coreIds = verifyIndexFile("index.json", { maxPackages: MAX_APP_PACKAGES, maxBytes: MAX_APP_BYTES });
const packIds = new Set(coreIds);
const packsDir = path.join(root, "packs");
if (fs.existsSync(packsDir)) {
  for (const file of fs.readdirSync(packsDir).filter((f) => f.endsWith(".json")).sort()) {
    const ids = verifyIndexFile(path.join("packs", file), { maxPackages: MAX_APP_PACKAGES, maxBytes: MAX_APP_BYTES });
    for (const id of ids) {
      if (packIds.has(id)) throw new Error(`Duplicate id across shards: ${id}`);
      packIds.add(id);
    }
  }
}
if (fs.existsSync(path.join(root, "catalog.json"))) {
  const catIds = verifyIndexFile("catalog.json");
  if (catIds.size !== packIds.size) {
    throw new Error(`catalog.json count (${catIds.size}) != sharded union (${packIds.size})`);
  }
}
console.log(`All ${packIds.size} unique signed packages verified across index.json, packs/, and catalog.json.`);
