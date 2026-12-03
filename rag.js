// rag.js — 共用库：配置 / 分块 / 嵌入（OpenAI 兼容 + mock）/ 余弦 / 存储
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const loadConfig = () => {
  const p = path.join(ROOT, 'config.json');
  if (!fs.existsSync(p)) throw new Error('先复制 config.example.json 为 config.json');
  return JSON.parse(fs.readFileSync(p, 'utf8'));
};

// ---- 分块：按段落优先，超长再硬切 ----
function chunkText(text, maxLen = 500) {
  const paras = text.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
  const chunks = [];
  let cur = '';
  for (const p of paras) {
    if ((cur + '\n\n' + p).length <= maxLen) { cur = cur ? cur + '\n\n' + p : p; }
    else {
      if (cur) chunks.push(cur);
      if (p.length <= maxLen) cur = p;
      else { for (let i = 0; i < p.length; i += maxLen) chunks.push(p.slice(i, i + maxLen)); cur = ''; }
    }
  }
  if (cur) chunks.push(cur);
  return chunks;
}

// ---- 嵌入：mock=确定性词袋哈希（256 维）；真实=OpenAI 兼容 /embeddings ----
const DIM = 256;
function mockEmbed(text) {
  const v = new Array(DIM).fill(0);
  const lower = text.toLowerCase();
  // ASCII 按词切；CJK 逐字切（简易中文兼容）
  const words = [...(lower.match(/[a-z0-9]+/g) || []), ...(lower.match(/[\u4e00-\u9fff]/g) || [])];
  const hash = (w) => { let h = 0; for (let i = 0; i < w.length; i++) h = (h * 31 + w.charCodeAt(i)) >>> 0; return h; };
  for (const w of words) v[hash(w) % DIM] += 1;
  const n = Math.sqrt(v.reduce((s, x) => s + x * x, 0)) || 1;
  return v.map(x => x / n);
}

async function realEmbed(texts, cfg) {
  const r = await fetch(cfg.baseUrl.replace(/\/$/, '') + '/embeddings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey}` },
    body: JSON.stringify({ model: cfg.embedModel, input: texts }),
  });
  if (!r.ok) throw new Error(`embeddings ${r.status}: ${await r.text()}`);
  const j = await r.json();
  return j.data.map(d => d.embedding);
}

async function embed(texts, cfg) {
  return cfg.mock ? texts.map(mockEmbed) : await realEmbed(texts, cfg);
}

// ---- 余弦 ----
function cosine(a, b) {
  let s = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { s += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return s / (Math.sqrt(na) * Math.sqrt(nb) || 1);
}

// ---- 存储 ----
const STORE = path.join(ROOT, 'data', 'store.json');
function loadStore() {
  if (!fs.existsSync(STORE)) return null;
  return JSON.parse(fs.readFileSync(STORE, 'utf8'));
}
function saveStore(store) {
  fs.mkdirSync(path.dirname(STORE), { recursive: true });
  fs.writeFileSync(STORE, JSON.stringify(store));
}

module.exports = { loadConfig, chunkText, embed, cosine, loadStore, saveStore, ROOT };
