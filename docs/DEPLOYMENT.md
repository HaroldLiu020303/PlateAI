# Deployment Guide / 部署指南

## Prerequisites / 前置准备

### Accounts Required

| Service | Purpose | Sign Up |
|---------|---------|---------|
| Cloudflare | Workers, D1, R2, KV, Pages | https://dash.cloudflare.com/sign-up |
| Google AI Studio | Gemini API key | https://aistudio.google.com/apikey |
| WeChat Open Platform | Mini Program AppID & Secret | https://mp.weixin.qq.com |
| WeChat Pay | Merchant ID & API key | https://pay.weixin.qq.com |
| Domain registrar | Custom domain | Any registrar |

### Tools Required

```bash
node --version    # >= 18.0
pnpm --version    # >= 8.0
npx wrangler --version   # Cloudflare CLI
```

---

## Step 1: Cloudflare Resource Setup

### Create D1 Database

```bash
npx wrangler d1 create plate-ai-db
# Output: database_id = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
# Copy this ID to wrangler.toml
```

### Create R2 Bucket

```bash
npx wrangler r2 bucket create plate-ai-images
```

### Create KV Namespace

```bash
npx wrangler kv namespace create CACHE
# Output: id = "xxxxxxxx"
# Copy this ID to wrangler.toml
```

### Configure wrangler.toml

```toml
# worker/wrangler.toml
name = "plate-ai-api"
main = "src/index.ts"
compatibility_date = "2024-12-01"

[vars]
ENVIRONMENT = "production"

[[d1_databases]]
binding = "DB"
database_name = "plate-ai-db"
database_id = "<YOUR_D1_DATABASE_ID>"

[[r2_buckets]]
binding = "IMAGES"
bucket_name = "plate-ai-images"

[[kv_namespaces]]
binding = "CACHE"
id = "<YOUR_KV_NAMESPACE_ID>"
```

### Set Secrets

```bash
cd worker

# Google Gemini API Key
npx wrangler secret put GEMINI_API_KEY
# Paste your API key when prompted

# WeChat Mini Program
npx wrangler secret put WECHAT_APP_ID
npx wrangler secret put WECHAT_APP_SECRET

# WeChat Pay
npx wrangler secret put WECHAT_MCH_ID
npx wrangler secret put WECHAT_MCH_KEY
npx wrangler secret put WECHAT_MCH_CERT

# JWT signing key (generate a random 32-char string)
npx wrangler secret put JWT_SECRET
```

---

## Step 2: Initialize Database

```bash
cd worker

# Apply schema
npx wrangler d1 execute plate-ai-db --file=src/db/schema.sql

# Verify tables
npx wrangler d1 execute plate-ai-db --command="SELECT name FROM sqlite_master WHERE type='table'"
```

---

## Step 3: Deploy Worker (Backend API)

```bash
cd worker

# Deploy to production
npx wrangler deploy

# Output: https://plate-ai-api.<your-subdomain>.workers.dev
```

### Custom Domain Setup

1. Go to Cloudflare Dashboard → Workers → plate-ai-api → Settings → Triggers
2. Add Custom Domain: `api.plateai.com`
3. Cloudflare handles SSL automatically

---

## Step 4: Deploy H5 (Cloudflare Pages)

### Option A: Git Integration (Recommended)

1. Go to Cloudflare Dashboard → Pages → Create a project
2. Connect your GitHub repository
3. Configure build settings:
   - **Build command:** `cd frontend && pnpm build:h5`
   - **Build output directory:** `frontend/dist/build/h5`
   - **Root directory:** `/`
4. Deploy

Every `git push` to `main` triggers auto-deployment.

### Option B: Direct Upload

```bash
cd frontend

# Build H5 version
pnpm build:h5

# Deploy to Pages
npx wrangler pages deploy dist/build/h5 --project-name=plate-ai-h5
```

### Custom Domain for H5

1. Cloudflare Pages → plate-ai-h5 → Custom domains
2. Add: `app.plateai.com`

---

## Step 5: WeChat Mini Program

### Build

```bash
cd frontend

# Build WeChat Mini Program
pnpm build:mp
```

