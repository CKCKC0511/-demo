"use client";

import { useEffect, useState } from "react";
import ImageUploader from "./ImageUploader";
import {
  IMAGE_DESCRIBE_SYSTEM,
  buildImageDescribeUserText,
} from "@/lib/prompt";

const FOCUS_CHIPS = [
  "人物外貌",
  "服饰配饰",
  "姿态动作",
  "背景场景",
  "光影色彩",
  "整体氛围",
];

export default function DescribeTab() {
  const [image, setImage] = useState<string | null>(null);
  const [imageName, setImageName] = useState<string | null>(null);
  const [focusHint, setFocusHint] = useState("");
  const [systemPrompt, setSystemPrompt] = useState(IMAGE_DESCRIBE_SYSTEM);
  const [userPrompt, setUserPrompt] = useState(buildImageDescribeUserText(""));
  const [userPromptEdited, setUserPromptEdited] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!userPromptEdited) {
      setUserPrompt(buildImageDescribeUserText(focusHint));
    }
  }, [focusHint, userPromptEdited]);

  async function handleDescribe() {
    setLoading(true);
    setError(null);
    setOutput(null);
    try {
      const res = await fetch("/api/describe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image, focusHint, systemPrompt, userPrompt }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "转换失败");
      setOutput(data.description);
    } catch (e) {
      setError(e instanceof Error ? e.message : "转换失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="layout">
      <div className="card">
        <h2>输入</h2>
        <p className="hint">
          上传一张图片，模型会把它反推成一段可直接用于文生图的提示词，喂回模型即可生成相似画面。
        </p>

        <ImageUploader
          label="图片"
          value={image}
          fileName={imageName}
          onChange={(v, n) => {
            setImage(v);
            setImageName(n);
          }}
        />

        <div className="field">
          <label>
            侧重 / 补充要求
            <span className="opt">可选</span>
          </label>
          <input
            type="text"
            placeholder="例如：重点描述服饰细节 / 背景场景"
            value={focusHint}
            onChange={(e) => setFocusHint(e.target.value)}
          />
          <div className="chips">
            {FOCUS_CHIPS.map((c) => (
              <span key={c} className="chip" onClick={() => setFocusHint(c)}>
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
              onClick={() => setSystemPrompt(IMAGE_DESCRIBE_SYSTEM)}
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
              {userPromptEdited ? "已手动编辑，将按此内容转换" : "随侧重要求自动更新"}
            </span>
            {userPromptEdited && (
              <button
                className="copy-btn"
                onClick={() => {
                  setUserPromptEdited(false);
                  setUserPrompt(buildImageDescribeUserText(focusHint));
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
          onClick={handleDescribe}
        >
          {loading ? "正在反推…" : "反推为生成提示词"}
        </button>
        {!image && (
          <p className="hint" style={{ marginTop: 10, marginBottom: 0 }}>
            请先上传一张图片。
          </p>
        )}
        {error && <div className="error-box">⚠️ {error}</div>}
      </div>

      <div className="card result">
        <h2>生成提示词</h2>
        <p className="hint">可直接复制喂给文生图模型，或粘贴到「角色立绘生成」的文字描述中</p>
        <div className="result-body">
          {loading ? (
            <div className="loading-wrap">
              <div className="spinner" />
              <div>正在反推提示词…</div>
            </div>
          ) : output ? (
            <div className="style-output">{output}</div>
          ) : (
            <div className="empty-state">
              <span className="emoji">📝</span>
              上传图片后点击「反推为生成提示词」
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
