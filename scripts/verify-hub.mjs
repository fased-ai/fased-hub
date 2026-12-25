import assert from "node:assert/strict";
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

const sourceDirs = new Map(Object.entries({
  fasedscript: "scripts", desk_blueprint: "blueprints", skill: "skills",
  watchlist_pack: "watchlists", task_flow: "workflows", wen_curve: "curves",
}));
const taskDomains = new Set(["trading", "monitoring", "news", "notifications", "portfolio", "research", "custom", "mining"]);
const VALID_KINDS = new Set(sourceDirs.keys());
const VALID_NODE_KINDS = new Set(["trigger", "data", "condition", "ai_governor", "action", "notify", "reflect"]);
const VALID_EDGE_CONDS = new Set(["always", "on_success", "on_signal", "on_failure", ""]);
const SEMVER_RE = /^v?\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/;
const ID_RE = /^[a-z0-9][a-z0-9-]{2,63}$/;

function validatePayloadSemantics(id, kind, payload) {
  if (kind === "fasedscript") {
    if (!/\b(plot|signal|strategy)\s*\(/.test(payload)) {
      throw new Error(`${id}: fasedscript must emit at least one plot(), signal(), or strategy()`);
    }
    let parens = 0;
    let braces = 0;
    let inStr = false;
    let quote = "";
    for (let i = 0; i < payload.length; i++) {
      const ch = payload[i];
      if (inStr) {
        if (ch === "\\" && i + 1 < payload.length) { i++; continue; }
        if (ch === quote) inStr = false;
        continue;
      }
      if (ch === '"' || ch === "'") { inStr = true; quote = ch; continue; }
      if (ch === "(") parens++;
      else if (ch === ")") parens--;
      else if (ch === "{") braces++;
      else if (ch === "}") braces--;
      if (parens < 0 || braces < 0) throw new Error(`${id}: unbalanced delimiters in fasedscript`);
    }
    if (inStr || parens !== 0 || braces !== 0) {
      throw new Error(`${id}: unclosed string or delimiter in fasedscript (parens=${parens}, braces=${braces})`);
    }
    return;
  }

  if (kind === "task_flow") {
    const flow = JSON.parse(payload);
    const g = flow?.workflowGraph;
    if (!g || !Array.isArray(g.nodes) || g.nodes.length === 0) {
      throw new Error(`${id}: task_flow missing non-empty workflowGraph.nodes`);
    }
    if (!taskDomains.has(flow.goalDomain)) throw new Error(`${id}: unsupported Task domain`);
    if (!["continuous", "interval", "once", "event", "cron"].includes(flow.scheduleKind)) {
      throw new Error(`${id}: unsupported Task schedule`);
    }
    if (flow.scheduleKind === "cron") {
      const expr = flow.scheduleSpec?.cronExpr;
      const triggers = g.nodes.filter(n => n.kind === "trigger" && n.subtype === "cron");
      if (typeof expr !== "string" || expr.trim().split(/\s+/).length !== 5 ||
          triggers.length !== 1 || triggers[0].config?.cron !== expr ||
          flow.intervalSec || flow.scheduleSpec.intervalSec) {
        throw new Error(`${id}: expected a single matching UTC cronExpr and cron trigger`);
      }
    }
    if (g.nodes.length > 64) throw new Error(`${id}: workflowGraph exceeds 64 nodes`);
    const nodeIds = new Set();
    const adj = new Map();
    const indeg = new Map();
    for (const n of g.nodes) {
      if (!n.id || nodeIds.has(n.id)) throw new Error(`${id}: missing or duplicate node id ${n.id}`);
      if (!VALID_NODE_KINDS.has(String(n.kind || ""))) throw new Error(`${id}: invalid node kind ${n.kind}`);
      nodeIds.add(n.id);
      adj.set(n.id, []);
      indeg.set(n.id, 0);
    }
    for (const e of g.edges || []) {
      if (!nodeIds.has(e.source) || !nodeIds.has(e.target)) {
        throw new Error(`${id}: edge references missing node (${e.source} -> ${e.target})`);
      }
      if (e.source === e.target) throw new Error(`${id}: self-loop edge on ${e.source}`);
      if (!VALID_EDGE_CONDS.has(String(e.condition || ""))) {
        throw new Error(`${id}: invalid edge condition ${e.condition}`);
      }
      adj.get(e.source).push(e.target);
      indeg.set(e.target, (indeg.get(e.target) || 0) + 1);
    }
    // Kahn topological cycle check
    const queue = [];
    for (const [nid, d] of indeg.entries()) if (d === 0) queue.push(nid);
    let visited = 0;
    while (queue.length) {
      const cur = queue.shift();
      visited++;
      for (const nxt of adj.get(cur) || []) {
        const nd = indeg.get(nxt) - 1;
        indeg.set(nxt, nd);
        if (nd === 0) queue.push(nxt);
      }
    }
    if (visited !== nodeIds.size) {
      throw new Error(`${id}: workflowGraph contains a cycle`);
    }
    return;
  }

  if (kind === "wen_curve") {
    const curve = JSON.parse(payload);
    const w = curve?.weights;
    if (!Array.isArray(w) || w.length !== 5) {
      throw new Error(`${id}: wen_curve must define exactly 5 weights (A-E)`);
    }
    let sum = 0;
    for (const v of w) {
      if (!Number.isInteger(v) || v < 0 || v > 100) {
        throw new Error(`${id}: wen_curve weight must be integer 0..100, got ${v}`);
      }
      sum += v;
    }
    if (sum !== 100) throw new Error(`${id}: wen_curve weights sum to ${sum}, expected 100`);
    return;
  }

  if (kind === "watchlist_pack") {
    const wl = JSON.parse(payload);
    const hasSyms = Array.isArray(wl?.symbols) && wl.symbols.length > 0;
    const hasItems = Array.isArray(wl?.items) && wl.items.length > 0;
    if (!hasSyms && !hasItems) throw new Error(`${id}: watchlist_pack must contain symbols or items`);
    return;
  }

  if (kind === "desk_blueprint") {
    const bp = JSON.parse(payload);
    if (!["entry", "exit", "risk", "skeptic", "macro", "quant"].includes(bp?.category)) {
      throw new Error(`${id}: blueprint needs a Desk lesson category inside the payload`);
    }
    if (!String(bp?.rule || "").trim()) throw new Error(`${id}: desk_blueprint missing rule`);
    if (!Array.isArray(bp?.panes) || bp.panes.length === 0) throw new Error(`${id}: desk_blueprint missing panes`);
    return;
  }

  if (kind === "skill") {
    if (payload.trim().length < 40) throw new Error(`${id}: skill payload too short`);
  }
}

function verifyIndexFile(relPath, { maxPackages, maxBytes, globalNames } = {}) {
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

    const nameKey = String(pkg.name || "").trim().toLowerCase();
    if (!nameKey) throw new Error(`${relPath}: missing name on ${id}`);
    if (globalNames) {
      if (globalNames.has(nameKey) && globalNames.get(nameKey) !== id) {
        throw new Error(`${relPath}: duplicate package name "${pkg.name}" on ${globalNames.get(nameKey)} and ${id}`);
      }
      globalNames.set(nameKey, id);
    }

    const kind = String(pkg.kind || "").toLowerCase().trim();
    if (!VALID_KINDS.has(kind)) throw new Error(`${relPath}: unsupported kind ${kind} on ${id}`);
    if (!SEMVER_RE.test(String(pkg.version || "").trim())) throw new Error(`${relPath}: invalid semver on ${id}`);
    const { packId, ...record } = pkg;
    const file = path.join(root, "packages", sourceDirs.get(kind), id + ".json");
    assert.deepStrictEqual(record, JSON.parse(fs.readFileSync(file, "utf8")),
      `${relPath}: ${id} differs from its source package`);
    const payload = String(pkg.payload || "");
    if (!payload || Buffer.byteLength(payload, "utf8") > 256 * 1024) throw new Error(`${relPath}: invalid payload size on ${id}`);

    validatePayloadSemantics(id, kind, payload);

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
    if (!pkg.maintainerPubKeyHex || !pkg.maintainerSignatureHex) {
      throw new Error(`${relPath}: missing maintainer countersignature for ${id}`);
    }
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
  console.log(`VERIFIED ${relPath}: ${doc.packages.length} packages (${(bytes / 1024).toFixed(1)} KiB) [sig+AST+DAG+curves]`);
  return { ids: seenIds, doc };
}

const MAX_APP_PACKAGES = 250;
const MAX_APP_BYTES = 2 * 1024 * 1024;
const globalNames = new Map();
const { ids: coreIds, doc: index } = verifyIndexFile("index.json", { maxPackages: MAX_APP_PACKAGES, maxBytes: MAX_APP_BYTES, globalNames });
const packIds = new Map([...coreIds].map(id => [id, "core"]));
const counts = new Map([["core", coreIds.size]]);
function checkLabel(doc, count) {
  const label = doc.name?.match(/\(\+?(?:Core )?(\d+)(?: Scripts| Packages)?\)$/);
  if (!label || Number(label[1]) !== count) {
    throw new Error(`${doc.name}: expected label count ${count}`);
  }
}
function checkCounts(entries, expected, labels) {
  const remaining = new Map(expected);
  for (const entry of entries) {
    if (!remaining.has(entry.id) || remaining.get(entry.id) !== entry.count) {
      throw new Error(`${entry.id}: expected ${remaining.get(entry.id)}, got ${entry.count}`);
    }
    if (labels) checkLabel(entry, entry.count);
    remaining.delete(entry.id);
  }
  if (remaining.size) throw new Error(`Missing packs: ${[...remaining.keys()]}`);
}
checkLabel(index, coreIds.size);
const packsDir = path.join(root, "packs");
if (fs.existsSync(packsDir)) {
  for (const file of fs.readdirSync(packsDir).filter((f) => f.endsWith(".json")).sort()) {
    const { ids, doc } = verifyIndexFile(path.join("packs", file), { maxPackages: MAX_APP_PACKAGES, maxBytes: MAX_APP_BYTES, globalNames });
    checkLabel(doc, ids.size);
    const packId = path.basename(file, ".json");
    counts.set(packId, ids.size);
    for (const id of ids) {
      if (packIds.has(id)) throw new Error(`Duplicate id across shards: ${id}`);
      packIds.set(id, packId);
    }
  }
}
// The one-click catalog must fit the app's GitHub sync and index limits.
const { ids: catIds, doc: catalog } = verifyIndexFile("catalog.json", {
  maxPackages: 2000, maxBytes: 8 * 1024 * 1024, globalNames,
});
checkLabel(catalog, catIds.size);
checkCounts(catalog.packs, counts, false);
for (const { id, packId } of catalog.packages) {
  if (!packIds.has(id) || packIds.get(id) !== packId) throw new Error(`Incorrect catalog pack for ${id}`);
}
if (catIds.size !== packIds.size) {
  throw new Error(`catalog.json count (${catIds.size}) != sharded union (${packIds.size})`);
}
counts.delete("core");
checkCounts(index.expansionPacks, counts, true);
if (index.totalCatalogPackages !== packIds.size) throw new Error(`Expected totalCatalogPackages ${packIds.size}`);
console.log(`All ${packIds.size} unique signed packages verified (signatures + script syntax + DAG acyclicity + WEN weights + unique names).`);
