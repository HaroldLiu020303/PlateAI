# Business Model / 商业模型

## Market Analysis / 市场分析

### Target Market Size

- 中国餐饮门店数：**约 900 万家**（2024 中国餐饮报告）
- 其中使用外卖平台的：**约 600 万家**
- 有菜品修图需求的（需频繁更新图片）：**约 200 万家**
- 初期可触达（通过线上推广）：**约 20 万家**
- 转化率 1-3%：**目标首年 2,000-6,000 付费用户**

### Competitive Landscape / 竞品分析

| 竞品 | 价格 | 优劣势 |
|------|------|--------|
| 专业摄影师 | ¥500-2000/道菜 | 高质量，但贵且慢 |
| 美图秀秀等修图 App | 免费/会员 | 通用修图，无美食专业优化 |
| Canva | ¥30-100/月 | 模板设计，不做 AI 修图 |
| PlatePhoto (国外) | $5-20/月 | 英文界面，不适配中国平台 |
| **PlateAI（我们）** | ¥29-299/月 | **专注中式美食 + 适配中国平台尺寸** |

**核心差异化：**
1. 专为中式美食场景设计的 AI 风格
2. 一键适配美团/饿了么/抖音/小红书尺寸
3. 微信小程序原生体验 + 微信支付
4. 价格远低于专业摄影

---

## Pricing Strategy / 定价策略

### Subscription Tiers

```
┌─────────────┬──────────────┬──────────────┬──────────────┐
│  免费体验    │   小店版      │   商户版      │   品牌版      │
│             │  Starter     │  Business    │  Brand       │
│             │              │              │              │
│  ¥0         │  ¥29/月      │  ¥99/月      │  ¥299/月     │
│  5张(一次性) │  30张/月     │  150张/月    │  500张/月    │
│             │              │              │              │
│  体验转化    │  个体餐饮店   │  连锁/多店    │  品牌/MCN    │
│             │              │              │              │
│  所有风格    │  所有风格     │  所有风格     │  所有风格     │
│  含水印      │  无水印      │  无水印       │  无水印      │
│             │              │  批量处理     │  批量处理     │
│             │              │              │  品牌模板     │
│             │              │              │  API 接口     │
└─────────────┴──────────────┴──────────────┴──────────────┘
```

### Pricing Rationale

- **¥29/月** — 低于一次外卖配送费，几乎无决策门槛
- **¥99/月** — 相当于一道菜的食材成本，连锁店可接受
- **¥299/月** — 不到专业摄影一道菜的价格，品牌方预算内

---

## Unit Economics / 单位经济学

### Per-Image Cost Breakdown

| Component | Cost (Fast Mode) | Cost (Premium Mode) |
|-----------|-----------------|-------------------|
| Gemini API | ¥0.28 | ¥0.48 |
| R2 Storage (original + generated) | ¥0.001 | ¥0.001 |
| Worker Compute | ¥0.0001 | ¥0.0001 |
| **Total per image** | **¥0.28** | **¥0.48** |

### Per-User Economics (Starter Plan)

| Metric | Value |
|--------|-------|
| Monthly revenue | ¥29 |
| Average images/mo | 25 (of 30 allowed) |
| AI cost | ¥7.0 (25 × ¥0.28) |
| Infra cost (allocated) | ¥0.10 |
| **Gross profit** | **¥21.90** |
| **Gross margin** | **75.5%** |

### Revenue Projections / 营收预测

#### Conservative Scenario (保守场景)

| Month | Free Users | Paid Users | MRR (月收入) | Cumulative Revenue |
|-------|-----------|-----------|-------------|-------------------|
| M1 | 500 | 20 | ¥1,160 | ¥1,160 |
| M3 | 2,000 | 100 | ¥5,800 | ¥12,760 |
| M6 | 5,000 | 350 | ¥20,300 | ¥70,060 |
| M12 | 10,000 | 1,000 | ¥50,000 | ¥300,000 |

*Assumptions: 4% free→paid conversion, ARPU ¥50, 5% monthly churn*

#### Optimistic Scenario (乐观场景)

| Month | Free Users | Paid Users | MRR | Cumulative Revenue |
|-------|-----------|-----------|-----|-------------------|
| M1 | 1,000 | 50 | ¥2,900 | ¥2,900 |
| M3 | 5,000 | 300 | ¥17,400 | ¥35,700 |
| M6 | 15,000 | 1,200 | ¥69,600 | ¥230,100 |
| M12 | 30,000 | 4,000 | ¥200,000 | ¥1,200,000 |

### Cost Structure at 1,000 Paid Users

| Item | Monthly Cost | % of Revenue |
|------|-------------|-------------|
| Google Gemini API | ¥8,400 | 16.8% |
| Cloudflare Workers (Paid) | ¥36 | 0.07% |
| Cloudflare R2 (~100GB) | ¥36 | 0.07% |
| Cloudflare D1 | ¥0 | 0% |
| Domain + misc | ¥50 | 0.1% |
| **Total COGS** | **¥8,522** | **17.0%** |
| **Gross Profit** | **¥41,478** | **83.0%** |

---

## Growth Strategy / 增长策略

### Phase 1: MVP Launch (Month 1-2)

**Channel: WeChat Ecosystem**
- 微信小程序上线，朋友圈分享裂变
- 新用户免费 5 张试用
- 种子用户：找 50 家餐饮店老板免费试用，收集反馈

### Phase 2: Content Marketing (Month 3-6)

**Channel: 短视频 + 社区**
- 抖音/小红书：发布"修图前后对比"短视频
- 美食博主合作：免费提供工具换内容曝光
- 知乎：回答餐饮运营相关问题
- 微信公众号：餐饮营销干货 + 产品植入

### Phase 3: B2B Sales (Month 6-12)

**Channel: 直接销售**
- 联系连锁餐饮品牌，提供定制方案
- 与美团/饿了么服务商合作
- 参加餐饮行业展会

### Phase 4: International (Month 12+)

- H5 版本面向台湾市场
- 增加繁体中文 + 台式美食风格
- 接入 Stripe 支付
- 东南亚市场（英语/泰语/越南语）

---

## Key Metrics to Track / 核心指标

| Category | Metric | Target |
|----------|--------|--------|
| Acquisition | Daily new users | 50+ by M3 |
| Activation | Free→first generation | >70% |
| Conversion | Free→paid | >4% |
| Retention | 30-day paid retention | >80% |
| Revenue | MRR | ¥50K by M12 |
| Economics | Gross margin | >70% |
| Product | Avg generation time | <10s |
| Product | Generation success rate | >95% |
| Satisfaction | User rating (5-star) | >4.5 |

---

## Break-Even Analysis / 盈亏平衡

**Fixed costs:** ~¥0 (all usage-based)

**Variable cost per user:** ~¥8.5/month (at Starter plan usage)

**Break-even:** From Day 1 (SaaS with no fixed infrastructure costs)

**Time to ¥10K MRR:** ~Month 4-5 (conservative)

This is a capital-efficient business that can be profitable from the first paying user.
