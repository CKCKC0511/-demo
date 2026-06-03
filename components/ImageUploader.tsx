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

  function handleFile(file: File | undefined) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => onChange(reader.result as string, file.name);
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
