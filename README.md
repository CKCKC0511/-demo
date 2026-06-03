# 角色立绘工坊 · AI 陪伴 Demo

一个用于 **生成 AI 陪伴场景角色立绘** 的演示应用，基于火山方舟 **Seedream 4.5** 生图模型，配套一个 **画风提炼** 工具。

## 功能

### Tab 1 · 角色立绘生成

五类输入全部「可选」，至少填一项，系统会自动融合成一条结构化提示词后调用 Seedream：

| 输入 | 说明 |
| --- | --- |
| 文字描述 | 角色 / 陪伴场景的文字设定 |
| 风格标签 | 如「日系赛璐璐」「厚涂半写实」 |
| 风格描述 | 更详细的画风文字内容，如色彩、线条、笔触、上色方式、材质等 |
| 风格参考图 | 提取色调、笔触、材质等美术风格 |
| 角色参考图 | 保持人物外观与主体一致性 |

输出：一张角色立绘 + 本次实际使用的提示词（可复制）。

### Tab 2 · 画风提炼

输入「参考图（必填）+ 风格关键词（可选）」，由视觉理解模型只提炼图片画风，不提炼人物、服饰、背景具体内容，输出一段 **可直接复用的画风描述**，可一键复制回 Tab 1 的「风格描述」使用。

## 提示词设计

集中在 `lib/prompt.ts`：

- `buildPortraitPrompt`：为 AI 陪伴立绘设定基础约束（单人、半身/七分身、干净背景、亲和姿态、高质量），再叠加文字描述、风格标签，并根据是否带参考图追加「主体一致性 / 风格对齐」指令，最后加上负向约束。
- `STYLE_EXTRACTION_SYSTEM`：画风分析师系统提示词，只要求从整体美术类型、线条笔触、上色方式、色彩、材质、细节精度等画风维度输出结构化描述。

## 快速开始

> 本仓库已自带一份本地 Node（`.toolchain/node`，因为系统未安装 npm）。若你本机已有 Node ≥ 18，可直接用系统 `npm`，忽略该目录。

1. 配置密钥：

```bash
cp .env.local.example .env.local
# 编辑 .env.local，填入火山方舟 API Key（ARK_API_KEY）
```

2. 安装依赖（已装可跳过）并启动：

```bash
# 使用自带 node：
export PATH="$PWD/.toolchain/node/bin:$PATH"
npm install
npm run dev
```

3. 打开 http://localhost:3000

## 环境变量

| 变量 | 必填 | 默认 | 说明 |
| --- | --- | --- | --- |
| `ARK_API_KEY` | ✅ | — | 火山方舟 API Key |
| `ARK_BASE_URL` | ❌ | `https://ark.cn-beijing.volces.com/api/v3` | 接口地址 |
| `ARK_IMAGE_MODEL` | ❌ | `doubao-seedream-4-5-251128` | 生图模型 |
| `ARK_VISION_MODEL` | ❌ | `doubao-seed-1-6-250615` | 画风提炼用的视觉模型 |

> 模型 ID 可能随版本更新，请以火山方舟控制台「开通管理」中显示的 Model ID 为准（也可填别名）。

## 技术栈

Next.js 15（App Router）+ React 19 + TypeScript，原生 CSS。后端 API 路由 `app/api/generate`、`app/api/extract-style` 调用火山方舟，封装在 `lib/ark.ts`。
