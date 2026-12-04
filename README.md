# rag-document-qa-starter

> 中文说明（含人民币报价）：[README.zh-CN.md](README.zh-CN.md)

A zero-dependency starter for shipping a **document-QA system with evidence** — not vibes.

What it does: ingest your existing documents (Markdown/TXT), embed, retrieve, and answer with citations — plus an **eval harness that scores retrieval hit-rate and keyword coverage on 30 real questions**, so you get a report, not a demo.

## Why the eval harness matters

Most RAG demos are cherry-picked. This one ships with a repeatable evaluation: a question set, automatic scoring, and a pass/fail threshold (85% top-5 hit-rate). Run it on every prompt/parameter change and you have regression protection — the difference between a demo and a deliverable.

## Eval Results (30-question harness, REAL embeddings)

```
Mode: REAL · embedding model: bge-m3 (local, Ollama) · topK: 5
Questions: 30
Retrieval hit-rate (top-5 contains expected doc): 30/30 (100%)
Keyword coverage: 30/30 (100%)
Delivery threshold: >= 85% hit-rate
```

Reproduce it locally with zero API cost — the whole stack runs on your machine:

```bash
ollama pull bge-m3         # 1.2 GB multilingual embedding model
# config.json: {"mock": false, "baseUrl": "http://127.0.0.1:11434/v1", "apiKey": "ollama", "embedModel": "bge-m3"}
node ingest.js docs && node eval.js
```

Data never leaves your machine: embeddings and retrieval are computed locally, so the same
setup works for documents you cannot send to a third-party API.

Sample questions from the set: 婚假多少天 · 高铁票可以报销吗 · 哪些数据是机密级 · 远程办公怎么审批 —
covers HR policy, reimbursement, IT security, and hybrid-work topics, including paraphrased
variants (e.g. 入职满五年年假是多少 → same policy doc as 年假有几天).

See eval/report.txt for the full report. In a client engagement the same harness runs
against YOUR documents and is included in the delivery report.

## Quick start (no API key needed)

```bash
node ingest.js docs          # chunk + embed docs into data/store.json (MOCK mode by default)
node ask.js "婚假多少天"      # retrieve top-K chunks with similarity scores
node eval.js                 # 30-question eval report
```

MOCK mode uses a hashed bag-of-words embedder — good enough to validate the whole pipeline end-to-end (chunking → retrieval → eval) without any API key. Chinese-friendly: CJK text is tokenized per-character.

## Real mode

Copy `config.example.json` to `config.json`, fill in any OpenAI-compatible endpoint:

```json
{
  "mock": false,
  "baseUrl": "https://api.your-provider.com/v1",
  "apiKey": "sk-...",
  "embedModel": "text-embedding-3-small",
  "chatModel": "gpt-4o-mini",
  "topK": 5
}
```

Real mode additionally synthesizes a cited answer through the chat model.

## Layout

- `rag.js` — shared lib: chunking, embeddings, vector store, retrieval
- `ingest.js` — build the store from a docs directory
- `ask.js` — query the store (top-K with similarity)
- `eval.js` — run the question set, produce the report
- `eval/questions.json` — the question set (edit to your domain)
- `docs/` — sample company FAQ used by the default eval
- Zero npm dependencies. Node ≥ 18.

## License

MIT

## Need this for your own documents?

I deliver this as a fixed-price engagement: **Document Starter — $750, one week** — your docs ingested, retrieval + cited answers wired into the LLM stack you already pay for, plus a 30-question eval report on your real questions.

- AI Workflow Audit — $1,500 (build/don't-build list for LLM in your workflow)
- Build Sprint — $2,500–4,000 (production delivery with evals and monitoring)

Contact: oulookji@outlook.com · UTC+8, flexible overlap with US/EU hours.