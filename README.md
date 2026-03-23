<p align="center">
  <img src="docs/assets/logo-placeholder.png" alt="PlateAI Logo" width="120" />
</p>

<h1 align="center">PlateAI / 拍菜大师</h1>

<p align="center">
  <strong>AI-Powered Food Photography for Chinese Restaurants</strong><br>
  <sub>Upload a dish photo, pick a style, get professional food photography in seconds.</sub>
</p>

<p align="center">
  <a href="#features">Features</a> &bull;
  <a href="#tech-stack">Tech Stack</a> &bull;
  <a href="#architecture">Architecture</a> &bull;
  <a href="#getting-started">Getting Started</a> &bull;
  <a href="#roadmap">Roadmap</a> &bull;
  <a href="docs/README_CN.md">中文文档</a>
</p>

---

## What is PlateAI?

PlateAI helps restaurant owners, food delivery operators, and food bloggers transform ordinary dish photos into stunning, professional-grade food photography using AI — no design skills required.

**Target market:** Chinese mainland restaurants (Meituan, Ele.me, Douyin, Xiaohongshu), with planned expansion to Taiwan and Southeast Asia.

### The Problem

- Small restaurant owners take poor-quality food photos on their phones
- Professional food photography costs ¥500-2000 per dish
- Menu updates on delivery platforms require frequent new photos
- Existing tools are not optimized for Chinese cuisine aesthetics

### The Solution

Upload → Pick a Style → AI Generates → Download

One photo, one click, professional results in 5-15 seconds at ¥0.97/image.

---

## Features

### MVP (v1.0)

- **Smart Upload** — Camera or album, auto-compress, supports JPG/PNG/HEIC
- **10 Chinese Cuisine Style Presets**
  - 🔥 Hotpot Feast — Steam, warm tones, ingredient close-ups
  - 🍜 Street Food — Bright natural light, authentic street feel
  - 🫖 Dim Sum — Bamboo steamers, tea sets, delicate plating
  - 🍰 Dessert Close-up — Soft bokeh, pastel palette
  - 🧋 Bubble Tea — Clean background, condensation texture
  - 🍖 BBQ Night Market — Smoky atmosphere, warm lighting
  - 🥘 Home Cooking — Kitchen warmth, comfort food feel
  - 🍽️ Fine Dining — Dark mood, professional lighting
  - 🥡 Delivery Display — White background, 45° overhead
  - 📱 Food Blogger — Trendy, high-saturation
- **Platform Size Presets** — Meituan (750×350), Ele.me (640×640), Douyin (1080×1920), Xiaohongshu (1080×1440), WeChat Moments (1080×1080)
- **Before/After Comparison** — Side-by-side slider view
- **Credit System** — Free trial (5 images) + subscription plans
- **WeChat Mini Program** — Native login & payment

### Planned (v2.0+)

- Text-based editing ("add steam", "change to wooden plate")
- AI background removal & replacement
- Batch processing
- Brand templates for chain restaurants
- Menu layout generator
- Multi-language support (繁體中文, English, ไทย, Tiếng Việt)

---

## Tech Stack

| Layer | Technology | Why |
|-------|-----------|-----|
| **Frontend** | uni-app (Vue 3 + TypeScript) | One codebase → WeChat Mini Program + H5 + future apps |
| **Backend** | Cloudflare Workers (Hono) | Serverless, global edge, $5/mo, bypasses China firewall for API calls |
| **Database** | Cloudflare D1 (SQLite) | Edge-native, free 5GB, zero ops |
| **Storage** | Cloudflare R2 | S3-compatible, zero egress fees |
| **Cache** | Cloudflare KV | Session, rate limiting, config cache |
| **AI** | Google Gemini API | Best quality/cost ratio, native image editing, auto-scaling |
| **Payment** | WeChat Pay (CN) / Stripe (international) | Market-appropriate payment methods |
| **Deployment** | Cloudflare Pages (H5) + WeChat Platform (Mini Program) | Git-push deploy, global CDN |

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        USER DEVICES                             │
│                                                                 │
│   WeChat Mini Program          H5 Web App                       │
│   (uni-app compiled)           (uni-app compiled)               │
│        │                            │                           │
│        └────────────┬───────────────┘                           │
│                     │ HTTPS                                     │
└─────────────────────┼───────────────────────────────────────────┘
                      ▼
