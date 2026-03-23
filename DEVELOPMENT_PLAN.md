# AI 美食修图工具 — 完整开发方案

> 产品名称暂定：**拍菜大师** (PlateAI)
> 一人开发，全程 Codex 辅助，面向中国大陆餐饮用户，未来扩展至台湾及东南亚

---

## 一、技术选型与决策依据

### 1.1 前端：uni-app

**为什么选 uni-app 而不是原生小程序？**

| 优势 | 说明 |
|------|------|
| **一套代码多端发布** | 同一份 Vue 代码编译到微信小程序、H5、支付宝小程序、抖音小程序、App（iOS/Android）。你一个人开发，这是最大的杠杆 |
| **Vue 3 生态** | 使用 `<script setup>` + Composition API + TypeScript，代码现代且易维护 |
| **微信小程序 API 全兼容** | uni-app 的 API 设计直接对齐微信小程序，`uni.chooseImage()`、`uni.uploadFile()` 等无缝对接 |
| **条件编译** | `#ifdef MP-WEIXIN` 写平台特有逻辑，其余代码共享，不影响其他端 |
| **H5 部署灵活** | 编译出的 H5 是标准 SPA/MPA，可直接部署到 Cloudflare Pages |
| **插件市场丰富** | 现成的图片裁剪、瀑布流、支付组件，减少重复造轮子 |
| **HBuilderX + VSCode 都支持** | Codex 在 VSCode 中直接开发，用 CLI 构建 |

**劣势及应对：**
- 小程序包体积略大于原生 → 使用分包加载，主包控制在 1.5MB 以内
- 复杂动画性能不如原生 → 本项目以图片展示为主，无复杂动画需求

### 1.2 后端 + 部署：Cloudflare Workers

**为什么选 Cloudflare 而不是阿里云/腾讯云？**

| 优势 | 说明 |
|------|------|
| **全球边缘网络** | 200+ 城市节点，未来面向台湾/东南亚用户零迁移成本 |
| **免运维** | 无服务器架构，不用管 ECS、Nginx、SSL 证书 |
| **成本极低** | Workers 免费 10万次/天请求，付费仅 $5/月起 |
| **Pages 部署 H5** | `git push` 自动构建部署，自带 CDN |
| **R2 对象存储** | S3 兼容，无出站流量费，存图片成本极低 |
| **D1 数据库** | 边缘 SQLite，免费 5GB，足够 MVP 阶段 |
| **KV 存储** | 用于缓存、Session、限流计数 |

**架构图：**

```
用户手机
  │
  ├─ 微信小程序 (uni-app 编译)
  │     └─ 调用后端 API (HTTPS)
  │
  └─ H5 网页 (uni-app 编译, Cloudflare Pages 托管)
        └─ 调用后端 API (HTTPS)
              │
              ▼
    ┌─────────────────────────────┐
    │   Cloudflare Workers (API)  │
    │   ├─ /api/auth/*            │  ← 微信OAuth / 邮箱注册
    │   ├─ /api/upload             │  ← 接收图片 → 存入 R2
    │   ├─ /api/generate           │  ← 调用 Google Gemini API
    │   ├─ /api/credits            │  ← 积分扣减/查询
    │   └─ /api/images/*           │  ← 历史记录/下载
    │                             │
    │   数据存储：                  │
    │   ├─ D1 (SQLite) → 用户、订单、积分 │
    │   ├─ R2 → 原图 + 生成图存储   │
    │   └─ KV → 缓存 + 限流        │
    └─────────────────────────────┘
              │
              ▼
    ┌─────────────────────────────┐
    │   Google Gemini API          │
    │   ├─ gemini-2.5-flash-image  │  ← 低成本高速：日常生成
    │   └─ gemini-3-pro-image      │  ← 高质量：精品模式
    └─────────────────────────────┘
```

### 1.3 AI 模型：Google Gemini API

**为什么选 Gemini 而不是 Stable Diffusion 自建？**

| 对比项 | Gemini API | 自建 SD/SDXL |
|--------|-----------|-------------|
| 前期投入 | $0 | GPU 服务器 ¥3000+/月 |
| 开发复杂度 | 调 API，几行代码 | 部署模型、训练 LoRA、维护推理服务 |
| 出图质量 | 开箱即用，持续升级 | 需大量调参 |
| 扩容 | 自动 | 手动加机器 |
| 适合阶段 | MVP → 规模化 | 日均 1万+ 张时考虑 |

