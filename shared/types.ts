// ============================================================
// PlateAI 前后端共享类型定义
// ============================================================

// --- User / 用户 ---

export type Plan = 'free' | 'starter' | 'business' | 'brand';

export interface User {
  id: string;
  wechat_openid?: string;
  wechat_unionid?: string;
  email?: string;
  nickname?: string;
  avatar_url?: string;
  credits: number;
  plan: Plan;
  plan_expires_at?: string;
  created_at: string;
  updated_at: string;
}

export interface UserPublic {
  id: string;
  nickname?: string;
  avatar_url?: string;
  credits: number;
  plan: Plan;
  plan_expires_at?: string;
}

// --- Style Presets / 风格预设 ---

export interface StylePreset {
  id: string;
  name: string;        // 中文名
  name_en: string;     // English name
  icon: string;        // Emoji
  description: string; // 中文描述
  prompt: string;      // Gemini prompt template
  category: 'chinese' | 'taiwanese' | 'southeast_asian' | 'universal';
  preview_url?: string;
}

// --- Platform Sizes / 平台尺寸 ---

export interface PlatformSize {
  id: string;
  name: string;        // e.g., "美团店铺头图"
  platform: string;    // e.g., "meituan"
  width: number;
  height: number;
  aspect_ratio: string; // e.g., "750:350"
}

export const PLATFORM_SIZES: PlatformSize[] = [
  { id: 'meituan_header', name: '美团店铺头图', platform: 'meituan', width: 750, height: 350, aspect_ratio: '15:7' },
  { id: 'eleme_dish', name: '饿了么菜品图', platform: 'eleme', width: 640, height: 640, aspect_ratio: '1:1' },
  { id: 'douyin_cover', name: '抖音封面', platform: 'douyin', width: 1080, height: 1920, aspect_ratio: '9:16' },
  { id: 'xiaohongshu_cover', name: '小红书封面', platform: 'xiaohongshu', width: 1080, height: 1440, aspect_ratio: '3:4' },
  { id: 'wechat_moments', name: '朋友圈正方', platform: 'wechat', width: 1080, height: 1080, aspect_ratio: '1:1' },
  { id: 'custom', name: '自定义尺寸', platform: 'custom', width: 0, height: 0, aspect_ratio: 'custom' },
];

// --- Generation / 生成记录 ---

export type GenerationStatus = 'pending' | 'processing' | 'done' | 'failed';
export type GeminiModel = 'gemini-2.5-flash-image' | 'gemini-3-pro-image-preview';
export type ModelTier = 'fast' | 'premium';

export interface Generation {
  id: string;
  user_id: string;
  original_key: string;
  generated_key?: string;
  style_id: string;
  platform_size: string;
  width: number;
  height: number;
  model: GeminiModel;
  prompt: string;
  status: GenerationStatus;
  cost_credits: number;
  created_at: string;
}

export interface GenerationResult {
  generation_id: string;
  status: GenerationStatus;
  original_url?: string;
  generated_url?: string;
  style_id: string;
  width: number;
  height: number;
  created_at: string;
  error?: string;
  credits_refunded?: boolean;
}

// --- Credits / 积分 ---

export type CreditTransactionType = 'purchase' | 'consume' | 'gift' | 'refund';

export interface CreditTransaction {
  id: string;
  user_id: string;
  type: CreditTransactionType;
  amount: number;           // 正数增加，负数消耗
  balance_after: number;
  reference_id?: string;
  description: string;
  created_at: string;
}

// --- Orders / 订单 ---

export type OrderStatus = 'pending' | 'paid' | 'refunded';
export type PaymentMethod = 'wechat' | 'stripe' | 'alipay';

export interface Order {
  id: string;
  user_id: string;
  plan: Plan;
  amount_cents: number;
  payment_method: PaymentMethod;
  wechat_transaction_id?: string;
  status: OrderStatus;
  created_at: string;
  paid_at?: string;
}

// --- Plan Config / 套餐配置 ---

export interface PlanConfig {
  id: Plan;
  name: string;
  price_cents: number;       // 月费（分）
  credits_per_month: number;
  features: string[];
}

export const PLAN_CONFIGS: PlanConfig[] = [
  {
    id: 'free',
    name: '免费体验',
    price_cents: 0,
    credits_per_month: 0,     // 一次性赠送 5 张，非月度
    features: ['所有风格预设', '含水印'],
  },
  {
    id: 'starter',
    name: '小店版',
    price_cents: 2900,
    credits_per_month: 30,
    features: ['所有风格预设', '无水印下载', '生成历史'],
  },
  {
    id: 'business',
    name: '商户版',
    price_cents: 9900,
    credits_per_month: 150,
    features: ['所有风格预设', '无水印下载', '生成历史', '批量处理'],
  },
  {
    id: 'brand',
    name: '品牌版',
    price_cents: 29900,
    credits_per_month: 500,
    features: ['所有风格预设', '无水印下载', '生成历史', '批量处理', '品牌模板', 'API 接口'],
  },
];

// --- API Request/Response Types ---

export interface ApiResponse<T> {
  success: boolean;
  data: T | null;
  error: { code: string; message: string } | null;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  has_more: boolean;
}

// Auth
export interface WechatLoginRequest {
  code: string;
}

export interface EmailAuthRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  user: UserPublic;
  isNewUser: boolean;
}

// Upload
export interface UploadResponse {
  image_key: string;
  width: number;
  height: number;
  size_bytes: number;
  mime_type: string;
}

// Generate
export interface GenerateRequest {
  image_key: string;
  style_id: string;
  platform_size: string;
  model?: ModelTier;
  custom_width?: number;
  custom_height?: number;
}

export interface GenerateResponse {
  generation_id: string;
  status: GenerationStatus;
  estimated_seconds: number;
}

// Orders
export interface CreateOrderRequest {
  plan: Exclude<Plan, 'free'>;
}

export interface CreateOrderResponse {
  order_id: string;
  amount_cents: number;
  prepay_data: {
    timeStamp: string;
    nonceStr: string;
    package: string;
    signType: string;
    paySign: string;
  };
}
