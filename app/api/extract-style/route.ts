import { NextRequest, NextResponse } from "next/server";
import { chatVision } from "@/lib/ark";
import {
  STYLE_EXTRACTION_SYSTEM,
  buildStyleExtractionUserText,
} from "@/lib/prompt";

export const runtime = "nodejs";
export const maxDuration = 120;

interface ExtractBody {
  image?: string; // data URL 或 http(s) URL（单图，兼容旧调用）
  images?: string[]; // 多张参考图（优先生效）
  styleHint?: string; // 期望风格关键词（可选）
  systemPrompt?: string; // 可选：前端外显并编辑后的系统提示词
  userPrompt?: string; // 可选：前端外显并编辑后的用户提示词
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as ExtractBody;

    const images = (
      body.images && body.images.length > 0
        ? body.images
        : body.image
        ? [body.image]
        : []
    ).filter((u): u is string => Boolean(u));

    if (images.length === 0) {
      return NextResponse.json(
        { error: "请先上传至少一张参考图。" },
        { status: 400 }
      );
    }

    const description = await chatVision({
      systemPrompt:
        body.systemPrompt && body.systemPrompt.trim()
          ? body.systemPrompt.trim()
          : STYLE_EXTRACTION_SYSTEM,
      userText:
        body.userPrompt && body.userPrompt.trim()
          ? body.userPrompt.trim()
          : buildStyleExtractionUserText(body.styleHint),
      images,
      temperature: 0.7,
    });

    return NextResponse.json({ description });
  } catch (err) {
    const message = err instanceof Error ? err.message : "画风提炼失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