**具体使用的模型与成本：**

| 模型 | 用途 | 单张成本 | 分辨率 |
|------|------|---------|--------|
| `gemini-2.5-flash-image` | 日常生成（默认） | ~$0.039 (¥0.28) | 1024×1024 |
| `gemini-3-pro-image-preview` | 精品模式 | ~$0.067 (¥0.48) | 1024×1024 |
| `gemini-3.1-flash-image-preview` | 4K 高清输出 | ~$0.151 (¥1.08) | 4096×4096 |

**成本估算：** 用户月费 ¥29/30张，AI 成本 ¥0.28×30=¥8.4，毛利率 **71%**

---

## 二、产品功能详细设计

### 2.1 MVP 功能清单（第一版）

#### 核心流程：拍照 → 选风格 → 出图

```
[拍照/相册选图] → [自动裁剪/调整] → [选择风格预设] → [AI 生成] → [预览对比] → [下载/分享]
                                          │
                                    ┌─────┴─────┐
                                    │ 10个中式预设 │
                                    │ + 平台尺寸   │
                                    └───────────┘
```

#### 功能模块：

**P0 — 必须有（MVP）：**

1. **图片上传**
   - 拍照 / 相册选择
   - 自动压缩至 2MB 以内上传
   - 支持 JPG、PNG、HEIC

2. **风格预设（10个中式场景）**
   - 🔥 火锅盛宴 — 热气氛围、暖色调、食材特写
   - 🍜 街头小吃 — 明亮自然光、街头感
   - 🫖 粤式早茶 — 竹笼、茶具、精致摆盘
   - 🍰 甜品特写 — 柔焦背景、马卡龙色系
   - 🧋 奶茶饮品 — 干净背景、水珠质感
   - 🍖 烧烤夜市 — 烟火气、暖黄灯光
   - 🥘 家常小炒 — 家庭厨房、烟火气
   - 🍽️ 精致正餐 — 高级餐厅、暗调打光
   - 🥡 外卖展示 — 纯白背景、俯拍45度
   - 📱 探店打卡 — 网红风、高饱和度

3. **平台尺寸适配**
   - 美团店铺头图：750×350
   - 饿了么菜品图：640×640
   - 抖音封面：1080×1920
   - 小红书封面：1080×1440 (3:4)
   - 朋友圈正方：1080×1080
   - 自定义尺寸

4. **生成与下载**
   - 生成耗时约 5-15 秒，带加载动画
   - 原图 vs 生成图 左右对比滑动
   - 高清无水印下载（付费用户）
   - 一键保存到手机相册

5. **用户系统**
   - 微信一键登录（小程序端）
   - 邮箱/手机号注册（H5端，台湾/东南亚）
   - 积分余额显示

6. **积分系统**
   - 新用户赠送 5 张免费额度
   - 套餐购买（微信支付）
   - 积分消耗记录

**P1 — 第二版迭代：**
- 文字指令编辑（"加蒸汽"、"换木质餐盘"、"去掉左边的筷子"）
- AI 背景去除 + 自定义换背景
- 批量处理（一次上传多张）
- 品牌模板（锁定风格，保证全店统一）
- 生成历史记录 + 收藏

**P2 — 第三版：**
- 菜单模板生成（多张菜品组合排版）
- 短视频封面生成
- API 接口开放给第三方 SaaS
- 多语言（繁体中文、英语、泰语、越南语）

### 2.2 页面结构

```
TabBar（3个Tab）
├── 首页（创作）
│   ├── 大按钮：开始修图
│   ├── 风格预设快捷入口
│   └── 优秀作品展示（信任感）
│
├── 我的作品
│   ├── 生成历史列表（瀑布流）
│   ├── 点击查看大图 + 再次编辑
│   └── 批量下载
│
└── 我的
    ├── 用户信息
    ├── 积分余额 + 充值入口
    ├── 套餐管理
    ├── 使用教程
    └── 联系客服
```

---

## 三、技术实现详细方案

### 3.1 项目目录结构

