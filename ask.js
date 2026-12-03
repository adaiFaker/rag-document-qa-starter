// ask.js — 问答：node ask.js "问题"
const { loadConfig, embed, cosine, loadStore } = require('./rag');

(async () => {
  const q = process.argv[2];
  if (!q) { console.error('用法: node ask.js "问题"'); process.exit(1); }
  const cfg = loadConfig();
  const store = loadStore();
  if (!store) { console.error('先跑 node ingest.js docs'); process.exit(1); }

  const [qv] = await embed([q], cfg);
  const ranked = store.chunks.map((c, i) => ({ c, score: cosine(qv, store.vectors[i]) }))
    .sort((a, b) => b.score - a.score).slice(0, cfg.topK);

  console.log(`问题：${q}\n`);
  if (cfg.mock) {
    console.log('【MOCK 模式】检索结果（真实模式会再经 chat 模型合成带引用的答案）：\n');
  }
  ranked.forEach((r, i) => {
    console.log(`[${i + 1}] ${r.c.source} · 相似度 ${r.score.toFixed(3)} · id ${r.c.id}`);
    console.log('    ' + r.c.text.replace(/\n/g, ' ').slice(0, 120) + (r.c.text.length > 120 ? '…' : ''));
  });

  if (!cfg.mock) {
    const context = ranked.map((r, i) => `[${i + 1}] (${r.c.id})\n${r.c.text}`).join('\n\n');
    const r = await fetch(cfg.baseUrl.replace(/\/$/, '') + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey}` },
      body: JSON.stringify({
        model: cfg.chatModel, temperature: 0,
        messages: [
          { role: 'system', content: '只依据给定资料回答；每条论断后标注资料编号 [n]；资料没有就答"资料中未提及"。' },
          { role: 'user', content: `资料：\n${context}\n\n问题：${q}` },
        ],
      }),
    });
    if (!r.ok) throw new Error(`chat ${r.status}`);
    const j = await r.json();
    console.log(`\n答案：${j.choices[0].message.content}`);
  }
})();
