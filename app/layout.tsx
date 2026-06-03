import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "角色立绘工坊 · AI 陪伴",
  description: "生成 AI 陪伴场景的角色立绘，并从参考图提炼可复用的画风描述。",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
