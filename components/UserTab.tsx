"use client";

import { useEffect, useState } from "react";

interface Props {
  characterPortrait: string | null; // 已应用的角色立绘
  onGoToCharacterTab: () => void;
}

const SIZES = ["2K", "4K"];

export default function UserTab({
  characterPortrait,
  onGoToCharacterTab,
}: Props) {
  const [gender, setGender] = useState("女");
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [opening, setOpening] = useState("");
  const [size, setSize] = useState("2K");

  const [profile, setProfile] = useState("");
  const [profileLoading, setProfileLoading] = useState(false);
  const [imgLoading, setImgLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const userGender = gender.includes("男") ? "女" : "男";

  // 切换/移除已应用立绘时清理结果
  useEffect(() => {
    setResultUrl(null);
  }, [characterPortrait]);

  const blocked = !characterPortrait;

  async function handleGenProfile() {
    setProfileLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/user-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          characterPortrait,
          gender,
          name,
          bio,
          opening,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "用户简介生成失败");
      setProfile(data.profile);
    } catch (e) {
      setError(e instanceof Error ? e.message : "用户简介生成失败");
    } finally {
      setProfileLoading(false);
    }
  }

  async function handleGenPortrait() {
    setImgLoading(true);
    setError(null);
    setResultUrl(null);
    try {
      const res = await fetch("/api/generate-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          characterPortrait,
          profile,
          gender,
          name,
          bio,
          opening,
          size,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "用户立绘生成失败");
      const url = (data.images || []).find((u: string) => u);
      if (!url) throw new Error("未返回图片");
      setResultUrl(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "用户立绘生成失败");
    } finally {
      setImgLoading(false);
    }
  }

  if (blocked) {
    return (
      <div className="card">
        <div className="empty-state" style={{ padding: 60 }}>
          <span className="emoji">🔒</span>
          <div style={{ fontSize: 16, color: "var(--text)", marginBottom: 8 }}>
            需要先生成角色立绘
          </div>
          <p style={{ marginBottom: 20 }}>
            请先在「角色立绘生成」中生成立绘，并点击「应用为用户立绘输入」，
            <br />
            才能开始生成用户立绘。
          </p>
          <button
            className="btn"
            style={{ maxWidth: 260, margin: "0 auto" }}
            onClick={onGoToCharacterTab}
          >
            前往角色立绘生成
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="layout">
      <div className="card">
        <h2>角色信息</h2>
        <p className="hint">
          基于已应用的角色立绘 + 角色信息，生成与之配对的「用户立绘」（异性、同画风）。
        </p>

        <div className="field">
          <label>已应用的角色立绘</label>
          <div className="applied-portrait">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={characterPortrait!} alt="角色立绘" />
            <div className="meta">
              <div>已作为风格参考图（输入图1）</div>
              <div>用户将生成为角色的异性：{userGender}性</div>
            </div>
          </div>
        </div>

        <div className="field">
          <label>角色性别</label>
          <div className="size-select">
            {["女", "男"].map((g) => (
              <button
                key={g}
                className={gender === g ? "active" : ""}
                onClick={() => setGender(g)}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <label>角色名称</label>
          <input
            type="text"
            placeholder="例如：林溪"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div className="field">
          <label>角色简介</label>
          <textarea
            rows={3}
            placeholder="角色的身份、性格、世界观背景……"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
          />
        </div>

        <div className="field">
          <label>角色开场白</label>
          <textarea
            rows={2}
            placeholder="角色与用户初次见面时说的话……"
            value={opening}
            onChange={(e) => setOpening(e.target.value)}
          />
        </div>

        <button
          className="btn"
          disabled={profileLoading}
          onClick={handleGenProfile}
        >
          {profileLoading ? "正在生成用户简介…" : "① 生成用户简介"}
        </button>

        <div className="field" style={{ marginTop: 18 }}>
          <label>
            用户简介
            <span className="opt">第②步的输入，可编辑</span>
          </label>
          <textarea
            rows={7}
            placeholder="点击上方「生成用户简介」后会显示在这里，可手动修改"
            value={profile}
            onChange={(e) => setProfile(e.target.value)}
          />
          {profile && (
            <div
              style={{ display: "flex", justifyContent: "flex-end", marginTop: 8 }}
            >
              <button
                className="copy-btn"
                onClick={() => {
                  navigator.clipboard.writeText(profile);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                {copied ? "已复制" : "复制"}
              </button>
            </div>
          )}
        </div>

        <div className="field">
          <label>输出尺寸</label>
          <div className="size-select">
            {SIZES.map((s) => (
              <button
                key={s}
                className={size === s ? "active" : ""}
                onClick={() => setSize(s)}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <button
          className="btn"
          disabled={imgLoading || !profile.trim()}
          onClick={handleGenPortrait}
        >
          {imgLoading ? "正在生成用户立绘…" : "② 生成用户立绘"}
        </button>
        {!profile.trim() && (
          <p className="hint" style={{ marginTop: 10, marginBottom: 0 }}>
            请先完成第①步生成用户简介。
          </p>
        )}
        {error && <div className="error-box">⚠️ {error}</div>}
      </div>

      <div className="card result">
        <h2>用户立绘</h2>
        <p className="hint">异性 · 与角色立绘统一画风 · 用于双人场景</p>
        <div className="result-body">
          {imgLoading ? (
            <div className="loading-wrap">
              <div className="spinner" />
              <div>正在绘制用户立绘…</div>
            </div>
          ) : resultUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="out" src={resultUrl} alt="生成的用户立绘" />
          ) : (
            <div className="empty-state">
              <span className="emoji">🧑‍🤝‍🧑</span>
              完成两步后，这里展示用户立绘
            </div>
          )}
        </div>
        {resultUrl && (
          <a
            className="btn ghost"
            href={resultUrl}
            target="_blank"
            rel="noreferrer"
            style={{
              marginTop: 14,
              textAlign: "center",
              textDecoration: "none",
              display: "block",
            }}
          >
            在新标签页打开 / 下载
          </a>
        )}
      </div>
    </div>
  );
}
