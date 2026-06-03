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
  characterPortrait?: string; // 已应用的角色立绘（URL 或 data URL）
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
      systemPrompt: USER_PROFILE_SYSTEM,
      userText: buildUserProfileUserText(info),
      images: [body.characterPortrait],
      temperature: 0.8,
    });

    return NextResponse.json({ profile });
  } catch (err) {
    const message = err instanceof Error ? err.message : "用户简介生成失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
