# rag-document-qa-starter（中文说明）

零依赖的「文档问答」交付模板：**带证据，不靠感觉**。

## 这是什么
把现有文档（Markdown / TXT）接入你已经在用的 LLM，做成能引用来源的问答系统，
并附带一套 **30 题评测框架**——检索命中率、关键词覆盖率、失败用例清单，
每次改参数都能回归验证。交付的是报告，不是 demo。

## 快速开始（不需要 API key）

```bash
node ingest.js docs          # 切块 + 向量化，生成 data/store.json（MOCK 模式）
node ask.js "婚假多少天"      # 检索 top-K 并显示相似度
node eval.js                 # 跑 30 题评测，输出报告
```

MOCK 模式用哈希词袋向量，无需任何密钥即可端到端跑通（切块 → 检索 → 评测）。
中文友好：CJK 文本按单字切分。

## 真实模式
复制 `config.example.json` 为 `config.json`，填入任意 OpenAI 兼容端点即可切换真实 embedding + 带引用的答案生成。

## 评测结果（30 题，真实 embedding）

```
模式: REAL · 向量模型: bge-m3（本地 Ollama）· topK: 5
问题数: 30
检索命中率 (top-5 含期望文档): 30/30 (100%)
关键词覆盖率: 30/30 (100%)
交付合格线: 命中率 >= 85%
```

本地零成本复现（无需任何 API 密钥，数据不出本机）：

```bash
ollama pull bge-m3
# config.json: {"mock": false, "baseUrl": "http://127.0.0.1:11434/v1", "apiKey": "ollama", "embedModel": "bge-m3"}
node ingest.js docs && node eval.js
```

向量化与检索全部在本地完成——适合不能把文档发给第三方 API 的场景。

样例问题：婚假多少天 · 高铁票可以报销吗 · 哪些数据是机密级 · 远程办公怎么审批
（覆盖人事、报销、IT 安全、混合办公，含改写变体）。完整报告见 `eval/report.txt`。

## 服务与报价（人民币）

| 服务 | 价格 | 周期 | 交付物 |
|---|---|---|---|
| 试点评测 / 文档问答 Starter | ¥6,800 | 1 周 | 接入你的文档 + 30 道真实业务问题评测报告（命中率/覆盖率/失败用例） |
| AI 工作流审计 | ¥15,800 | 1 周 | 哪该上 LLM、哪不该上的「做/不做」清单 |
| 生产级构建 | ¥32,000 起 | 2-4 周 | 含评测与监控的生产交付 |

**差异化**：答案带引用溯源、不瞎编；开源模板可二次开发（MIT）；交付即报告。

联系：oulookji@outlook.com · UTC+8，工作时间灵活

English version: [README.md](README.md)