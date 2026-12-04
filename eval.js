// eval.js — 评估：node eval.js
// questions.json 条目：
//   { "q": 问题, "expected_source": 应命中的文档名, "keywords": [答案应包含词] }
//   { "q": 问题, "expect_none": true }   ← 语料里没有答案，测「拒答」：top-1 相似度应低于 minScore
const fs = require('fs');
const path = require('path');
const { loadConfig, embed, cosine, loadStore, ROOT } = require('./rag');

const median = arr => {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

(async () => {
  const cfg = loadConfig();
  const store = loadStore();
  if (!store) { console.error('先跑 node ingest.js docs'); process.exit(1); }
  const qs = JSON.parse(fs.readFileSync(path.join(ROOT, 'eval', 'questions.json'), 'utf8'));
  const qvs = await embed(qs.map(x => x.q), cfg);
  const minScore = typeof cfg.minScore === 'number' ? cfg.minScore : 0.5;

  let hit = 0, kwHit = 0, ansTotal = 0, noneTotal = 0, noneOk = 0, top1 = 0;
  const rows = [], misses = [], ansScores = [], noneScores = [];
  qs.forEach((item, qi) => {
    const ranked = store.chunks.map((c, i) => ({ c, score: cosine(qvs[qi], store.vectors[i]) }))
      .sort((a, b) => b.score - a.score).slice(0, cfg.topK);
    const topSources = ranked.map(r => r.c.source);
    const topScore = ranked[0].score;

    if (item.expect_none) {
      noneTotal++;
      noneScores.push(topScore);
      const ok = topScore < minScore;
      if (ok) noneOk++;
      rows.push(`[${ok ? 'OK' : 'FAIL'}] 拒答 | ${item.q} | top1=${topScore.toFixed(3)} | 误命中: ${topSources[0]}`);
      if (!ok) misses.push(`拒答失败: ${item.q} (top1=${topScore.toFixed(3)}, ${topSources[0]})`);
      return;
    }

    ansTotal++;
    ansScores.push(topScore);
    const isHit = item.expected_source ? topSources.includes(item.expected_source) : true;
    const isTop1 = item.expected_source ? topSources[0] === item.expected_source : true;
    if (isTop1) top1++;
    const topText = ranked.map(r => r.c.text).join(' ');
    const kws = item.keywords || [];
    const kw = kws.filter(k => topText.includes(k));
    const kwOk = kws.length === 0 || kw.length >= Math.ceil(kws.length / 2);
    if (isHit) hit++;
    if (kwOk) kwHit++;
    rows.push(`[${isHit ? 'OK' : 'MISS'}] kw:${kw.length}/${kws.length} | ${item.q} | top1=${topScore.toFixed(3)} | 命中来源: ${topSources[0]}`);
    if (!isHit) misses.push(`检索未命中: ${item.q} → 期望 ${item.expected_source}，实际 ${topSources.slice(0, 3).join(', ')}`);
    else if (!kwOk) misses.push(`关键词缺失: ${item.q} → ${kw.length}/${kws.length}`);
  });

  // 阈值扫描：用数据定拒答阈值，而不是拍脑袋
  const sweep = [];
  for (let t = 0.40; t <= 0.801; t += 0.05) {
    const refusalOk = noneScores.filter(s => s < t).length;
    const falseRefuse = ansScores.filter(s => s < t).length;
    sweep.push({ t: Number(t.toFixed(2)), refusalOk, falseRefuse });
  }
  const best = sweep.filter(s => s.falseRefuse === 0).pop() || sweep[0];
  const overlap = Math.min(...ansScores) <= Math.max(...noneScores);
  const separable = sweep.some(s => s.refusalOk === noneTotal && s.falseRefuse === 0);

  const pct = (a, b) => `${a}/${b} (${Math.round(a / b * 100)}%)`;
  const range = arr => arr.length ? `min ${Math.min(...arr).toFixed(3)} / 中位 ${median(arr).toFixed(3)} / max ${Math.max(...arr).toFixed(3)}` : 'n/a';
  const lines = [
    `RAG 评估报告 · ${new Date().toISOString().slice(0, 19)}`,
    `模式: ${cfg.mock ? 'MOCK' : 'REAL'} · 模型: ${store.model} · topK: ${cfg.topK} · 拒答阈值 minScore: ${minScore}`,
    `语料: ${store.chunks.length} 个分块 / ${new Set(store.chunks.map(c => c.source)).size} 份文档`,
    '',
    `有答案问题: ${ansTotal}`,
    `检索命中 (top-${cfg.topK} 含期望文档): ${pct(hit, ansTotal)}`,
    `top-1 精确命中 (首选即正确文档): ${pct(top1, ansTotal)}`,
    `关键词覆盖 (≥半数命中): ${pct(kwHit, ansTotal)}`,
    `top-1 相似度分布: ${range(ansScores)}`,
    '',
    `无答案问题: ${noneTotal}`,
    `正确拒答 (top-1 相似度 < ${minScore}): ${pct(noneOk, noneTotal)}`,
    `top-1 相似度分布: ${range(noneScores)}`,
    '',
    '--- 拒答阈值扫描（阈值 ↑ 拒答更准，但会误拒有答案的问题）---',
    ...sweep.map(s => `阈值 ${s.t.toFixed(2)} → 正确拒答 ${s.refusalOk}/${noneTotal} · 误拒有答案题 ${s.falseRefuse}/${ansTotal}`),
    separable
      ? `建议阈值: ${best.t.toFixed(2)}（可同时做到全部正确拒答且零误拒）`
      : `结论: 两类问题的相似度分布重叠（${overlap ? '有答案最低分 ≤ 无答案最高分' : '无安全间隔'}），单一相似度阈值无法同时满足「拒答」与「不误拒」。`
        + `本语料在零误拒前提下最高只能拒答 ${best.refusalOk}/${noneTotal}。`
        + `生产方案需二阶段校验：① 交叉编码器重排后判定；② 用 LLM 对 top-3 片段做「能否回答」判定；③ 答案生成后做引用一致性校验。`,
    `交付阈值参考: 命中率 ≥ 85% 为合格线（Document Starter 报告口径）`,
    '',
    ...rows,
  ];
  if (misses.length) lines.push('', '--- 失败用例 ---', ...misses);
  const out = lines.join('\n');
  fs.mkdirSync(path.join(ROOT, 'eval'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'eval', 'report.txt'), out);
  console.log(out);
})();
