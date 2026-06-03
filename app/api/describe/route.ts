import { NextRequest, NextResponse } from "next/server";
import { chatVision } from "@/lib/ark";
import {
  IMAGE_DESCRIBE_SYSTEM,
  buildImageDescribeUserText,
} from "@/lib/prompt";

export const runtime = "nodejs";
export const maxDuration = 120;

interface DescribeBody {
  image?: string; // data URL 或 http(s) URL（必填）
  focusHint?: string; // 侧重/补充要求（可选）
  systemPrompt?: string; // 可选：前端外显并编辑后的系统提示词
  userPrompt?: string; // 可选：前端外显并编辑后的用户提示词
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as DescribeBody;

    if (!body.image) {
      return NextResponse.json(
        { error: "请先上传一张图片。" },
        { status: 400 }
      );
    }

    const description = await chatVision({
      systemPrompt:
        body.systemPrompt && body.systemPrompt.trim()
          ? body.systemPrompt.trim()
          : IMAGE_DESCRIBE_SYSTEM,
      userText:
        body.userPrompt && body.userPrompt.trim()
          ? body.userPrompt.trim()
          : buildImageDescribeUserText(body.focusHint),
      images: [body.image],
      temperature: 0.6,
      // 反推提示词需要更细致地捕捉画面细节，开启深度思考（更准，稍慢）
      enableThinking: true,
    });

    return NextResponse.json({ description });
  } catch (err) {
    const message = err instanceof Error ? err.message : "图片转文字失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