### Upload to WeChat

1. Open WeChat DevTools
2. Import project from `frontend/dist/build/mp-weixin`
3. Set AppID in project config
4. Click "Upload" in DevTools
5. Go to WeChat MP Admin → Version Management → Submit for Review

### Mini Program Configuration

In WeChat MP Admin → Development → Development Settings:

**Server Domain Whitelist (request合法域名):**
```
https://api.plateai.com
```

**uploadFile Domain:**
```
https://api.plateai.com
```

**downloadFile Domain:**
```
https://images.plateai.com
```

---

## Step 6: Domain & DNS

### Recommended Domain Structure

| Domain | Purpose | Hosted On |
|--------|---------|-----------|
| `plateai.com` | Landing page | Cloudflare Pages |
| `app.plateai.com` | H5 web app | Cloudflare Pages |
| `api.plateai.com` | Backend API | Cloudflare Workers |
| `images.plateai.com` | R2 public access | Cloudflare R2 custom domain |

### R2 Public Access

```bash
# Enable public access for R2 bucket
# Go to Cloudflare Dashboard → R2 → plate-ai-images → Settings
# Enable "Public Access" with custom domain: images.plateai.com
```

---

## China Mainland Access Notes / 大陆访问注意事项

### WeChat Mini Program

微信小程序内的网络请求走微信自有通道，**不受 Cloudflare 在大陆访问速度的影响**。只需：
- 在小程序后台配置合法域名
- 域名必须有 HTTPS
- 域名不需要 ICP 备案（小程序内使用）

### H5 Web App

Cloudflare Pages 在大陆访问速度一般，优化方案：

**方案 A（推荐）：**
- 静态资源（JS/CSS/图片）部署到已备案域名 + 国内 CDN（如七牛、又拍云）
- API 请求仍走 Cloudflare Worker（延迟可接受，约 200-500ms）

**方案 B（简单）：**
- 直接用 Cloudflare Pages，接受略慢的加载速度
- 适合 MVP 阶段验证

**方案 C（最优但复杂）：**
- 域名 ICP 备案
- Cloudflare DNS（灰色云模式，不走 Cloudflare CDN）
- 接入国内 CDN

---

## CI/CD Pipeline

### GitHub Actions (Recommended)

```yaml
# .github/workflows/deploy.yml
name: Deploy

on:
  push:
    branches: [main]

jobs:
  deploy-worker:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v2
      - uses: actions/setup-node@v4
        with:
          node-version: 18
          cache: pnpm
      - run: pnpm install
      - run: cd worker && npx wrangler deploy
        env:
          CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}

  deploy-h5:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v2
      - uses: actions/setup-node@v4
        with:
          node-version: 18
          cache: pnpm
      - run: pnpm install
      - run: cd frontend && pnpm build:h5
      - uses: cloudflare/pages-action@v1
        with:
          apiToken: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          accountId: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
          projectName: plate-ai-h5
          directory: frontend/dist/build/h5
```

---

## Production Checklist

- [ ] Cloudflare D1 database created and schema applied
- [ ] Cloudflare R2 bucket created with public access
- [ ] Cloudflare KV namespace created
- [ ] All secrets set via `wrangler secret put`
- [ ] Worker deployed and accessible
- [ ] Custom domains configured with SSL
- [ ] H5 deployed to Cloudflare Pages
- [ ] WeChat Mini Program uploaded and submitted for review
- [ ] WeChat server domain whitelist configured
- [ ] WeChat Pay merchant account verified
- [ ] Rate limiting configured in KV
- [ ] Error monitoring set up (Workers Analytics)
- [ ] Privacy policy page created
- [ ] User agreement page created
- [ ] AI-generated content disclosure added (per China regulations)

---

## Monitoring

### Built-in Cloudflare Analytics

- Workers Analytics: Request count, error rate, latency
- R2 Metrics: Storage usage, request count
- D1 Metrics: Query count, rows read/written

### Custom Metrics (via D1)

Track in `generations` table:
- Daily generation count
- Success/failure rate per model
- Average generation time
- Popular styles
- User retention
