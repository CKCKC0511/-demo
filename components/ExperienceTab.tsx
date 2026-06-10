"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import ImageUploader from "./ImageUploader";
import MultiImageUploader, { type UploadedImage } from "./MultiImageUploader";
import GenTimer from "./GenTimer";
import { buildPortraitPrompt } from "@/lib/prompt";

interface Props {
  appliedPortrait: string | null;
  onApply: (url: string) => void;
}

interface GenJob {
  id: number;
  status: "loading" | "done" | "error";
  url?: string;
  error?: string;
  startedAt: number;
  elapsedMs?: number;
}

// 功能体验风格预设：选择后替换「风格标签」与「风格描述」
interface StylePreset {
  name: string; // 功能风格名称（选择器显示）
  tag: string; // 风格标签
  description: string; // 风格描述
  styleImageSrc?: string; // 该风格自带的风格参考图（public 路径）
}

const STYLE_PRESETS: StylePreset[] = [
  {
    name: "半写实",
    tag: "半写实",
    styleImageSrc: "/styles/banxieshi.png",
    description: `画风摘要
采用半写实融合摄影感美术类型，以细腻线条勾勒轮廓，结合厚涂与写实渲染技法，展现皮肤的真实质感与布料的垂坠感，细节精度高，画面整洁且笔触自然，呈现出逼真且富有层次感的视觉效果。

画风维度关键词
a) 整体美术类型 / 媒介：结合半写实数字绘画和摄影质感
b) 线条与轮廓：线条细腻，轮廓清晰，无明显描边，质感自然
c) 上色与渲染技法：厚涂为主，写实渲染，色彩过渡自然，层次丰富
d) 材质与质感：皮肤表现逼真，纹理细腻；布料质感柔软，垂坠感强，体现光影变化
e) 细节精度与完成度：细节精细，笔触密度偏高，画面整洁，完成度高`,
  },
  {
    name: "奇幻",
    tag: "奇幻半写实",
    description: `西式奇幻角色，半写实写实绘画质感，写实概念原画风，中世纪奇幻，精准人体结构，真实皮肤与材质质感，轮廓由光影自然过渡、无描边线，精致写实五官，成年；偏写实绘画，非动漫二次元`,
  },
  {
    name: "乙女",
    tag: "otome",
    styleImageSrc: "/styles/otome.png",
    description: `乙女游戏风角色，半写实偏写实绘画质感，成年，
真实皮肤质感（毛孔、细微瑕疵、次表面散射通透感），真实人体比例与体积感，
自然柔和的写实布光，明暗与高光过渡顺滑，
精致写实的五官与眼睛刻画，
材质与质感：皮肤逼真且有自然光泽，布料柔软、垂坠感强、褶皱与光影变化真实，
平滑细腻、几乎无可见笔触，偏写实绘画而非动漫平涂，非二次元、无描边线`,
  },
  {
    name: "anime",
    tag: "半写实二次元",
    styleImageSrc: "/styles/anime.png",
    description: `画风摘要
半写实插画风格，融合二次元与写实元素。线条极清晰锐利、硬朗利落，如精细勾线（inked lineart），关键轮廓与发丝边缘干净分明、毫不圆润含糊；上色以干净清爽的写实渲染为主，质感细腻但不糊、不油腻；明暗对比鲜明、光影硬朗有方向性，立体感强；皮肤、布料等材质自然哑光、真实且带适度美化；细节丰富、边缘锐利、完成度高，画面干净通透清晰。

画风维度关键词
a) 整体美术类型/媒介：半写实插画（二次元与写实平衡，保留人体结构与体积，适度美化）
b) 线条与轮廓：极锐利、硬朗的线条（clean sharp inked lineart, crisp hard edges），线稿干净精致，轮廓边缘分明、笔直利落，绝不圆润柔化；发丝、衣物边缘清晰锐利有动感；避免圆润、模糊或晕染的边缘
c) 上色与渲染技法：干净清爽的写实渲染，光影层次丰富、过渡自然但边缘清晰；明确不要厚涂、不要颜料堆叠、不要油画笔触与油腻质感（去油画感），不要二次元式平涂柔和
d) 材质与质感：皮肤自然哑光、真实但不油亮水润，减少湿润高光与油光反射；布料柔软、褶皱自然且边缘清晰；金属等配饰质感清晰锐利
e) 细节精度与完成度：高清锐利、高细节（发丝、布料纹理边缘分明），画面整洁，完成度精细；整体高锐度、对焦清晰，避免柔焦与模糊
f) 光照：方向性强的硬朗布光，明暗对比鲜明（high contrast），高光与阴影边界清晰、立体感强；高光克制不油亮；避免过度柔和的漫射光、平光与低对比`,
  },
  {
    name: "manhwa",
    tag: "半写实韩漫",
    styleImageSrc: "/styles/manhwa.png",
    description: `画风摘要
半写实韩漫风格，以厚涂技法呈现，线条融入画面不显生硬，色彩过渡自然。皮肤质感细腻，布料与金属表现真实且具艺术感，细节丰富精度高，整体画面整洁。

画风维度关键词
a) 整体美术类型/媒介：半写实厚涂插画（韩漫风格，平衡写实人体结构与艺术化美化，无纯摄影或动漫平涂感）
b) 线条与轮廓：线条弱化，融入上色中，无明显描边，轮廓自然流畅
c) 上色与渲染技法：厚涂画法，色彩过渡柔和，层次丰富
d) 材质与质感：皮肤细腻通透，布料纹理自然（如衣物的褶皱与光影），金属（如耳机、项链、手表）质感冷峻且有光泽
e) 细节精度与完成度：细节精细（如发丝、饰品纹理），笔触密度适中，画面整洁度高

说明
- 严格规避角色特征（如发型、五官、服饰款式），仅描述通用画法。
- 半写实定位明确：保留人体体积感与光影逻辑（写实），同时通过色彩调和与细节简化（如弱化骨骼棱角）实现韩漫的美化效果，无动漫式夸张比例与平涂。
- 材质表现通用：皮肤、布料、金属的处理方式可迁移至任意角色，不依赖具体配色或物品形态。`,
  },
];

