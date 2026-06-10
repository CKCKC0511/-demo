"use client";

import { useState } from "react";
import ExperienceTab from "@/components/ExperienceTab";
import CharacterTab from "@/components/CharacterTab";
import UserTab from "@/components/UserTab";
import UserRefTab from "@/components/UserRefTab";
import StyleTab from "@/components/StyleTab";
import DescribeTab from "@/components/DescribeTab";
import TextToImageTab from "@/components/TextToImageTab";
import TextImageToImageTab from "@/components/TextImageToImageTab";
import ComparisonTab from "@/components/ComparisonTab";

type Tab =
  | "experience"
  | "portrait"
  | "user"
  | "style"
  | "describe"
  | "t2i"
  | "ti2i"
  | "compare";

type UserSubTab = "text" | "ref";

export default function Home() {
  const [tab, setTab] = useState<Tab>("experience");
  // 用户立绘生成下的子 Tab：文字画风（提炼画风文生图） / 参考图直出（图生图）
  const [userSubTab, setUserSubTab] = useState<UserSubTab>("text");
  // 跨 Tab 共享：已应用的角色立绘（点击「应用」后用作用户立绘输入）
  const [appliedPortrait, setAppliedPortrait] = useState<string | null>(null);

  function handleApply(url: string) {
    setAppliedPortrait(url);
    setTab("user");
  }

  return (
    <div className="shell">
      <header className="header">
        <div className="brand">
          <span className="dot" />
          AI COMPANION · 角色立绘工坊
        </div>
        <h1 className="title">
          生成你的 <span>AI 陪伴角色立绘</span>
        </h1>
        <p className="subtitle">
          融合风格图、风格标签、风格描述、文字描述与参考图，一键生成立绘；并可从任意参考图提炼可复用的画风描述。
        </p>
      </header>

      <div className="tabs">
        <button
          className={`tab ${tab === "experience" ? "active" : ""}`}
          onClick={() => setTab("experience")}
        >
          功能体验
        </button>
        <button
          className={`tab ${tab === "portrait" ? "active" : ""}`}
          onClick={() => setTab("portrait")}
        >
          角色立绘生成
        </button>
        <button
          className={`tab ${tab === "user" ? "active" : ""}`}
          onClick={() => setTab("user")}
        >
          用户立绘生成
          {appliedPortrait && <span className="tab-dot" />}
        </button>
        <button
          className={`tab ${tab === "style" ? "active" : ""}`}
          onClick={() => setTab("style")}
        >
          画风提炼
        </button>
        <button
          className={`tab ${tab === "describe" ? "active" : ""}`}
          onClick={() => setTab("describe")}
        >
          图片转文字
        </button>
        <button
          className={`tab ${tab === "t2i" ? "active" : ""}`}
          onClick={() => setTab("t2i")}
        >
          文生图
        </button>
        <button
          className={`tab ${tab === "ti2i" ? "active" : ""}`}
          onClick={() => setTab("ti2i")}
        >
          文+图生图
        </button>
        <button
          className={`tab ${tab === "compare" ? "active" : ""}`}
          onClick={() => setTab("compare")}
        >
          风格对比
        </button>
      </div>

      {tab === "experience" && (
        <ExperienceTab appliedPortrait={appliedPortrait} onApply={handleApply} />
      )}
      {tab === "portrait" && (
        <CharacterTab appliedPortrait={appliedPortrait} onApply={handleApply} />
      )}
      {tab === "user" && (
        <>
          <div className="subtabs">
            <button
              className={`subtab ${userSubTab === "text" ? "active" : ""}`}
              onClick={() => setUserSubTab("text")}
            >
              文字画风（先提炼画风再文生图）
            </button>
            <button
              className={`subtab ${userSubTab === "ref" ? "active" : ""}`}
              onClick={() => setUserSubTab("ref")}
            >
              参考图直出（图生图）
            </button>
          </div>
          {userSubTab === "text" ? (
            <UserTab
              characterPortrait={appliedPortrait}
              onGoToCharacterTab={() => setTab("portrait")}
            />
          ) : (
            <UserRefTab
              characterPortrait={appliedPortrait}
              onGoToCharacterTab={() => setTab("portrait")}
            />
          )}
        </>
      )}
      {tab === "style" && <StyleTab />}
      {tab === "describe" && <DescribeTab />}
      {tab === "t2i" && <TextToImageTab />}
      {tab === "ti2i" && <TextImageToImageTab />}
      {tab === "compare" && <ComparisonTab />}

      <p className="footer-note">
        由火山方舟 Seedream 4.5 驱动 · 仅供 Demo 演示
      </p>
    </div>
  );
}
