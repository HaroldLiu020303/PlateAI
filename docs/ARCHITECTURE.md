# Architecture / 系统架构

## System Overview

PlateAI follows a serverless edge-computing architecture optimized for a solo developer workflow.

```
┌──────────────────────────────────────────────────────────────────────┐
│                          CLIENT LAYER                                │
│                                                                      │
│   ┌──────────────────┐              ┌──────────────────┐            │
│   │  WeChat Mini Prog │              │     H5 Web App   │            │
│   │  (uni-app → WXML) │              │  (uni-app → SPA)  │            │
│   │                    │              │  Cloudflare Pages │            │
│   └────────┬───────────┘              └────────┬─────────┘            │
│            │                                   │                      │
│            └───────────────┬───────────────────┘                      │
│                            │ uni.request() / fetch()                  │
│                            │ Authorization: Bearer <JWT>              │
└────────────────────────────┼──────────────────────────────────────────┘
                             ▼
┌──────────────────────────────────────────────────────────────────────┐
│                      CLOUDFLARE EDGE LAYER                           │
│                                                                      │
│   ┌──────────────────────────────────────────────────────────────┐   │
│   │                   Workers (Hono Framework)                    │   │
│   │                                                              │   │
│   │   Middleware Pipeline:                                       │   │
│   │   ┌──────┐  ┌──────┐  ┌───────────┐  ┌──────────────────┐  │   │
│   │   │ CORS │→ │ Rate │→ │ JWT Auth  │→ │  Route Handlers  │  │   │
│   │   │      │  │ Limit│  │ (optional)│  │                  │  │   │
│   │   └──────┘  └──────┘  └───────────┘  └──────────────────┘  │   │
│   │                                                              │   │
│   │   Routes:                                                    │   │
│   │   POST /api/auth/wechat     → WeChat code → openid → JWT   │   │
│   │   POST /api/auth/email      → Email login → JWT             │   │
│   │   POST /api/upload          → Receive image → R2            │   │
│   │   POST /api/generate        → Deduct credits → Gemini → R2 │   │
│   │   GET  /api/generate/:id    → Poll generation status        │   │
│   │   GET  /api/images          → User history (paginated)      │   │
│   │   GET  /api/credits         → Balance query                 │   │
│   │   POST /api/orders          → Create payment order          │   │
│   │   POST /api/orders/notify   → WeChat Pay callback           │   │
│   │   GET  /api/styles          → Style preset catalog          │   │
│   └──────────┬──────────────┬──────────────┬─────────────────────┘   │
│              │              │              │                          │
│   ┌──────────▼──────┐ ┌────▼─────┐ ┌──────▼──────┐                 │
│   │   D1 (SQLite)   │ │ R2 (S3)  │ │  KV Store   │                 │
│   │                 │ │          │ │             │                 │
│   │ • users         │ │ • orig/  │ │ • sessions  │                 │
│   │ • generations   │ │ • gen/   │ │ • rate_ctr  │                 │
│   │ • credit_txns   │ │          │ │ • config    │                 │
│   │ • orders        │ │          │ │             │                 │
│   └─────────────────┘ └──────────┘ └─────────────┘                 │
└──────────────────────────┼───────────────────────────────────────────┘
                           │
                           ▼ External API calls (from Worker)
┌──────────────────────────────────────────────────────────────────────┐
│                      EXTERNAL SERVICES                               │
│                                                                      │
│   ┌───────────────────────┐    ┌─────────────────────────┐          │
│   │   Google Gemini API    │    │   WeChat Open Platform  │          │
│   │                        │    │                         │          │
│   │ • gemini-2.5-flash     │    │ • OAuth (code→openid)   │          │
│   │   (daily generation)   │    │ • JSAPI Payment         │          │
│   │ • gemini-3-pro         │    │ • Payment Notification  │          │
│   │   (premium generation) │    │                         │          │
│   └───────────────────────┘    └─────────────────────────┘          │
│                                                                      │
│   ┌───────────────────────┐    (Future)                              │
│   │   Stripe              │    ┌─────────────────────────┐          │
│   │   (TW/SEA payments)   │    │   Alipay                │          │
│   └───────────────────────┘    └─────────────────────────┘          │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Key Design Decisions

### 1. Why Cloudflare Workers as API Proxy?

**Problem:** Google Gemini API is not directly accessible from mainland China.

**Solution:** Cloudflare Workers execute on edge nodes outside China. The Worker calls Google's API, and the user's device only communicates with the Cloudflare endpoint.

```
User (China) ──HTTPS──→ Cloudflare Worker (HK/Tokyo) ──HTTPS──→ Google Gemini API
                         ↑ No firewall issues
