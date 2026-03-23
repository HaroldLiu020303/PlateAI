# Development Guide / 开发指南

> 本文档是给 Codex（AI 编码助手）和开发者的完整任务拆分手册

---

## Development Principles / 开发原则

1. **每个功能模块独立一个 Codex 会话**，给清晰的 spec
2. **先写类型定义**（`shared/types.ts`），前后端共享
3. **后端先行**：API 写好 → 本地测试通过 → 再写前端
4. **小步提交**：每完成一个 API 或页面就 commit
5. **用 CLAUDE.md** 给 Codex 项目上下文和编码规范

---

## Codex Task Breakdown / Codex 任务拆分

### Phase 1: Foundation / 基础搭建（Week 1-2）

#### Task 1: Monorepo Initialization

**Spec:** Initialize pnpm monorepo with uni-app frontend and Cloudflare Worker backend.

**Deliverable:** Running empty project skeleton

**Steps:**
```
1. Initialize pnpm workspace with root package.json
2. Create frontend/ with uni-app (Vue 3 + TS + Vite template)
3. Create worker/ with wrangler (TypeScript)
4. Create shared/ for shared types
5. Configure root scripts: dev, build, deploy
6. Verify: `pnpm dev` starts both frontend and worker
```

**Estimated time:** 2 hours

---

#### Task 2: Database Schema

**Spec:** Create D1 database schema with all tables for users, generations, credits, orders.

**Deliverable:** `worker/src/db/schema.sql` + seed data

**Schema:** See [ARCHITECTURE.md](ARCHITECTURE.md#database-schema)

**Estimated time:** 1 hour

---

#### Task 3: Worker API Skeleton

**Spec:** Set up Hono framework with middleware pipeline (CORS, rate limiting, JWT auth).

**Deliverable:** Worker with empty routes that respond correctly

**Requirements:**
```typescript
// Middleware order: cors → rateLimit → auth (optional per route)
// Public routes: POST /api/auth/wechat, POST /api/auth/email, GET /api/styles
// Protected routes: All others require Bearer JWT
// Rate limiting: KV-based, per-user, configurable per endpoint
// CORS: Allow specific origins only
// Response format: { success, data, error }
```

**Estimated time:** 3 hours

---

#### Task 4: WeChat Login API

**Spec:** Implement WeChat Mini Program login flow.

**Deliverable:** `POST /api/auth/wechat` fully functional

**Flow:**
```
1. Receive { code } from mini program
2. Call WeChat code2Session API with code + appid + secret
3. Get openid + session_key
4. Upsert user in D1 (create if new, update if existing)
5. Sign JWT with user ID
6. Return { token, user, isNewUser }
```

**Estimated time:** 3 hours

---

#### Task 5: Image Upload API

**Spec:** Accept image upload, validate, compress if needed, store to R2.

**Deliverable:** `POST /api/upload` fully functional

**Requirements:**
```
- Accept multipart/form-data with image file
- Validate: JPG/PNG/HEIC, max 10MB
- Generate nanoid for filename
- Store to R2: orig/{user_id}/{image_id}.{ext}
- Return { image_key, width, height, size_bytes, mime_type }
```

**Estimated time:** 2 hours

---

#### Task 6: uni-app Page Skeleton

**Spec:** Create all pages with TabBar navigation.

**Deliverable:** 5 pages switchable via TabBar

**Pages:** index, gallery, profile (TabBar) + editor, result, generating, pricing, login (non-TabBar)

**Estimated time:** 2 hours

---

#### Task 7: Login Page + useAuth

**Spec:** Login page UI + useAuth composable for WeChat login flow.

**Deliverable:** Mini program WeChat login working end-to-end

**Estimated time:** 3 hours

---

### Phase 2: Core Features / 核心功能（Week 3-4）

#### Task 8: Gemini API Service + Style Prompts

**Spec:** Wrap Google Gemini API for food image generation with 10 style presets.

**Deliverable:** `worker/src/services/gemini.ts` + `worker/src/prompts/styles.ts`

**Requirements:**
```typescript
// 10 style presets with Chinese food-optimized prompts
// Support fast (gemini-2.5-flash-image) and premium (gemini-3-pro) models
// buildPrompt(style, size) function for final prompt assembly
// Error handling: retry on transient failures, credit refund on permanent failure
```

**Estimated time:** 3 hours

---

#### Task 9: Generation API (Full Pipeline)

**Spec:** Complete generation pipeline: upload → select style → call Gemini → store result.

**Deliverable:** `POST /api/generate` + `GET /api/generate/:id`

**Flow:**
```
1. Validate request (image_key, style_id, platform_size)
2. Check user credits (≥ required amount)
3. Deduct credits optimistically (refund on failure)
4. Fetch original image from R2
5. Build prompt from style + size
6. Call Gemini API with image + prompt
7. Store generated image to R2
8. Update generation record status
9. Return result URL
```

**Estimated time:** 4 hours

---

#### Task 10: Credit System API

**Spec:** Credit balance, deduction, and transaction history.

**Deliverable:** `GET /api/credits`, `GET /api/credits/transactions`

**Estimated time:** 2 hours

---

#### Task 11-14: Frontend UI Pages

| Task | Page | Key Components | Time |
|------|------|---------------|------|
| 11 | Index (Home) | StyleCard grid, upload button, sample showcase | 3h |
| 12 | Editor | Style selector, size picker, preview | 3h |
| 13 | Generating + Result | Loading animation, ImageCompare slider | 3h |
| 14 | Gallery | Masonry layout, download, delete | 2h |

---

### Phase 3: Payment & Polish / 支付与完善（Week 5-6）

| Task | Description | Time |
|------|-------------|------|
| 15 | WeChat Pay integration (order → prepay → callback) | 4h |
| 16 | Pricing page UI | 2h |
| 17 | Profile page (credits, plan, history) | 2h |
| 18 | Global UX polish (loading states, error handling, empty states) | 3h |
| 19 | Prompt tuning with real food photos | 4h |
| 20 | Mini Program review prep (privacy policy, user agreement, test account) | 2h |

---

### Phase 4: H5 + Launch / H5 部署与上线（Week 7-8）

| Task | Description | Time |
|------|-------------|------|
| 21 | H5 adaptation + Cloudflare Pages deployment | 3h |
| 22 | Email auth + Stripe payment (for international) | 4h |
| 23 | Mini Program submission + review feedback fixes | 2h |
| 24 | Analytics + simple admin dashboard | 3h |

---

## Total Estimated Effort

**24 tasks × avg 2.75 hours = ~66 hours**

| Mode | Duration |
|------|----------|
| Full-time (8h/day) | ~2 weeks |
| Part-time (3h/day) | ~4-5 weeks |
| Weekends only (6h/weekend) | ~11 weeks |

---

## How to Use This Guide with Codex

For each task:

1. Open a new Codex session
2. Share `CLAUDE.md` as context
3. Copy the task spec from this document
4. Let Codex implement, review the output
5. Test locally
6. Commit and move to next task

**Example Codex prompt:**
```
I'm building PlateAI, an AI food photo tool. See CLAUDE.md for project context.

Current task: Task 8 - Gemini API Service + Style Prompts

Create:
1. worker/src/services/gemini.ts - Gemini API wrapper
2. worker/src/prompts/styles.ts - 10 Chinese food style presets

Requirements:
- Support fast (gemini-2.5-flash-image) and premium (gemini-3-pro) models
- Each style has: id, name, icon, description, prompt
- buildPrompt(style, size) assembles the final prompt
- Error handling with retry logic

Please implement both files with full TypeScript types.
```
