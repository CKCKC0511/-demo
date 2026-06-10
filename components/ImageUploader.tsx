"use client";

import { useRef } from "react";

interface Props {
  label: string;
  optional?: boolean;
  value: string | null; // data URL
  fileName?: string | null;
  onChange: (dataUrl: string | null, fileName: string | null) => void;
}

export default function ImageUploader({
  label,
  optional,
  value,
  fileName,
  onChange,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);

  // 上传时把图片缩放压缩后再转 base64，避免请求体过大触发 Vercel「Request Entity Too Large」
  const MAX_EDGE = 1536; // 最长边像素上限
  const JPEG_QUALITY = 0.85;

  function downscaleDataUrl(dataUrl: string): Promise<string> {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const { width, height } = img;
        const scale = Math.min(1, MAX_EDGE / Math.max(width, height));
        if (scale >= 1) {
          // 已经足够小：仍统一压成 JPEG 以缩小体积（除非是透明 PNG，这里简单处理为 JPEG）
          resolve(compress(img, width, height));
          return;
        }
        resolve(
          compress(img, Math.round(width * scale), Math.round(height * scale))
        );
      };
      img.onerror = () => resolve(dataUrl); // 解析失败则退回原图
      img.src = dataUrl;
    });
  }

  function compress(img: HTMLImageElement, w: number, h: number): string {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return img.src;
      ctx.drawImage(img, 0, 0, w, h);
      return canvas.toDataURL("image/jpeg", JPEG_QUALITY);
    } catch {
      return img.src;
    }
  }

  function handleFile(file: File | undefined) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const original = reader.result as string;
      const compressed = await downscaleDataUrl(original);
      onChange(compressed, file.name);
    };
    reader.readAsDataURL(file);
  }

  return (
    <div className="field">
      <label>
        {label}
        {optional && <span className="opt">可选</span>}
      </label>
      <div
        className="uploader"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handleFile(e.dataTransfer.files?.[0]);
        }}
      >
        {value ? (
          <>
            <div className="preview">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={value} alt="预览" />
              <div className="meta">
                <div>{fileName || "已选择图片"}</div>
                <div>点击或拖拽可替换</div>
              </div>
            </div>
            <button
              type="button"
              className="clear"
              onClick={(e) => {
                e.stopPropagation();
                onChange(null, null);
                if (inputRef.current) inputRef.current.value = "";
              }}
            >
              ×
            </button>
          </>
        ) : (
          <div className="placeholder">
            <b>点击上传</b> 或拖拽图片到此处
          </div>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
      </div>
    </div>
  );
}
