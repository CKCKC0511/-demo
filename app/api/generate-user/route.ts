import { NextRequest, NextResponse } from "next/server";
import { generateImage } from "@/lib/ark";
import { buildUserPortraitPrompt, CharacterInfo } from "@/lib/prompt";

export const runtime = "nodejs";
export const maxDuration = 120;

interface GenUserBody extends Partial<CharacterInfo> {
  styleText?: string; // 角色立绘提炼出的画风文字（用于保持同一画风）
  size?: string;
  prompt?: string; // 可选：外显并编辑后的提示词
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as GenUserBody;

    if (!body.gender) {
      return NextResponse.json({ error: "请填写角色性别。" }, { status: 400 });
    }

    const info: CharacterInfo = {
      gender: body.gender,
      name: body.name,
      bio: body.bio,
      opening: body.opening,
    };

    // 前端编辑后的提示词优先；否则按画风文字 + 角色信息自动拼装
    const prompt =
      body.prompt && body.prompt.trim()
        ? body.prompt.trim()
        : buildUserPortraitPrompt(body.styleText || "", info);

    // 纯文生图，不传角色立绘作为图像参考，避免参考图把用户性别 / 长相带偏
    const result = await generateImage({
      prompt,
      size: body.size || "2K",
      watermark: false,
    });

    return NextResponse.json({
      prompt,
      images: result.map(
        (i) => i.url || (i.b64_json ? `data:image/png;base64,${i.b64_json}` : "")
      ),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "用户立绘生成失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
