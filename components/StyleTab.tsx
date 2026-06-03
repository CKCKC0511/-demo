"use client";

import { useEffect, useState } from "react";
import ImageUploader from "./ImageUploader";
import {
  STYLE_EXTRACTION_SYSTEM,
  buildStyleExtractionUserText,
} from "@/lib/prompt";

const HINT_CHIPS = [
  "日系动漫",
  "厚涂写实",
  "国潮古风",
  "极简扁平",
  "电影感氛围",
  "梦幻治愈",
];

export default function StyleTab() {
  const [image, setImage] = useState<string | null>(null);
  const [imageName, setImageName] = useState<string | null>(null);
  const [styleHint, setStyleHint] = useState("");
  const [systemPrompt, setSystemPrompt] = useState(STYLE_EXTRACTION_SYSTEM);
  const [userPrompt, setUserPrompt] = useState(buildStyleExtractionUserText(""));
  const [userPromptEdited, setUserPromptEdited] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!userPromptEdited) {
      setUserPrompt(buildStyleExtractionUserText(styleHint));
    }
  }, [styleHint, userPromptEdited]);

  async function handleExtract() {
    setLoading(true);
    setError(null);
    setOutput(null);
    try {
      const res = await fetch("/api/extract-style", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image, styleHint, systemPrompt, userPrompt }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "提炼失败");
      setOutput(data.description);
    } catch (e) {
      setError(e instanceof Error ? e.message : "提炼失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="layout">
      <div className="card">
        <h2>输入</h2>
        <p className="hint">
          上传一张参考图，可选填风格关键词。模型只提炼图片画风，不提炼人物、服饰、背景具体内容。
        </p>

        <ImageUploader
          label="参考图"
          value={image}
          fileName={imageName}
          onChange={(v, n) => {
            setImage(v);
            setImageName(n);
          }}
        />

        <div className="field">
          <label>
            风格关键词
            <span className="opt">可选</span>
          </label>
          <input
            type="text"
            placeholder="例如：日系动漫 / 厚涂写实 / 电影感"
            value={styleHint}
            onChange={(e) => setStyleHint(e.target.value)}
          />
          <div className="chips">
            {HINT_CHIPS.map((c) => (
              <span key={c} className="chip" onClick={() => setStyleHint(c)}>
                {c}
              </span>
            ))}
          </div>
        </div>

        <div className="field">
          <label>
            系统提示词（外显，可编辑）
            <span className="opt">system</span>
          </label>
          <textarea
            rows={8}
            value={systemPrompt}
            onChange={(e) => setSystemPrompt(e.target.value)}
          />
          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              marginTop: 8,
            }}
          >
            <button
              className="copy-btn"
              onClick={() => setSystemPrompt(STYLE_EXTRACTION_SYSTEM)}
            >
              恢复默认
            </button>
          </div>
        </div>

        <div className="field">
          <label>
            用户提示词（外显，可编辑）
            <span className="opt">user</span>
          </label>
          <textarea
            rows={4}
            value={userPrompt}
            onChange={(e) => {
              setUserPrompt(e.target.value);
              setUserPromptEdited(true);
            }}
          />
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginTop: 8,
            }}
          >
            <span className="hint" style={{ margin: 0 }}>
              {userPromptEdited ? "已手动编辑，将按此内容提炼" : "随风格关键词自动更新"}
            </span>
            {userPromptEdited && (
              <button
                className="copy-btn"
                onClick={() => {
                  setUserPromptEdited(false);
                  setUserPrompt(buildStyleExtractionUserText(styleHint));
                }}
              >
                恢复自动
              </button>
            )}
          </div>
        </div>

        <button
          className="btn"
          disabled={loading || !image}
          onClick={handleExtract}
        >
          {loading ? "正在提炼画风…" : "提炼画风描述"}
        </button>
        {!image && (
          <p className="hint" style={{ marginTop: 10, marginBottom: 0 }}>
            请先上传一张参考图。
          </p>
        )}
        {error && <div className="error-box">⚠️ {error}</div>}
      </div>

      <div className="card result">
        <h2>画风描述</h2>
        <p className="hint">可直接复制到「立绘生成」的风格描述中使用</p>
        <div className="result-body">
          {loading ? (
            <div className="loading-wrap">
              <div className="spinner" />
              <div>正在分析图片画风…</div>
            </div>
          ) : output ? (
            <div className="style-output">{output}</div>
          ) : (
            <div className="empty-state">
              <span className="emoji">🔍</span>
              上传参考图后点击「提炼画风描述」
            </div>
          )}
        </div>
        {output && (
          <button
            className="btn ghost"
            style={{ marginTop: 14 }}
            onClick={() => {
              navigator.clipboard.writeText(output);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            {copied ? "已复制到剪贴板" : "复制全部描述"}
          </button>
        )}
      </div>
    </div>
  );
}