```
plate-ai/
├── frontend/                    # uni-app 前端
│   ├── src/
│   │   ├── pages/
│   │   │   ├── index/           # 首页（创作入口）
│   │   │   ├── editor/          # 编辑页（选风格 + 预览）
│   │   │   ├── generating/      # 生成中（等待页）
│   │   │   ├── result/          # 结果页（对比 + 下载）
│   │   │   ├── gallery/         # 我的作品
│   │   │   ├── profile/         # 个人中心
│   │   │   ├── pricing/         # 套餐购买
│   │   │   └── login/           # 登录页
│   │   ├── components/
│   │   │   ├── StyleCard.vue    # 风格预设卡片
│   │   │   ├── ImageCompare.vue # 左右对比滑块
│   │   │   ├── CreditBadge.vue  # 积分徽章
│   │   │   └── LoadingAnim.vue  # 生成等待动画
│   │   ├── composables/
│   │   │   ├── useAuth.ts       # 登录逻辑
│   │   │   ├── useUpload.ts     # 图片上传
│   │   │   ├── useGenerate.ts   # 生成调用
│   │   │   └── useCredits.ts    # 积分管理
│   │   ├── stores/
│   │   │   └── user.ts          # Pinia 用户状态
│   │   ├── utils/
│   │   │   ├── api.ts           # HTTP 请求封装
│   │   │   ├── image.ts         # 图片压缩/格式处理
│   │   │   └── platform.ts      # 平台判断工具
│   │   ├── static/
│   │   │   └── styles/          # 预设风格示例图
│   │   ├── App.vue
│   │   ├── main.ts
│   │   ├── manifest.json        # uni-app 配置
│   │   ├── pages.json           # 页面路由
│   │   └── uni.scss             # 全局样式
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
│
├── worker/                      # Cloudflare Workers 后端
│   ├── src/
│   │   ├── index.ts             # 主入口 + 路由
│   │   ├── routes/
│   │   │   ├── auth.ts          # 认证相关
│   │   │   ├── upload.ts        # 图片上传
│   │   │   ├── generate.ts      # AI 生成
│   │   │   ├── credits.ts       # 积分管理
│   │   │   └── images.ts        # 图片查询/下载
│   │   ├── services/
│   │   │   ├── gemini.ts        # Google Gemini API 封装
│   │   │   ├── wechat.ts        # 微信登录/支付
│   │   │   └── storage.ts       # R2 存储操作
│   │   ├── middleware/
│   │   │   ├── auth.ts          # JWT 验证
│   │   │   ├── rateLimit.ts     # 限流
│   │   │   └── cors.ts          # 跨域
│   │   ├── db/
│   │   │   ├── schema.sql       # D1 表结构
│   │   │   └── migrations/      # 数据库迁移
│   │   ├── prompts/
│   │   │   └── styles.ts        # 风格预设 Prompt 模板
│   │   └── types.ts             # TypeScript 类型定义
│   ├── wrangler.toml            # Cloudflare 配置
│   ├── package.json
│   └── tsconfig.json
│
├── shared/                      # 前后端共享类型
│   └── types.ts
│
├── DEVELOPMENT_PLAN.md          # 本文件
├── CLAUDE.md                    # Codex 开发指令
└── package.json                 # Monorepo 根配置
```

### 3.2 数据库设计 (Cloudflare D1)

