// 火山方舟（Volcengine Ark）API 封装
// 文档：https://www.volcengine.com/docs/82379/1666946

const ARK_BASE_URL =
  process.env.ARK_BASE_URL || "https://ark.cn-beijing.volces.com/api/v3";

// 生图模型：Seedream 5.0（支持文生图 / 图生图 / 多图融合 / 参考生图）
export const SEEDREAM_MODEL =
  process.env.ARK_IMAGE_MODEL || "seedream-5-0-260128";

// 视觉理解模型：用于画风提炼（看图说话）
export const VISION_MODEL =
  process.env.ARK_VISION_MODEL || "doubao-seed-1-6-250615";

function getApiKey(): string {
  const key = process.env.ARK_API_KEY;
  if (!key) {
    throw new Error(
      "未配置 ARK_API_KEY。请在项目根目录创建 .env.local 并填入火山方舟的 API Key。"
    );
  }
  return key;
}

export interface GenerateImageParams {
  prompt: string;
  // 参考图 / 风格图，URL 或 data URL(base64) 均可，最多 10 张
  images?: string[];
  size?: string; // Seedream 4.5: "2K" | "4K" 或 "宽x高"
  watermark?: boolean;
}

export interface GeneratedImage {
  url?: string;
  b64_json?: string;
}

export async function generateImage(
  params: GenerateImageParams
): Promise<GeneratedImage[]> {
  const apiKey = getApiKey();

  const body: Record<string, unknown> = {
    model: SEEDREAM_MODEL,
    prompt: params.prompt,
    size: params.size || "2K",
    response_format: "url",
    watermark: params.watermark ?? false,
    sequential_image_generation: "disabled",
  };

  if (params.images && params.images.length > 0) {
    // 单图传字符串，多图传数组
    body.image = params.images.length === 1 ? params.images[0] : params.images;
  }

  const res = await fetch(`${ARK_BASE_URL}/images/generations`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const msg =
      data?.error?.message || data?.message || `生图接口返回 ${res.status}`;
    throw new Error(msg);
  }

  const list = (data?.data || []) as GeneratedImage[];
  if (list.length === 0) {
    throw new Error("生图接口未返回任何图片。");
  }
  return list;
}

type VisionContent =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export interface ChatVisionParams {
  systemPrompt: string;
  userText: string;
  images?: string[]; // URL 或 data URL
  temperature?: number;
  // 是否开启深度思考：默认关闭（更快）；反推提示词等需要更高细节捕捉的任务可开启
  enableThinking?: boolean;
}

// token 用量（input = prompt_tokens，含图片折算；output = completion_tokens）
export interface VisionUsage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

export interface ChatVisionResult {
  text: string;
  usage?: VisionUsage;
}

// 返回文本 + token 用量的版本；chatVision 在其上封装，仅取文本，兼容旧调用方。
export async function chatVisionDetailed(
  params: ChatVisionParams
): Promise<ChatVisionResult> {
  const apiKey = getApiKey();

  const userContent: VisionContent[] = [];
  for (const img of params.images || []) {
    userContent.push({ type: "image_url", image_url: { url: img } });
  }
  userContent.push({ type: "text", text: params.userText });

  const res = await fetch(`${ARK_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: VISION_MODEL,
      temperature: params.temperature ?? 0.7,
      // 默认关闭深度思考（简介/画风提炼无需长链推理，降低延迟）；
      // 反推提示词这类需要更高细节捕捉的任务可传 enableThinking 开启
      thinking: { type: params.enableThinking ? "enabled" : "disabled" },
      messages: [
        { role: "system", content: params.systemPrompt },
        { role: "user", content: userContent },
      ],
    }),
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const msg =
      data?.error?.message || data?.message || `视觉模型返回 ${res.status}`;
    throw new Error(msg);
  }

  const text: string | undefined = data?.choices?.[0]?.message?.content;
  if (!text) {
    throw new Error("视觉模型未返回内容。");
  }

  const u = data?.usage;
  const usage: VisionUsage | undefined = u
    ? {
        prompt_tokens: Number(u.prompt_tokens) || 0,
        completion_tokens: Number(u.completion_tokens) || 0,
        total_tokens: Number(u.total_tokens) || 0,
      }
    : undefined;

  return { text: text.trim(), usage };
}

export async function chatVision(params: ChatVisionParams): Promise<string> {
  const { text } = await chatVisionDetailed(params);
  return text;
}
