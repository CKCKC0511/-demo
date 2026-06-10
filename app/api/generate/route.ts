import { NextRequest, NextResponse } from "next/server";
import { generateImage } from "@/lib/ark";
import { buildPortraitPrompt } from "@/lib/prompt";

export const runtime = "nodejs";
export const maxDuration = 120;

interface GenerateBody {
  styleText?: string;
  styleDescription?: string;
  description?: string;
  styleImage?: string; // data URL 或 http(s) URL
  refImage?: string; // data URL 或 http(s) URL
  images?: string[]; // 可选：通用参考图数组（文+图生图用），传入则优先使用
  size?: string;
  prompt?: string; // 可选：前端外显并编辑后的提示词，传入则直接使用
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as GenerateBody;

    let images: string[] = [];
    if (Array.isArray(body.images) && body.images.length > 0) {
      // 通用参考图数组（文+图生图）优先
      images = body.images.filter((u) => typeof u === "string" && u);
    } else {
      // 参考图（角色一致性）放前面，风格图放后面
      if (body.refImage) images.push(body.refImage);
      if (body.styleImage) images.push(body.styleImage);
    }

    // 前端传入编辑后的提示词则直接使用，否则按输入自动拼装
    const prompt =
      body.prompt && body.prompt.trim()
        ? body.prompt.trim()
        : buildPortraitPrompt({
            styleText: body.styleText,
            styleDescription: body.styleDescription,
            description: body.description,
            hasStyleImage: Boolean(body.styleImage),
            hasRefImage: Boolean(body.refImage),
          });

    const result = await generateImage({
      prompt,
      images: images.length > 0 ? images : undefined,
      size: body.size || "2K",
      watermark: false,
    });

    return NextResponse.json({
      prompt,
      images: result.map((i) => i.url || (i.b64_json ? `data:image/png;base64,${i.b64_json}` : "")),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "生成失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