```sql
-- 用户表
CREATE TABLE users (
  id TEXT PRIMARY KEY,            -- nanoid
  wechat_openid TEXT UNIQUE,      -- 微信小程序 openid
  wechat_unionid TEXT,            -- 跨平台 unionid
  email TEXT UNIQUE,              -- H5/海外用户
  nickname TEXT,
  avatar_url TEXT,
  credits INTEGER DEFAULT 5,     -- 剩余积分（新用户送5张）
  plan TEXT DEFAULT 'free',       -- free/starter/business/brand
  plan_expires_at TEXT,           -- 套餐过期时间
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

-- 生成记录表
CREATE TABLE generations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  original_key TEXT NOT NULL,     -- R2 中原图的 key
  generated_key TEXT,             -- R2 中生成图的 key
  style_id TEXT NOT NULL,         -- 风格预设 ID
  platform_size TEXT,             -- 输出尺寸名称
  width INTEGER,
  height INTEGER,
  model TEXT,                     -- 使用的 Gemini 模型
  prompt TEXT,                    -- 实际发送的 prompt
  status TEXT DEFAULT 'pending',  -- pending/processing/done/failed
  cost_credits INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 积分交易记录
CREATE TABLE credit_transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  type TEXT NOT NULL,              -- purchase/consume/gift/refund
  amount INTEGER NOT NULL,         -- 正数增加，负数消耗
  balance_after INTEGER NOT NULL,
  reference_id TEXT,               -- 关联的订单ID或生成ID
  description TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 订单表（微信支付）
CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  plan TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,   -- 金额（分）
  payment_method TEXT DEFAULT 'wechat',
  wechat_transaction_id TEXT,
  status TEXT DEFAULT 'pending',   -- pending/paid/refunded
  created_at TEXT DEFAULT (datetime('now')),
  paid_at TEXT,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 索引
CREATE INDEX idx_users_openid ON users(wechat_openid);
CREATE INDEX idx_generations_user ON generations(user_id, created_at DESC);
CREATE INDEX idx_transactions_user ON credit_transactions(user_id, created_at DESC);
CREATE INDEX idx_orders_user ON orders(user_id, created_at DESC);
```

### 3.3 核心 API 设计

```
POST   /api/auth/wechat          微信登录（code → openid → JWT）
POST   /api/auth/email            邮箱注册/登录（H5/海外）

POST   /api/upload                上传原图 → R2，返回 image_key
POST   /api/generate              提交生成任务（image_key + style_id + size）
GET    /api/generate/:id          查询生成状态与结果

GET    /api/images                获取用户历史记录（分页）
GET    /api/images/:id            获取单张图片详情
DELETE /api/images/:id            删除记录

GET    /api/credits               查询积分余额
GET    /api/credits/transactions  积分流水

POST   /api/orders                创建购买订单
POST   /api/orders/wechat-notify  微信支付回调

GET    /api/styles                获取风格预设列表
```

### 3.4 AI 生成核心逻辑

**Prompt 工程 — 风格预设模板示例：**

```typescript
// worker/src/prompts/styles.ts

export const STYLES: Record<string, StylePreset> = {
  hotpot: {
    id: 'hotpot',
    name: '火锅盛宴',
    icon: '🔥',
    description: '热气氛围、暖色调、食材特写',
    prompt: `Transform this food photo into a professional restaurant menu image.
Style: Chinese hot pot feast atmosphere.
- Warm, inviting color temperature (3200K-3800K)
- Visible steam rising from the dish
- Rich, saturated reds and warm oranges
- Soft bokeh background suggesting a lively restaurant
- Dramatic top-down or 35-degree angle lighting
- Enhance the glossy, appetizing texture of the food
- Keep the food items exactly as they are, only enhance presentation
Output: High-quality, appetizing food photography suitable for a restaurant menu.`,
  },

  street_food: {
    id: 'street_food',
    name: '街头小吃',
    icon: '🍜',
    prompt: `Transform this food photo into vibrant street food photography.
Style: Chinese street food stall atmosphere.
- Bright, natural daylight feeling
- Slightly warm color grading
- Authentic street vendor background (blurred)
- Emphasis on texture and ingredients
- Casual, inviting composition
- Keep original food unchanged, enhance visual appeal
Output: Eye-catching street food image for social media and delivery apps.`,
  },

  // ... 其他 8 个预设
};

// 拼接最终 prompt
export function buildPrompt(style: StylePreset, size: PlatformSize): string {
  return `${style.prompt}

Aspect ratio: ${size.width}:${size.height}
Resolution: ${size.width}x${size.height}px
The generated image must maintain the exact same food items as the input photo.
Do not add, remove, or change any food items.`;
}
```

**Gemini API 调用封装：**

