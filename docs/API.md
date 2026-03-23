# API Reference / API 接口文档

Base URL: `https://api.plateai.com` (production) / `http://localhost:8787` (local)

## Authentication

All authenticated endpoints require:
```
Authorization: Bearer <JWT_TOKEN>
```

### Response Format

All endpoints return:
```json
{
  "success": true,
  "data": { ... },
  "error": null
}
```

On error:
```json
{
  "success": false,
  "data": null,
  "error": {
    "code": "INSUFFICIENT_CREDITS",
    "message": "Not enough credits to generate image"
  }
}
```

---

## Endpoints

### Auth / 认证

#### `POST /api/auth/wechat`

WeChat Mini Program login.

**Request:**
```json
{
  "code": "0a3Xxx000abc123"   // wx.login() 返回的 code
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "user": {
      "id": "usr_abc123",
      "nickname": null,
      "credits": 5,
      "plan": "free"
    },
    "isNewUser": true
  }
}
```

#### `POST /api/auth/email`

Email registration/login (for H5 and international users).

**Request:**
```json
{
  "email": "user@example.com",
  "password": "securepassword"
}
```

**Response:** Same format as WeChat auth.

---

### Upload / 图片上传

#### `POST /api/upload`

Upload an original food photo. Requires authentication.

**Request:** `multipart/form-data`
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `image` | File | Yes | JPG/PNG/HEIC, max 10MB (compressed to 2MB on client) |

**Response:**
```json
{
  "success": true,
  "data": {
    "image_key": "orig/usr_abc123/img_xyz789.jpg",
    "width": 1920,
    "height": 1080,
    "size_bytes": 1843200,
    "mime_type": "image/jpeg"
  }
}
```

---

### Generate / AI 生成

#### `POST /api/generate`

Submit an AI generation task. Deducts 1 credit.

**Request:**
```json
{
  "image_key": "orig/usr_abc123/img_xyz789.jpg",
  "style_id": "hotpot",
  "platform_size": "meituan_header",
  "model": "fast"           // "fast" (default) | "premium"
}
```

| `model` value | Gemini Model | Cost | Quality |
|---------------|-------------|------|---------|
| `"fast"` | gemini-2.5-flash-image | 1 credit | Good |
| `"premium"` | gemini-3-pro-image-preview | 2 credits | Excellent |

**Response:**
```json
{
  "success": true,
  "data": {
    "generation_id": "gen_abc123",
    "status": "processing",
    "estimated_seconds": 10
  }
}
```

#### `GET /api/generate/:id`

Poll generation status.

**Response (processing):**
```json
{
  "success": true,
  "data": {
    "generation_id": "gen_abc123",
    "status": "processing",
    "progress": 0.6
  }
}
```

**Response (done):**
```json
{
  "success": true,
  "data": {
    "generation_id": "gen_abc123",
    "status": "done",
    "original_url": "https://images.plateai.com/orig/...",
    "generated_url": "https://images.plateai.com/gen/...",
    "style_id": "hotpot",
    "width": 750,
    "height": 350,
    "created_at": "2026-03-23T10:30:00Z"
  }
}
```

**Response (failed):**
```json
{
  "success": true,
  "data": {
    "generation_id": "gen_abc123",
    "status": "failed",
    "error": "Content policy violation",
    "credits_refunded": true
  }
}
```

---

### Images / 图片管理

#### `GET /api/images`

Get user's generation history. Paginated.

**Query Parameters:**
| Param | Default | Description |
|-------|---------|-------------|
| `page` | 1 | Page number |
| `limit` | 20 | Items per page (max 50) |
| `status` | `done` | Filter: `done` / `all` |

**Response:**
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "generation_id": "gen_abc123",
        "original_url": "https://...",
        "generated_url": "https://...",
        "style_id": "hotpot",
        "platform_size": "meituan_header",
        "width": 750,
        "height": 350,
        "created_at": "2026-03-23T10:30:00Z"
      }
    ],
    "total": 45,
    "page": 1,
    "limit": 20,
    "has_more": true
  }
}
```

#### `GET /api/images/:id`

Get single image details.

#### `DELETE /api/images/:id`

Delete a generation record and associated images from R2.

---

### Credits / 积分

#### `GET /api/credits`

Get current credit balance.

**Response:**
```json
{
  "success": true,
  "data": {
    "credits": 23,
    "plan": "starter",
    "plan_expires_at": "2026-04-23T00:00:00Z"
  }
}
```

#### `GET /api/credits/transactions`

Get credit transaction history.

**Query Parameters:** `page`, `limit`

**Response:**
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "txn_001",
        "type": "consume",
        "amount": -1,
        "balance_after": 23,
        "description": "生成图片: 火锅盛宴风格",
        "reference_id": "gen_abc123",
        "created_at": "2026-03-23T10:30:00Z"
      },
      {
        "id": "txn_000",
        "type": "purchase",
        "amount": 30,
        "balance_after": 24,
        "description": "购买小店版套餐",
        "reference_id": "ord_xyz789",
        "created_at": "2026-03-01T08:00:00Z"
      }
    ],
    "total": 2,
    "page": 1,
    "limit": 20,
    "has_more": false
  }
}
```

---

### Orders / 订单与支付

#### `POST /api/orders`

Create a purchase order and get WeChat Pay parameters.

**Request:**
```json
{
  "plan": "starter"    // "starter" | "business" | "brand"
}
```

**Response (WeChat Mini Program):**
```json
{
  "success": true,
  "data": {
    "order_id": "ord_xyz789",
    "amount_cents": 2900,
    "prepay_data": {
      "timeStamp": "1679558400",
      "nonceStr": "abc123def456",
      "package": "prepay_id=wx23...",
      "signType": "RSA",
      "paySign": "MEUCIQDx..."
    }
  }
}
```

#### `POST /api/orders/wechat-notify`

WeChat Pay callback endpoint (called by WeChat, not by client).

---

### Styles / 风格预设

#### `GET /api/styles`

Get all available style presets.

**Response:**
```json
{
  "success": true,
  "data": {
    "styles": [
      {
        "id": "hotpot",
        "name": "火锅盛宴",
        "name_en": "Hotpot Feast",
        "icon": "🔥",
        "description": "热气氛围、暖色调、食材特写",
        "preview_url": "https://...",
        "category": "chinese"
      }
    ]
  }
}
```

---

## Error Codes

| HTTP | Code | Description |
|------|------|-------------|
| 400 | `INVALID_PARAMS` | Missing or invalid request parameters |
| 400 | `INVALID_IMAGE` | Unsupported image format or too large |
| 401 | `UNAUTHORIZED` | Missing or invalid JWT token |
| 403 | `INSUFFICIENT_CREDITS` | Not enough credits |
| 403 | `PLAN_EXPIRED` | Subscription has expired |
| 404 | `NOT_FOUND` | Resource not found |
| 429 | `RATE_LIMITED` | Too many requests (max 10/min) |
| 500 | `GENERATION_FAILED` | AI generation failed |
| 500 | `INTERNAL_ERROR` | Unexpected server error |

## Rate Limits

| Endpoint | Limit |
|----------|-------|
| `/api/auth/*` | 5 req/min |
| `/api/upload` | 10 req/min |
| `/api/generate` | 5 req/min |
| All other | 30 req/min |
