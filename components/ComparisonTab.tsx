"use client";

import { useEffect, useState } from "react";
import ImageUploader from "./ImageUploader";
import {
  STYLE_COMPARE_SYSTEM,
  buildStyleCompareUserText,
} from "@/lib/prompt";

const FOCUS_CHIPS = [
  "写实程度",
  "线条与描边",
  "上色与渲染",
  "材质质感",
  "光影对比",
  "色调配色",
];

export default function ComparisonTab() {
  const [image1, setImage1] = useState<string | null>(null);
  const [image1Name, setImage1Name] = useState<string | null>(null);
  const [image2, setImage2] = useState<string | null>(null);
  const [image2Name, setImage2Name] = useState<string | null>(null);

  const [focusHint, setFocusHint] = useState("");
  const [systemPrompt, setSystemPrompt] = useState(STYLE_COMPARE_SYSTEM);
  const [userPrompt, setUserPrompt] = useState(buildStyleCompareUserText(""));
  const [userPromptEdited, setUserPromptEdited] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!userPromptEdited) {
      setUserPrompt(buildStyleCompareUserText(focusHint));
    }
  }, [focusHint, userPromptEdited]);

  async function handleCompare() {
    setLoading(true);
    setError(null);
    setOutput(null);
    try {
      const res = await fetch("/api/compare-style", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image1,
          image2,
          focusHint,
          systemPrompt,
          userPrompt,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "对比失败");
      setOutput(data.result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "对比失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="layout">
      <div className="card">
        <h2>输入</h2>
        <p className="hint">
          上传两张图片，模型会以「图1」为基准，对比「图2」相对「图1」在美术风格上的主要差异。
        </p>

        <div className="row">
          <ImageUploader
            label="图1（基准）"
            value={image1}
            fileName={image1Name}
            onChange={(v, n) => {
              setImage1(v);
              setImage1Name(n);
            }}
          />
          <ImageUploader
            label="图2（对比）"
            value={image2}
            fileName={image2Name}
            onChange={(v, n) => {
              setImage2(v);
              setImage2Name(n);
            }}
          />
        </div>

        <div className="field">
          <label>
            侧重 / 补充要求
            <span className="opt">可选</span>
          </label>
          <input
            type="text"
            placeholder="例如：重点对比线条与光影"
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

        <details className="advanced">
          <summary>高级设置（对比提示词，可选）</summary>

          <div className="field" style={{ marginTop: 12 }}>
            <label>
              系统提示词
              <span className="opt">system，可编辑</span>
            </label>
            <textarea
              rows={10}
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
            />
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 8 }}>
              <button
                className="copy-btn"
                onClick={() => setSystemPrompt(STYLE_COMPARE_SYSTEM)}
              >
                恢复默认
              </button>
            </div>
          </div>

          <div className="field">
            <label>
              用户提示词
              <span className="opt">user，可编辑</span>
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
                {userPromptEdited ? "已手动编辑，将按此内容对比" : "随侧重要求自动更新"}
              </span>
              {userPromptEdited && (
                <button
                  className="copy-btn"
                  onClick={() => {
                    setUserPromptEdited(false);
                    setUserPrompt(buildStyleCompareUserText(focusHint));
                  }}
                >
                  恢复自动
                </button>
              )}
            </div>
          </div>
        </details>

        <button
          className="btn"
          disabled={loading || !image1 || !image2}
          onClick={handleCompare}
        >
          {loading ? "正在对比…" : "对比风格差异"}
        </button>
        {(!image1 || !image2) && (
          <p className="hint" style={{ marginTop: 10, marginBottom: 0 }}>
            请同时上传图1与图2。
          </p>
        )}
        {error && <div className="error-box">⚠️ {error}</div>}
      </div>

      <div className="card result">
        <h2>风格差异</h2>
        <p className="hint">以「图1」为基准，「图2」相对「图1」的主要风格差异</p>
        <div className="result-body">
          {loading ? (
            <div className="loading-wrap">
              <div className="spinner" />
              <div>正在对比风格…</div>
            </div>
          ) : output ? (
            <div className="style-output">{output}</div>
          ) : (
            <div className="empty-state">
              <span className="emoji">🔍</span>
              上传两张图后点击「对比风格差异」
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
            {copied ? "已复制到剪贴板" : "复制全部"}
          </button>
        )}
      </div>
    </div>
  );
}