```typescript
// worker/src/services/gemini.ts

interface GenerateOptions {
  imageBase64: string;
  mimeType: string;
  style: StylePreset;
  size: PlatformSize;
  model?: 'gemini-2.5-flash-image' | 'gemini-3-pro-image-preview';
}

export async function generateFoodImage(
  apiKey: string,
  options: GenerateOptions
): Promise<{ imageBase64: string; mimeType: string }> {
  const { imageBase64, mimeType, style, size, model = 'gemini-2.5-flash-image' } = options;

  const prompt = buildPrompt(style, size);

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType,
                  data: imageBase64,
                },
              },
            ],
          },
        ],
        generationConfig: {
          responseModalities: ['IMAGE', 'TEXT'],
          imageMimeType: 'image/png',
        },
      }),
    }
  );

  const data = await response.json();

  // 从响应中提取生成的图片
  const imagePart = data.candidates[0].content.parts.find(
    (p: any) => p.inlineData?.mimeType?.startsWith('image/')
  );

  if (!imagePart) throw new Error('No image generated');

  return {
    imageBase64: imagePart.inlineData.data,
    mimeType: imagePart.inlineData.mimeType,
  };
}
```

### 3.5 微信支付集成要点

```typescript
// 小程序端调起支付
async function handlePurchase(planId: string) {
  // 1. 后端创建订单，返回微信支付参数
  const { prepayData } = await api.post('/api/orders', { plan: planId });

  // 2. 调起微信支付
  await uni.requestPayment({
    provider: 'wxpay',
    timeStamp: prepayData.timeStamp,
    nonceStr: prepayData.nonceStr,
    package: prepayData.package,
    signType: 'RSA',
    paySign: prepayData.paySign,
  });

  // 3. 支付成功，刷新积分
  await refreshCredits();
}
```

**微信支付回调在 Worker 端验签处理，更新订单状态和用户积分。**

### 3.6 Cloudflare 配置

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
database_id = "xxx"  # 创建后填入

[[r2_buckets]]
binding = "IMAGES"
bucket_name = "plate-ai-images"

[[kv_namespaces]]
binding = "CACHE"
id = "xxx"  # 创建后填入

