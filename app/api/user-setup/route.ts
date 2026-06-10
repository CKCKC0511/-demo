import { NextRequest, NextResponse } from "next/server";
import { chatVisionDetailed } from "@/lib/ark";
import {
  USER_STYLE_SET_SYSTEM,
  buildUserStyleSetUserText,
  type CharacterInfo,
  type UserSet,
} from "@/lib/prompt";

export const runtime = "nodejs";
export const maxDuration = 120;

interface SetupBody extends Partial<CharacterInfo> {
  image?: string; // 角色立绘，data URL 或 http(s) URL（必填）
  systemPrompt?: string; // 可选：外显并编辑后的系统提示词
  userPrompt?: string; // 可选：外显并编辑后的用户提示词
}

// 从模型输出里尽量稳妥地解析出 JSON 对象（容忍 ```json 包裹或前后多余文本）
function parseJsonLoose(text: string): Record<string, unknown> | null {
  const stripped = text
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/i, "")
    .trim();
  try {
    return JSON.parse(stripped);
  } catch {
    const start = stripped.indexOf("{");
    const end = stripped.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(stripped.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as SetupBody;

    if (!body.image) {
      return NextResponse.json(
        { error: "请先上传或应用一张角色立绘。" },
        { status: 400 }
      );
    }

    const info: CharacterInfo = {
      gender: body.gender || "",
      name: body.name,
      bio: body.bio,
      opening: body.opening,
    };

    const { text: raw, usage } = await chatVisionDetailed({
      systemPrompt:
        body.systemPrompt && body.systemPrompt.trim()
          ? body.systemPrompt.trim()
          : USER_STYLE_SET_SYSTEM,
      userText:
        body.userPrompt && body.userPrompt.trim()
          ? body.userPrompt.trim()
          : buildUserStyleSetUserText(info),
      images: [body.image],
      temperature: 0.7,
    });

    const parsed = parseJsonLoose(raw);
    if (!parsed) {
      return NextResponse.json(
        { error: "模型未返回可解析的 JSON。", raw, usage },
        { status: 502 }
      );
    }

    const style = typeof parsed.style === "string" ? parsed.style : "";
    const us = (parsed.user_set || {}) as Record<string, unknown>;
    const userSet: UserSet = {
      name: typeof us.name === "string" ? us.name : "",
      bio: typeof us.bio === "string" ? us.bio : "",
      relation: typeof us.relation === "string" ? us.relation : "",
      personality: typeof us.personality === "string" ? us.personality : "",
    };

    return NextResponse.json({ style, userSet, raw, usage });
  } catch (err) {
    const message = err instanceof Error ? err.message : "生成用户信息失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
