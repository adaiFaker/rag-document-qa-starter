// eval.js — 评估：node eval.js
// questions.json 条目：{ "q": 问题, "expected_source": 应命中的文档名, "keywords": [答案应包含词] }
const fs = require('fs');
const path = require('path');
const { loadConfig, embed, cosine, loadStore, ROOT } = require('./rag');

(async () => {
  const cfg = loadConfig();
  const store = loadStore();
  if (!store) { console.error('先跑 node ingest.js docs'); process.exit(1); }
  const qs = JSON.parse(fs.readFileSync(path.join(ROOT, 'eval', 'questions.json'), 'utf8'));
  const qvs = await embed(qs.map(x => x.q), cfg);

  let hit = 0, kwHit = 0;
  const rows = [];
  qs.forEach((item, qi) => {
    const ranked = store.chunks.map((c, i) => ({ c, score: cosine(qvs[qi], store.vectors[i]) }))
      .sort((a, b) => b.score - a.score).slice(0, cfg.topK);
    const topSources = ranked.map(r => r.c.source);
    const isHit = item.expected_source ? topSources.includes(item.expected_source) : true;
    // 关键词覆盖：检查 top-1 块文本（mock 模式）；真实模式应查 chat 答案
    const topText = ranked[0].c.text + ranked.map(r => r.c.text).join(' ');
    const kw = (item.keywords || []).filter(k => topText.includes(k));
    const kwOk = (item.keywords || []).length === 0 || kw.length >= Math.ceil((item.keywords || []).length / 2);
    if (isHit) hit++; if (kwOk) kwHit++;
    rows.push({ q: item.q, retrieval: isHit ? 'OK' : 'MISS', kw: `${kw.length}/${(item.keywords || []).length}`, top: topSources[0] });
  });

  const lines = [
    `RAG 评估报告 · ${new Date().toISOString().slice(0, 19)}`,
    `模式: ${cfg.mock ? 'MOCK' : 'REAL'} · 模型: ${store.model} · topK: ${cfg.topK}`,
    `问题数: ${qs.length}`,
    `检索命中 (top-${cfg.topK} 含期望文档): ${hit}/${qs.length} (${Math.round(hit / qs.length * 100)}%)`,
    `关键词覆盖 (≥半数命中): ${kwHit}/${qs.length} (${Math.round(kwHit / qs.length * 100)}%)`,
    `交付阈值参考: 命中率 ≥ 85% 为合格线（Document Starter 报告口径）`,
    '',
    ...rows.map(r => `[${r.retrieval}] kw:${r.kw} | ${r.q} | 命中来源: ${r.top}`),
  ];
  const out = lines.join('\n');
  fs.mkdirSync(path.join(ROOT, 'eval'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'eval', 'report.txt'), out);
  console.log(out);
})();
