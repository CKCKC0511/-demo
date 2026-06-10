// 客户端图片压缩工具：仅用于浏览器环境（依赖 Image / canvas）。
// 把过大的 data URL 图片缩放并转成 JPEG，避免请求体超过 Vercel serverless 4.5MB 限制。

const DEFAULT_MAX_EDGE = 1536;
const DEFAULT_QUALITY = 0.85;

// 若是 data: 图片则压缩；http(s) URL 原样返回（远端可直接访问，且跨域无法 canvas 处理）。
export function shrinkImageForUpload(
  src: string | null | undefined,
  maxEdge = DEFAULT_MAX_EDGE,
  quality = DEFAULT_QUALITY
): Promise<string | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(src ?? null);
      return;
    }
    if (!src.startsWith("data:")) {
      resolve(src);
      return;
    }
    const img = new Image();
    img.onload = () => {
      try {
        const { width, height } = img;
        const scale = Math.min(1, maxEdge / Math.max(width, height));
        const w = Math.max(1, Math.round(width * scale));
        const h = Math.max(1, Math.round(height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", quality));
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}
