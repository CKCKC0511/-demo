"use client";

import { useRef, useState } from "react";
import { shrinkImageForUpload } from "@/lib/clientImage";

export interface UploadedImage {
  src: string; // data URL（已压缩）
  name: string;
}

interface Props {
  label: string;
  optional?: boolean;
  values: UploadedImage[];
  onChange: (values: UploadedImage[]) => void;
  max?: number;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export default function MultiImageUploader({
  label,
  optional,
  values,
  onChange,
  max = 6,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);

  async function handleFiles(fileList: FileList | null | undefined) {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList).slice(0, Math.max(0, max - values.length));
    const added: UploadedImage[] = [];
    for (const file of files) {
      try {
        const dataUrl = await readFileAsDataUrl(file);
        const compressed = (await shrinkImageForUpload(dataUrl)) ?? dataUrl;
        added.push({ src: compressed, name: file.name });
      } catch {
        // 跳过无法读取的文件
      }
    }
    if (added.length > 0) onChange([...values, ...added]);
    if (inputRef.current) inputRef.current.value = "";
  }

  function removeAt(idx: number) {
    onChange(values.filter((_, i) => i !== idx));
  }

  const reachedMax = values.length >= max;

  return (
    <div className="field">
      <label>
        {label}
        {optional && <span className="opt">可选 · 可多张</span>}
      </label>

      {values.length > 0 && (
        <div className="multi-thumbs">
          {values.map((img, idx) => (
            <div className="multi-thumb" key={`${img.name}-${idx}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img.src}
                alt={img.name}
                onClick={() => setPreview(img.src)}
                title="点击放大"
                style={{ cursor: "zoom-in" }}
              />
              <button
                type="button"
                className="multi-thumb-clear"
                onClick={() => removeAt(idx)}
                title="移除"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      <div
        className="uploader"
        onClick={() => !reachedMax && inputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (!reachedMax) handleFiles(e.dataTransfer.files);
        }}
        style={reachedMax ? { opacity: 0.5, cursor: "not-allowed" } : undefined}
      >
        <div className="placeholder">
          {reachedMax ? (
            <>已达上限（{max} 张）</>
          ) : (
            <>
              <b>点击上传</b> 或拖拽多张图片到此处（已选 {values.length}/{max}）
            </>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => handleFiles(e.target.files)}
        />
      </div>

      {preview && (
        <div className="img-lightbox" onClick={() => setPreview(null)}>
          <button
            type="button"
            className="img-lightbox-close"
            onClick={() => setPreview(null)}
            title="关闭"
          >
            ×
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="放大预览" onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </div>
  );
}
