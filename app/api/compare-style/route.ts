import { NextRequest, NextResponse } from "next/server";
import { chatVision } from "@/lib/ark";
import {
  STYLE_COMPARE_SYSTEM,
  buildStyleCompareUserText,
} from "@/lib/prompt";

export const runtime = "nodejs";
export const maxDuration = 120;

interface CompareBody {
  image1?: string; // 基准图（图1），data URL 或 http(s) URL
  image2?: string; // 对比图（图2）
  focusHint?: string; // 侧重/补充要求（可选）
  systemPrompt?: string; // 可选：前端外显并编辑后的系统提示词
  userPrompt?: string; // 可选：前端外显并编辑后的用户提示词
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as CompareBody;

    if (!body.image1 || !body.image2) {
      return NextResponse.json(
        { error: "请同时上传图1与图2。" },
        { status: 400 }
      );
    }

    const result = await chatVision({
      systemPrompt:
        body.systemPrompt && body.systemPrompt.trim()
          ? body.systemPrompt.trim()
          : STYLE_COMPARE_SYSTEM,
      userText:
        body.userPrompt && body.userPrompt.trim()
          ? body.userPrompt.trim()
          : buildStyleCompareUserText(body.focusHint),
      // 顺序很重要：图1 在前、图2 在后，与提示词中的「图1 / 图2」对应
      images: [body.image1, body.image2],
      temperature: 0.5,
      // 风格细节对比需要更细致的观察，开启深度思考
      enableThinking: true,
    });

    return NextResponse.json({ result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "风格对比失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
