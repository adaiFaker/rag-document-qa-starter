// ingest.js — 灌库：node ingest.js <docsDir>
const fs = require('fs');
const path = require('path');
const { loadConfig, chunkText, embed, saveStore } = require('./rag');

(async () => {
  const docsDir = process.argv[2] || path.join(__dirname, 'docs');
  const cfg = loadConfig();
  const files = fs.readdirSync(docsDir).filter(f => /\.(md|txt)$/i.test(f));
  if (!files.length) { console.error('docs 目录没有 .md/.txt 文件'); process.exit(1); }

  const chunks = [];
  for (const f of files) {
    const text = fs.readFileSync(path.join(docsDir, f), 'utf8');
    chunkText(text).forEach((c, i) => chunks.push({
      id: `${f}#${i}`, source: f, text: c,
    }));
  }
  console.log(`分块：${files.length} 个文件 → ${chunks.length} 块`);
  const vectors = await embed(chunks.map(c => c.text), cfg);
  saveStore({ model: cfg.mock ? 'mock' : cfg.embedModel, dim: vectors[0].length, chunks, vectors });
  console.log(`已存 ${chunks.length} 块 → data/store.json（模式：${cfg.mock ? 'MOCK' : 'REAL'}）`);
})();
