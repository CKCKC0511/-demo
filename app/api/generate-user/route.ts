import { NextRequest, NextResponse } from "next/server";
import { generateImage } from "@/lib/ark";
import { buildUserPortraitPrompt, CharacterInfo } from "@/lib/prompt";

export const runtime = "nodejs";
export const maxDuration = 120;

interface GenUserBody extends Partial<CharacterInfo> {
  profile?: string; // 用户简介（上一步生成，可编辑）
  characterPortrait?: string; // 角色立绘，作为风格参考图（输入图1）
  size?: string;
  prompt?: string; // 可选：外显并编辑后的提示词
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as GenUserBody;

    if (!body.characterPortrait) {
      return NextResponse.json(
        { error: "缺少角色立绘，请先在「角色立绘生成」中生成并应用。" },
        { status: 400 }
      );
    }
    if (!body.profile || !body.profile.trim()) {
      return NextResponse.json(
        { error: "请先生成用户简介。" },
        { status: 400 }
      );
    }
    if (!body.gender) {
      return NextResponse.json({ error: "请填写角色性别。" }, { status: 400 });
    }

    const info: CharacterInfo = {
      gender: body.gender,
      name: body.name,
      bio: body.bio,
      opening: body.opening,
    };

    // 前端编辑后的提示词优先；否则按用户简介 + 角色信息自动拼装
    const prompt =
      body.prompt && body.prompt.trim()
        ? body.prompt.trim()
        : buildUserPortraitPrompt(body.profile, info);

    // 角色立绘作为风格参考图（输入图1），保证与角色立绘风格统一
    const result = await generateImage({
      prompt,
      images: [body.characterPortrait],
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