┌─────────────────────────────────────────────────────────────────┐
│                 CLOUDFLARE EDGE NETWORK                          │
│                                                                 │
│   ┌─────────────────────────────────────────────────────────┐   │
│   │              Cloudflare Workers (API)                    │   │
│   │                                                         │   │
│   │   /api/auth/*        Authentication (WeChat OAuth/JWT)  │   │
│   │   /api/upload        Image upload → R2 storage          │   │
│   │   /api/generate      AI generation orchestration        │   │
│   │   /api/credits       Credit management                  │   │
│   │   /api/orders        Payment & subscription             │   │
│   │   /api/images/*      History & downloads                │   │
│   │   /api/styles        Style preset catalog               │   │
│   └─────────┬───────────────┬───────────────┬───────────────┘   │
│             │               │               │                   │
│   ┌─────────▼─────┐  ┌─────▼─────┐  ┌──────▼──────┐           │
│   │  D1 Database  │  │ R2 Storage │  │  KV Cache   │           │
│   │  (SQLite)     │  │ (Images)   │  │ (Sessions)  │           │
│   └───────────────┘  └───────────┘  └─────────────┘           │
│                                                                 │
│   ┌─────────────────────────────────────────────────────────┐   │
│   │          Cloudflare Pages (H5 Static Hosting)            │   │
│   └─────────────────────────────────────────────────────────┘   │
└─────────────────────┼───────────────────────────────────────────┘
                      │ Worker calls externally
                      ▼
┌─────────────────────────────────────────────────────────────────┐
│                    EXTERNAL SERVICES                             │
│                                                                 │
│   ┌─────────────────────┐  ┌──────────────────────┐            │
│   │  Google Gemini API   │  │  WeChat Pay / Stripe │            │
│   │  (AI Image Gen)      │  │  (Payments)          │            │
│   └─────────────────────┘  └──────────────────────┘            │
└─────────────────────────────────────────────────────────────────┘
```

**Key insight:** Cloudflare Workers run on edge nodes outside mainland China, enabling direct Google Gemini API calls without firewall issues. Users never interact with Google directly.

---

## Project Structure

```
plate-ai/
├── frontend/                    # uni-app frontend
│   ├── src/
│   │   ├── pages/               # Page components
│   │   ├── components/          # Shared UI components
│   │   ├── composables/         # Vue composition functions
│   │   ├── stores/              # Pinia state management
│   │   ├── utils/               # Utilities
│   │   └── static/              # Static assets
│   ├── package.json
│   └── vite.config.ts
│
├── worker/                      # Cloudflare Workers backend
│   ├── src/
│   │   ├── routes/              # API route handlers
│   │   ├── services/            # External service integrations
│   │   ├── middleware/          # Auth, CORS, rate limiting
│   │   ├── db/                  # Schema & migrations
│   │   └── prompts/             # AI style prompt templates
│   ├── wrangler.toml
│   └── package.json
│
├── shared/                      # Shared TypeScript types
├── docs/                        # Documentation
│   ├── README_CN.md             # Chinese documentation
│   ├── ARCHITECTURE.md          # Detailed architecture
│   ├── API.md                   # API reference
│   ├── BUSINESS_MODEL.md        # Pricing & unit economics
│   ├── DEVELOPMENT_GUIDE.md     # Full development plan
│   └── DEPLOYMENT.md            # Deployment guide
│
├── CLAUDE.md                    # AI coding assistant instructions
├── LICENSE
└── package.json                 # Monorepo root
```

---

## Getting Started

### Prerequisites

- Node.js >= 18
- pnpm >= 8
- Cloudflare account (free tier works)
- Google AI Studio account (for Gemini API key)
- WeChat Mini Program developer account

### Quick Start

```bash
# 1. Clone the repository
git clone https://github.com/HaroldLiu020303/PlateAI.git
cd PlateAI

# 2. Install dependencies
pnpm install

# 3. Set up Cloudflare resources
npx wrangler d1 create plate-ai-db
npx wrangler r2 bucket create plate-ai-images
npx wrangler kv namespace create CACHE

# 4. Configure secrets
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put WECHAT_APP_SECRET

# 5. Initialize database
cd worker && npx wrangler d1 execute plate-ai-db --file=src/db/schema.sql

# 6. Run locally
pnpm dev           # Starts both frontend and worker
```

### Development Commands

```bash
pnpm dev             # Start all services locally
pnpm dev:frontend    # Start uni-app dev server only
pnpm dev:worker      # Start Cloudflare Worker locally
pnpm build:mp        # Build WeChat Mini Program
pnpm build:h5        # Build H5 web version
pnpm deploy:worker   # Deploy Worker to Cloudflare
pnpm deploy:h5       # Deploy H5 to Cloudflare Pages
pnpm db:migrate      # Run database migrations
```

---

## Business Model

| Plan | Price | Credits/mo | Cost/image | AI Cost | Margin |
|------|-------|-----------|------------|---------|--------|
| Free Trial | ¥0 | 5 (one-time) | - | - | - |
| Starter | ¥29/mo | 30 | ¥0.97 | ¥8.4 | 71% |
| Business | ¥99/mo | 150 | ¥0.66 | ¥42 | 58% |
| Brand | ¥299/mo | 500 | ¥0.60 | ¥140 | 53% |

**Unit economics at 1,000 paying users:** ~¥50K revenue, ~¥8.5K costs, **83% gross margin**.

See [docs/BUSINESS_MODEL.md](docs/BUSINESS_MODEL.md) for detailed analysis.

---

## Roadmap

| Phase | Timeline | Milestone |
|-------|----------|-----------|
| **Phase 1** | Week 1-2 | Project scaffolding, auth, upload API |
| **Phase 2** | Week 3-4 | AI generation, style presets, core UI |
| **Phase 3** | Week 5-6 | WeChat Pay, subscriptions, polish |
| **Phase 4** | Week 7-8 | H5 deployment, Mini Program submission |
| **Phase 5** | Month 3+ | Taiwan/SEA expansion, v2 features |

---

## Documentation

| Document | Description |
|----------|-------------|
| [Development Guide](docs/DEVELOPMENT_GUIDE.md) | Complete development plan with 24 Codex task breakdowns |
| [Architecture](docs/ARCHITECTURE.md) | System design, data flow, and technical decisions |
| [API Reference](docs/API.md) | REST API endpoints, request/response formats |
| [Business Model](docs/BUSINESS_MODEL.md) | Pricing, unit economics, growth projections |
| [Deployment](docs/DEPLOYMENT.md) | Cloudflare setup, CI/CD, production checklist |
| [中文文档](docs/README_CN.md) | 完整中文项目文档 |

---

## Contributing

This is currently a solo project built with AI-assisted development (Codex). If you're interested in contributing, please open an issue first.

## License

MIT License - see [LICENSE](LICENSE) for details.

---

<p align="center">
  <sub>Built with uni-app + Cloudflare Workers + Google Gemini API</sub><br>
  <sub>Solo-developed with AI assistance</sub>
</p>