# 环境变量（敏感信息用 wrangler secret 设置）
# wrangler secret put GEMINI_API_KEY
# wrangler secret put WECHAT_APP_SECRET
# wrangler secret put WECHAT_MCH_KEY
```

---

## 四、定价与商业模型

### 4.1 套餐设计

| 套餐 | 月费 | 积分 | 单价 | AI成本 | 毛利率 | 目标用户 |
|------|------|------|------|--------|--------|---------|
| 免费体验 | ¥0 | 5张（一次性） | - | - | - | 试用转化 |
| 小店版 | ¥29/月 | 30张 | ¥0.97 | ¥8.4 | 71% | 个体餐饮店 |
| 商户版 | ¥99/月 | 150张 | ¥0.66 | ¥42 | 58% | 连锁/多店 |
| 品牌版 | ¥299/月 | 500张 | ¥0.60 | ¥140 | 53% | 品牌餐饮/MCN |

### 4.2 成本结构（月均 1000 付费用户时）

| 项目 | 月成本 | 说明 |
|------|--------|------|
| Cloudflare Workers | $5 (¥36) | Paid plan |
| Cloudflare R2 | ~$5 (¥36) | 100GB 存储 |
| Cloudflare D1 | $0 | 免费额度足够 |
| Google Gemini API | ~¥8,400 | 30,000张 × ¥0.28 |
| 域名 + 备案 | ¥50 | 年均分摊 |
| **合计** | **~¥8,520** | |
| **预估月收入** | **~¥50,000** | 1000用户 × ¥50 ARPU |
| **毛利** | **~¥41,500 (83%)** | |

---

## 五、国际化扩展策略（台湾 + 东南亚）

### 5.1 架构上的准备（从 Day 1 做好）

```typescript
// 前端 i18n 配置
// frontend/src/locale/index.ts
const messages = {
  'zh-CN': { /* 简体中文 */ },
  'zh-TW': { /* 繁体中文 — 台湾 */ },
  'en':    { /* English — 新加坡/马来西亚 */ },
  'th':    { /* ไทย — 泰国 */ },
  'vi':    { /* Tiếng Việt — 越南 */ },
};
```

### 5.2 多地区适配

| 地区 | 支付方式 | 风格预设 | 平台适配 |
|------|---------|---------|---------|
| 大陆 | 微信支付、支付宝 | 中式餐饮 | 美团、饿了么、抖音、小红书 |
| 台湾 | 信用卡 (Stripe)、LINE Pay | 台式小吃、夜市、茶饮 | LINE、Uber Eats、foodpanda |
| 东南亚 | Stripe、GrabPay | 东南亚街头、咖喱、沙嗲 | Grab Food、GoFood、Shopee Food |

### 5.3 Cloudflare 的优势体现

- 大陆用户：通过 Cloudflare 香港/东京节点 + 微信小程序本身的网络
- 台湾用户：Cloudflare 台北节点，延迟 <20ms
- 东南亚用户：新加坡/曼谷/河内节点覆盖
- **零迁移成本**：同一套 Worker 代码，全球自动就近访问

---

## 六、一人 Codex 开发工作流

### 6.1 开发原则

```
1. 每个功能模块独立一个 Codex 会话，给清晰的 spec
2. 先写类型定义（shared/types.ts），前后端共享
3. 后端先行：API 写好 → 本地测试通过 → 再写前端
4. 小步提交：每完成一个 API 或页面就 commit
5. 用 CLAUDE.md 给 Codex 项目上下文和编码规范
```

### 6.2 Codex 任务拆分（按会话）

#### Phase 1：基础搭建（Week 1-2）

| # | Codex 会话任务 | 交付物 | 预计时间 |
|---|---------------|--------|---------|
| 1 | 初始化 monorepo：pnpm workspace + uni-app + wrangler | 可运行的空项目骨架 | 2h |
| 2 | D1 数据库 schema + migration 脚本 | schema.sql + seed 数据 | 1h |
| 3 | Worker 路由框架 + middleware（auth/cors/rateLimit） | 基础 API 骨架 | 3h |
| 4 | 微信登录 API（code→openid→JWT） | /api/auth/wechat 可用 | 3h |
| 5 | 图片上传 API（接收→压缩→存 R2） | /api/upload 可用 | 2h |
| 6 | uni-app 页面骨架 + TabBar + 路由 | 5个空页面可切换 | 2h |
| 7 | 登录页 + useAuth composable | 小程序端微信登录流程跑通 | 3h |

#### Phase 2：核心功能（Week 3-4）

| # | Codex 会话任务 | 交付物 | 预计时间 |
|---|---------------|--------|---------|
| 8 | Gemini API 封装 + 10个风格 Prompt | gemini.ts + styles.ts | 3h |
| 9 | 生成 API（上传图+风格→调 Gemini→存结果→返回） | /api/generate 完整流程 | 4h |
| 10 | 积分系统 API（扣减/查询/流水） | /api/credits 相关 | 2h |
| 11 | 首页 UI（风格预设网格 + 上传入口） | index 页面完成 | 3h |
| 12 | 编辑页 UI（选风格 + 选尺寸 + 预览） | editor 页面完成 | 3h |
| 13 | 生成等待页 + 结果对比页 | generating + result 页面 | 3h |
| 14 | 我的作品页（瀑布流 + 下载） | gallery 页面完成 | 2h |

#### Phase 3：支付与完善（Week 5-6）

| # | Codex 会话任务 | 交付物 | 预计时间 |
|---|---------------|--------|---------|
| 15 | 微信支付集成（创建订单+调起支付+回调） | 支付流程跑通 | 4h |
| 16 | 套餐购买页 UI | pricing 页面 | 2h |
| 17 | 个人中心页（积分/套餐/记录） | profile 页面 | 2h |
| 18 | 全局优化（加载状态/错误处理/空状态） | 体验完善 | 3h |
| 19 | Prompt 调优（用真实菜品图反复测试10个风格） | 高质量风格输出 | 4h |
| 20 | 小程序审核准备（隐私协议/用户协议/测试账号） | 提审材料 | 2h |

#### Phase 4：H5 + 上线（Week 7-8）

| # | Codex 会话任务 | 交付物 | 预计时间 |
|---|---------------|--------|---------|
| 21 | uni-app H5 端适配 + Cloudflare Pages 部署 | H5 版本上线 | 3h |
| 22 | H5 端邮箱注册/登录 + Stripe 支付（为海外准备） | 海外用户可用 | 4h |
| 23 | 小程序提审 + 修改审核反馈 | 小程序上线 | 2h |
| 24 | 数据埋点 + 简易后台（生成量/用户量/收入） | 运营看板 | 3h |

**总计：约 60 小时，一人全职约 2 周，兼职约 4-6 周**

### 6.3 CLAUDE.md 模板

```markdown
# CLAUDE.md — Codex 开发指引

