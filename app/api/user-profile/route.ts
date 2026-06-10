import { NextRequest, NextResponse } from "next/server";
import { chatVision } from "@/lib/ark";
import {
  USER_PROFILE_SYSTEM,
  buildUserProfileUserText,
  CharacterInfo,
} from "@/lib/prompt";

export const runtime = "nodejs";
export const maxDuration = 120;

interface ProfileBody extends Partial<CharacterInfo> {
  characterPortrait?: string; // 角色立绘（URL 或 data URL，可来自应用或手动上传）
  systemPrompt?: string; // 可选：外显并编辑后的系统提示词
  userPrompt?: string; // 可选：外显并编辑后的用户提示词
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as ProfileBody;

    if (!body.characterPortrait) {
      return NextResponse.json(
        { error: "缺少角色立绘，请先在「角色立绘生成」中生成并应用。" },
        { status: 400 }
      );
    }
    if (!body.gender) {
      return NextResponse.json(
        { error: "请填写角色性别。" },
        { status: 400 }
      );
    }

    const info: CharacterInfo = {
      gender: body.gender,
      name: body.name,
      bio: body.bio,
      opening: body.opening,
    };

    const profile = await chatVision({
      systemPrompt:
        body.systemPrompt && body.systemPrompt.trim()
          ? body.systemPrompt.trim()
          : USER_PROFILE_SYSTEM,
      userText:
        body.userPrompt && body.userPrompt.trim()
          ? body.userPrompt.trim()
          : buildUserProfileUserText(info),
      images: [body.characterPortrait],
      temperature: 0.8,
    });

    return NextResponse.json({ profile });
  } catch (err) {
    const message = err instanceof Error ? err.message : "用户简介生成失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
