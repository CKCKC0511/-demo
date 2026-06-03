/** @type {import('next').NextConfig} */
const nextConfig = {
  // 生成图返回的 URL 来自火山方舟的对象存储，前端用 <img> 直接展示，无需 next/image 域名白名单
  reactStrictMode: true,
};

export default nextConfig;