## 项目概述
AI 美食修图工具，用户上传菜品照片，选择风格预设，调用 Google Gemini API 生成专业美食摄影图。

## 技术栈
- 前端：uni-app (Vue 3 + TypeScript + Pinia)
- 后端：Cloudflare Workers (TypeScript + Hono)
- 数据库：Cloudflare D1 (SQLite)
- 存储：Cloudflare R2
- AI：Google Gemini API
- 支付：微信支付（大陆）/ Stripe（海外）

## 编码规范
- 语言：TypeScript strict mode，不用 any
- 命名：文件 kebab-case，组件 PascalCase，变量 camelCase
- 前端：Vue 3 Composition API + <script setup>，用 composables 复用逻辑
- 后端：用 Hono 框架做路由，中间件模式
- 错误处理：API 统一返回 { success, data, error } 格式
- 注释语言：中文

## 目录结构
参见 DEVELOPMENT_PLAN.md 第三节

## API 规范
- RESTful，JSON 格式
- 认证：Bearer JWT
- 分页：?page=1&limit=20
- 错误码：400 参数错误 / 401 未认证 / 403 积分不足 / 500 服务器错误

## 关键约束
- 小程序主包 ≤ 1.5MB，使用分包加载
- 图片上传前压缩至 2MB 以内
- Gemini API key 存在 wrangler secret，不要硬编码
- 所有用户输入做校验和清洗
```

---

## 七、风险与应对

| 风险 | 影响 | 应对方案 |
|------|------|---------|
| Google API 大陆访问受限 | 生成失败 | Worker 部署在 Cloudflare 边缘，由 Worker 调用 Google API，用户不直接访问 Google |
| Gemini 生成质量不稳定 | 用户体验差 | Prompt 模板反复调优 + 质量检测（生成后 AI 评分，低于阈值重试） |
| 小程序审核被拒 | 延迟上线 | 提前准备隐私协议、AI 生成标识、测试账号；先用 H5 版本验证 |
| 微信支付审核慢 | 无法收款 | 初期用赠送积分运营；同时申请支付资质 |
| 单人开发进度风险 | 延期 | Codex 辅助 + 严格 MVP 范围，砍非核心功能 |
| Cloudflare Workers 限制 | CPU 时间/内存 | 图片处理放 Gemini 端；Worker 只做转发和业务逻辑，单次请求 <30s |

---

## 八、关键注意事项

### 8.1 大陆用户访问 Cloudflare

Cloudflare 在中国大陆没有节点（企业版除外），但：
- **微信小程序**：网络请求走微信自己的通道，不受墙影响，只需在小程序后台配置合法域名
- **H5 端**：Cloudflare 域名在大陆可访问但速度一般。解决方案：
  - 使用已备案域名 + Cloudflare DNS（灰色云，不走 CDN）+ 国内 CDN 加速静态资源
  - 或 H5 静态资源部署在国内 OSS/CDN，API 走 Cloudflare Worker

### 8.2 Google API 调用链路

```
用户手机 → 微信小程序 → Cloudflare Worker（海外边缘节点）→ Google Gemini API
                              ↑
                    用户感知不到 Google
                    Worker 做中转，无墙问题
```

这是选择 Cloudflare 的核心原因之一：**Worker 在海外节点运行，天然能访问 Google API，用户无需翻墙。**

---

## 九、立即开始的第一步

```bash
# 1. 创建项目
pnpm init
# 配置 pnpm-workspace.yaml

# 2. 创建 uni-app 项目
npx degit dcloudio/uni-preset-vue#vite-ts frontend
cd frontend && pnpm install

# 3. 创建 Cloudflare Worker 项目
npm create cloudflare@latest worker -- --type hello-world --ts

# 4. 创建 Cloudflare 资源
npx wrangler d1 create plate-ai-db
npx wrangler r2 bucket create plate-ai-images
npx wrangler kv namespace create CACHE

# 5. 获取 Google Gemini API Key
# https://aistudio.google.com/apikey

# 6. 设置 secrets
npx wrangler secret put GEMINI_API_KEY
```