```

This is the single most important architectural decision in the project.

### 2. Why D1 over Postgres/MySQL?

| Factor | D1 (SQLite) | Managed Postgres |
|--------|-------------|-----------------|
| Cost | Free 5GB | $15+/mo |
| Latency | Co-located with Worker | Network hop |
| Ops burden | Zero | Backups, scaling |
| Migration path | Export SQL → any DB | N/A |
| Sufficient for | MVP → ~10K users | Scale stage |

D1 is the right choice for MVP through early growth. When we exceed D1 limits, we migrate to Turso (also SQLite-based) or PlanetScale.

### 3. Why R2 over Chinese OSS?

- **Zero egress fees** — Generated images are downloaded frequently; egress costs on Alibaba OSS or Tencent COS add up
- **S3-compatible API** — Easy migration path if needed
- **Co-located with Workers** — Minimal latency for image read/write within Cloudflare network
- **Global availability** — Same images accessible for Taiwan/SEA users without replication setup

### 4. Image Processing Pipeline

```
Upload Flow:
  Client                    Worker                   R2
    │                         │                       │
    ├── compress to ≤2MB ──→  │                       │
    │   (client-side)         │                       │
    │                         ├── validate format ──→ │
    │                         ├── generate nanoid ──→ │
    │                         ├── PUT orig/{id}.jpg → │
    │                         │                       │
    │  ←── { image_key } ─────┤                       │
    │                         │                       │

Generation Flow:
  Client                    Worker                   Gemini          R2
    │                         │                       │               │
    ├── POST /generate ──→    │                       │               │
    │   { image_key,          │                       │               │
    │     style_id,           │                       │               │
    │     size }              │                       │               │
    │                         ├── check credits ──→   │               │
    │                         ├── GET orig/{id} ────────────────────→ │
    │                         ├── build prompt ──→    │               │
    │                         ├── base64 + prompt ──→ │               │
    │                         │                       ├── generate    │
    │                         │  ←── image base64 ────┤               │
    │                         ├── PUT gen/{id}.png ─────────────────→ │
    │                         ├── UPDATE D1 status    │               │
    │                         ├── deduct credits      │               │
    │  ←── { generation_id }──┤                       │               │
    │                         │                       │               │
```

### 5. Authentication Flow

```
WeChat Mini Program Login:
  Mini Program              Worker                 WeChat API
    │                         │                       │
    ├── wx.login() ──→        │                       │
    │   (get code)            │                       │
    ├── POST /auth/wechat ──→ │                       │
    │   { code }              │                       │
    │                         ├── code2Session() ───→ │
    │                         │  ←── openid, key ─────┤
    │                         ├── upsert user (D1)    │
    │                         ├── sign JWT            │
    │  ←── { token, user } ───┤                       │
    │                         │                       │
    │   (store token locally) │                       │
    │                         │                       │
    ├── GET /api/credits ───→ │                       │
    │   Authorization: Bearer │                       │
    │                         ├── verify JWT          │
    │                         ├── query D1            │
    │  ←── { credits: 5 } ───┤                       │
```

---

## Database Schema

```sql
-- Core tables (Cloudflare D1 / SQLite)

users (
  id TEXT PK,                -- nanoid
  wechat_openid TEXT UNIQUE, -- WeChat login
  wechat_unionid TEXT,       -- Cross-platform ID
  email TEXT UNIQUE,         -- H5/international users
  nickname TEXT,
  avatar_url TEXT,
  credits INTEGER DEFAULT 5, -- Remaining credits
  plan TEXT DEFAULT 'free',  -- free/starter/business/brand
  plan_expires_at TEXT,
  created_at TEXT,
  updated_at TEXT
)

generations (
  id TEXT PK,
  user_id TEXT FK → users,
  original_key TEXT,         -- R2 key for original image
  generated_key TEXT,        -- R2 key for generated image
  style_id TEXT,
  platform_size TEXT,
  width INTEGER,
  height INTEGER,
  model TEXT,                -- Which Gemini model used
  prompt TEXT,               -- Actual prompt sent
  status TEXT,               -- pending/processing/done/failed
  cost_credits INTEGER,
  created_at TEXT
)

credit_transactions (
  id TEXT PK,
  user_id TEXT FK → users,
  type TEXT,                 -- purchase/consume/gift/refund
  amount INTEGER,            -- Positive = add, negative = deduct
  balance_after INTEGER,
  reference_id TEXT,         -- Links to order or generation
  description TEXT,
  created_at TEXT
)

orders (
  id TEXT PK,
  user_id TEXT FK → users,
  plan TEXT,
  amount_cents INTEGER,
  payment_method TEXT,
  wechat_transaction_id TEXT,
  status TEXT,               -- pending/paid/refunded
  created_at TEXT,
  paid_at TEXT
)
```

---

## Security Considerations

| Concern | Mitigation |
|---------|-----------|
| API key exposure | All API keys in `wrangler secret`, never in code |
| Rate limiting | KV-based per-user rate limiting (10 req/min) |
| Image abuse | Gemini built-in safety filters + max file size |
| Payment tampering | Server-side order creation, WeChat signature verification |
| JWT security | Short expiry (24h), refresh token rotation |
| SQL injection | D1 parameterized queries only |
| CORS | Whitelist specific origins only |

---

## Scaling Path

| Stage | Users | Infra Changes |
|-------|-------|--------------|
| MVP | 0-1K | Current stack (D1/R2/KV) |
| Growth | 1K-10K | D1 → Turso, add Queues for async generation |
| Scale | 10K-50K | Consider self-hosted inference for cost, add CDN for China H5 |
| Enterprise | 50K+ | Multi-region, dedicated support, custom models |