const SIZES = [
  { label: "2K · 9:16", value: "1440x2560" },
  { label: "4K · 9:16", value: "2160x3840" },
];

export default function ExperienceTab({ appliedPortrait, onApply }: Props) {
  const [styleName, setStyleName] = useState(STYLE_PRESETS[0].name);
  const [styleText, setStyleText] = useState(STYLE_PRESETS[0].tag);
  const [description, setDescription] = useState("");
  const [refImage, setRefImage] = useState<string | null>(null);
  const [refImageName, setRefImageName] = useState<string | null>(null);
  // 风格参考图：支持上传多张，作为风格样本喂给生图模型
  const [styleImages, setStyleImages] = useState<UploadedImage[]>([]);
  const [size, setSize] = useState("1440x2560");

  // 生成模式：
  // img2img  = 图生图，直接把风格参考图喂给 Seedream（画风还原高，但会带入参考图内容）。
  // textstyle = 先把风格图提炼成「角色无关画风文字」，再纯文生图、不发送风格图（彻底避免内容渗入，如吸血鬼）。
  const [mode, setMode] = useState<"img2img" | "textstyle">("img2img");
  const [styleDesc, setStyleDesc] = useState("");
  const [styleDescEdited, setStyleDescEdited] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);

  const hasStyleImages = styleImages.length > 0;
  const hasStyleDesc = styleDesc.trim().length > 0;
  // 生成前置条件：
  // img2img：文字描述 + 风格标签 + 风格参考图；
  // textstyle：文字描述 + 风格标签 + 已提炼出的画风文字。
  const missing: string[] = [];
  if (!description.trim()) missing.push("文字描述");
  if (!styleText.trim()) missing.push("风格标签");
  if (mode === "img2img" && !hasStyleImages) missing.push("风格参考图");
  if (mode === "textstyle" && !hasStyleDesc) missing.push("提炼后的画风文字");
  const meetsRequirements = missing.length === 0;

  const [jobs, setJobs] = useState<GenJob[]>([]);
  const jobIdRef = useRef(0);
  const [copied, setCopied] = useState(false);

  const runningCount = jobs.filter((j) => j.status === "loading").length;

  const [promptDraft, setPromptDraft] = useState("");
  const [promptEdited, setPromptEdited] = useState(false);

  const autoPrompt = useMemo(
    () =>
      mode === "textstyle"
        ? buildPortraitPrompt({
            // 文字画风：不发送风格图，画风以提炼出的文字（风格描述）承载
            styleText,
            description,
            styleDescription: styleDesc,
            styleImageCount: 0,
            hasRefImage: Boolean(refImage),
            lockAppearanceFromStyle: false,
            enforceGenderConsistency: true,
          })
        : buildPortraitPrompt({
            styleText,
            description,
            styleImageCount: styleImages.length,
            hasRefImage: Boolean(refImage),
            lockAppearanceFromStyle: true,
            enforceGenderConsistency: true,
          }),
    [mode, styleText, description, styleDesc, refImage, styleImages.length]
  );

  useEffect(() => {
    if (!promptEdited) setPromptDraft(autoPrompt);
  }, [autoPrompt, promptEdited]);

  function selectStyle(preset: StylePreset) {
    setStyleName(preset.name);
    setStyleText(preset.tag);
    // 选风格后让提示词回到自动拼装，确保新风格生效
    setPromptEdited(false);
  }

  // 文字画风模式：把上传的风格参考图提炼成「角色无关画风文字」，供后续纯文生图使用。
  async function extractStyle() {
    if (!hasStyleImages || extracting) return;
    setExtracting(true);
    setExtractError(null);
    try {
      const res = await fetch("/api/extract-style", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          images: styleImages.map((s) => s.src),
          styleHint: styleText,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "画风提炼失败");
      setStyleDesc(data.description || "");
      setStyleDescEdited(false);
      setPromptEdited(false);
    } catch (e) {
      setExtractError(e instanceof Error ? e.message : "画风提炼失败");
    } finally {
      setExtracting(false);
    }
  }

  function updateJob(id: number, patch: Partial<GenJob>) {
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, ...patch } : j)));
  }

  async function handleGenerate() {
    if (!promptDraft.trim() || !meetsRequirements) return;
    const id = ++jobIdRef.current;
    const start = Date.now();
    setJobs((prev) => [{ id, status: "loading", startedAt: start }, ...prev]);

    // 参考图数组：角色参考图（保一致性）在前。
    // 文字画风模式不发送风格参考图（画风已提炼成文字），从根本上避免参考图内容渗入。
    const images = [
      refImage,
      ...(mode === "textstyle" ? [] : styleImages.map((s) => s.src)),
    ].filter((u): u is string => Boolean(u));

    const payload = {
      styleText,
      description,
      images: images.length > 0 ? images : undefined,
      size,
      prompt: promptDraft,
    };

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "生成失败");
      const url = (data.images || []).find((u: string) => u);
      if (!url) throw new Error("未返回图片");
      updateJob(id, { status: "done", url, elapsedMs: Date.now() - start });
    } catch (e) {
      updateJob(id, {
        status: "error",
        error: e instanceof Error ? e.message : "生成失败",
        elapsedMs: Date.now() - start,
      });
    }
  }

  return (
    <div className="layout">
      <div className="card">
        <h2>输入设定</h2>
        <p className="hint">
          {mode === "img2img"
            ? "图生图：必填 ① 文字描述 ② 风格标签 ③ 风格参考图。风格参考图会直接喂给模型，画风还原高，但可能带入参考图里的人物/内容。"
            : "文字画风：先把风格参考图「提炼成画风文字」，再纯文生图、不发送风格图，从根本上避免参考图内容（如吸血鬼）渗入。必填 ① 文字描述 ② 风格标签 ③ 提炼后的画风文字。"}
        </p>

        <div className="field">
          <label>生成模式</label>
          <div className="size-select">
            <button
              className={mode === "img2img" ? "active" : ""}
              onClick={() => {
                setMode("img2img");
                setPromptEdited(false);
              }}
            >
              图生图（发送风格图）
            </button>
            <button
              className={mode === "textstyle" ? "active" : ""}
              onClick={() => {
                setMode("textstyle");
                setPromptEdited(false);
              }}
            >
              文字画风（提炼后文生图，不发送风格图）
            </button>
          </div>
        </div>

        <div className="field">
          <label>选择风格</label>
          <div className="size-select">
            {STYLE_PRESETS.map((p) => (
              <button
                key={p.name}
                className={styleName === p.name ? "active" : ""}
                onClick={() => selectStyle(p)}
              >
                {p.name}
              </button>
            ))}
          </div>
          <p className="hint" style={{ marginTop: 8, marginBottom: 0 }}>
            选择风格会自动填入「风格标签」；画风主要由「风格参考图」决定，请务必上传。
          </p>
        </div>

        <div className="field">
          <label>
            文字描述
            <span className="opt">必填</span>
          </label>
          <textarea
            rows={4}
            placeholder="描述角色与陪伴场景，例如：一位银发少女，穿米白色针织衫，温柔微笑，坐在窗边的午后阳光里……"
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              // 文字描述变化时强制让提示词重新自动同步（即使之前手动编辑过）
              setPromptEdited(false);
            }}
          />
        </div>

        <div className="field">
          <label>
            风格标签
            <span className="opt">必填 · 随风格自动填入，可编辑</span>
          </label>
          <input
            type="text"
            value={styleText}
            onChange={(e) => setStyleText(e.target.value)}
          />
        </div>

        <MultiImageUploader
          label="风格参考图（必填 · 至少 1 张）"
          values={styleImages}
          onChange={setStyleImages}
          max={6}
        />
        {hasStyleImages && mode === "img2img" && (
          <p className="hint" style={{ marginTop: -8 }}>
            已上传 {styleImages.length} 张风格参考图，将作为画风样本发送（仅参考画风，不照搬人物外貌）。
          </p>
        )}

        {mode === "textstyle" && (
          <div className="field">
            <label>
              画风文字（由风格参考图提炼，可编辑）
              <span className="opt">必填 · 文字画风模式</span>
            </label>
            <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
              <button
                className="copy-btn"
                disabled={!hasStyleImages || extracting}
                onClick={extractStyle}
              >
                {extracting
                  ? "提炼中…"
                  : hasStyleDesc
                  ? "重新提炼画风"
                  : "提炼画风"}
              </button>
              {!hasStyleImages && (
                <span className="hint" style={{ margin: 0, alignSelf: "center" }}>
                  请先上传至少 1 张风格参考图再提炼
                </span>
              )}
            </div>
            <textarea
              rows={6}
              placeholder="点「提炼画风」后，这里会出现从风格参考图提炼的角色无关画风描述；也可手动编辑。"
              value={styleDesc}
              onChange={(e) => {
                setStyleDesc(e.target.value);
                setStyleDescEdited(true);
                setPromptEdited(false);
              }}
            />
            {extractError && (
              <p className="hint" style={{ marginTop: 8, marginBottom: 0, color: "#c0392b" }}>
                {extractError}
              </p>
            )}
            {styleDescEdited && (
              <p className="hint" style={{ marginTop: 8, marginBottom: 0 }}>
                已手动编辑画风文字。
              </p>
            )}
          </div>
        )}

        <ImageUploader
          label="角色参考图"
          optional
          value={refImage}
          fileName={refImageName}
          onChange={(v, n) => {
            setRefImage(v);
            setRefImageName(n);
          }}
        />

        <div className="field">
          <label>输出尺寸</label>
          <div className="size-select">
            {SIZES.map((s) => (
              <button
                key={s.value}
                className={size === s.value ? "active" : ""}
                onClick={() => setSize(s.value)}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <label>
            提示词（实时外显，可编辑）
            <span className="opt">发送给 Seedream</span>
          </label>
          <textarea
            rows={7}
            value={promptDraft}
            placeholder="填写左侧设定后，这里会自动拼装提示词"
            onChange={(e) => {
              setPromptDraft(e.target.value);
              setPromptEdited(true);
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
              {promptEdited ? "已手动编辑，将按此内容生成" : "随输入自动更新"}
            </span>
            <span style={{ display: "flex", gap: 8 }}>
              {promptEdited && (
                <button
                  className="copy-btn"
                  onClick={() => {
                    setPromptEdited(false);
                    setPromptDraft(autoPrompt);
                  }}
                >
                  恢复自动
                </button>
              )}
              <button
                className="copy-btn"
                onClick={() => {
                  navigator.clipboard.writeText(promptDraft);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                {copied ? "已复制" : "复制"}
              </button>
            </span>
          </div>
        </div>

        <button
          className="btn"
          disabled={!promptDraft.trim() || !meetsRequirements}
          onClick={handleGenerate}
        >
          {runningCount > 0
            ? `生成角色立绘（${runningCount} 个进行中…）`
            : "生成角色立绘"}
        </button>
        {!meetsRequirements && (
          <p className="hint" style={{ marginTop: 10, marginBottom: 0 }}>
            还需补齐：{missing.join("、")}（三项必填，齐全后才能生成）。
          </p>
        )}
        {meetsRequirements && !promptDraft.trim() && (
          <p className="hint" style={{ marginTop: 10, marginBottom: 0 }}>
            提示词不能为空。
          </p>
        )}
        <p className="hint" style={{ marginTop: 10, marginBottom: 0 }}>
          可多次点击连续生成，生成过程中也能继续点；点「清空」可清除历史结果。
        </p>
      </div>

      <div className="card result">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <h2 style={{ margin: 0 }}>生成结果</h2>
          {jobs.length > 0 && (
            <button className="copy-btn" onClick={() => setJobs([])}>
              清空
            </button>
          )}
        </div>
        <p className="hint">
          Seedream 5.0 · 共 {jobs.length} 张
          {runningCount > 0 ? ` · ${runningCount} 个生成中` : ""}
        </p>
        {jobs.length === 0 ? (
          <div className="result-body">
            <div className="empty-state">
              <span className="emoji">🎨</span>
              选好风格、填好设定后点击「生成角色立绘」
            </div>
          </div>
        ) : (
          <div className="gallery">
            {jobs.map((job) => (
              <div className="gallery-item" key={job.id}>
                <div className="gallery-timer">
                  <GenTimer startedAt={job.startedAt} elapsedMs={job.elapsedMs} />
                </div>
                {job.status === "loading" && (
                  <div className="gallery-state">
                    <div className="spinner" />
                    <div>绘制中…</div>
                  </div>
                )}
                {job.status === "error" && (
                  <div className="gallery-state error">⚠️ {job.error}</div>
                )}
                {job.status === "done" && job.url && (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={job.url} alt="生成的角色立绘" />
                    <div className="gallery-actions">
                      <button
                        className="copy-btn"
                        onClick={() => onApply(job.url!)}
                      >
                        {appliedPortrait === job.url ? "✓ 已应用" : "应用"}
                      </button>
                      <a
                        className="copy-btn"
                        href={job.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        打开
                      </a>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
