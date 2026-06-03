// 提示词构建逻辑
// 这里集中管理「角色立绘生成」与「画风提炼」两个能力的提示词模板。

export interface PortraitInputs {
  styleText?: string; // 风格标签，如「赛博朋克」「日系赛璐璐」
  styleDescription?: string; // 风格描述，一段更详细的风格文字
  description?: string; // 角色 / 场景文字描述
  hasStyleImage?: boolean; // 是否带了风格参考图
  hasRefImage?: boolean; // 是否带了角色参考图
}

// 把多源输入拼成一条结构化、排版清晰的 Seedream 提示词。
// 排版规则：以【】标注分块，块内每行一条，块与块之间用空行分隔；与 docs/全策略提示词模板.md 保持一致。
export function buildPortraitPrompt(inputs: PortraitInputs): string {
  const blocks: string[] = [];

  // 基础约束
  blocks.push(
    [
      "【任务】为 AI 陪伴（虚拟伴侣 / 虚拟角色）App 生成一张高质量的角色立绘。",
      "",
      "【构图】单个角色居中，半身或七分身，正面或微侧，眼神看向观者。",
      "【唯一主体】画面中有且仅有一个人物，只有一张脸、一个头部、一个朝向、一个姿势，呈现为一张完整连贯的单幅人物特写；人物占据画面主要面积。",
      "【画面】人物主体清晰，便于在 App 中作为立绘展示。",
      "【背景】图片背景需符合角色整体氛围以及文字描述。",
      "【质量】高分辨率、精致细节、光影柔和、面部与五官刻画精细、整体协调统一。",
    ].join("\n")
  );

  // 内容设定：文字描述 +（可选）风格标签 / 风格描述
  const content: string[] = [];
  if (inputs.description && inputs.description.trim()) {
    content.push(`【文字描述】${inputs.description.trim()}`);
  }
  if (inputs.styleText && inputs.styleText.trim()) {
    content.push(`【画面风格】${inputs.styleText.trim()}`);
  }
  if (inputs.styleDescription && inputs.styleDescription.trim()) {
    content.push(`【风格描述】${inputs.styleDescription.trim()}`);
  }
  if (content.length > 0) {
    blocks.push(content.join("\n"));
  }

  // 参考图：角色图提炼元素、风格图只参照画风。
  // 图片按「角色图在前、风格图在后」传入，这里按图序显式标注，避免模型混淆两张图的用途。
  const charIndex = 1;
  const styleIndex = inputs.hasRefImage ? 2 : 1;
  const refLines: string[] = [];
  if (inputs.hasRefImage) {
    refLines.push(
      `【角色参考图｜输入图${charIndex}】提炼并沿用该图中的角色元素——五官、发型与发色、体态、服饰与配饰等外观特征，保持人物主体一致。`
    );
  }
  if (inputs.hasStyleImage) {
    refLines.push(
      `【风格参考图｜输入图${styleIndex}】仅参照该图的美术风格——色调、配色、笔触、材质质感、光影与渲染方式；不要参考该图中的人物长相、服饰或具体内容。`
    );
  }
  if (refLines.length > 0) {
    blocks.push(refLines.join("\n"));
  }

  // 优先级策略：性别为最高优先；其余冲突按当前输入组合动态追加。
  const hasDescription = Boolean(inputs.description && inputs.description.trim());
  const hasStyleInput = Boolean(
    (inputs.styleText && inputs.styleText.trim()) ||
      (inputs.styleDescription && inputs.styleDescription.trim()) ||
      inputs.hasStyleImage
  );
  const priorityLines = [
    "1.（最高优先级，高于任何参考图）若文字描述中明确了角色性别，必须严格按照文字描述中的性别生成，不得被角色参考图或风格参考图改变。",
  ];
  if (hasDescription && hasStyleInput) {
    priorityLines.push(
      inputs.hasRefImage
        ? "2.（当画面元素冲突时）优先级：角色参考图 > 文字描述 > 风格标签 & 风格描述 & 风格参考图。"
        : "2.（当画面元素冲突时）优先级：文字描述 > 风格标签 & 风格描述 & 风格参考图。"
    );
  }
  blocks.push(["【优先级】", ...priorityLines].join("\n"));

  // 负向 + 合规约束
  blocks.push(
    [
      "【负向约束】避免：画面被分割成多格、同一人物重复出现、多人、多余文字水印、肢体畸形、低清模糊。",
      "【合规约束】男性角色可以裸露上半身，女性角色不可以露点。",
    ].join("\n")
  );

  return blocks.join("\n\n");
}

// 画风提炼的系统提示词：提炼一段「角色无关、可复用」的画风描述。
// 目标是后续把这段文案套到其他不同角色上，仍与参考图 + 风格关键词保持同一画风（但不是同一个角色）。
export const STYLE_EXTRACTION_SYSTEM = [
  "你是一名资深的概念美术画风分析师。",
  "用户会给你一张参考图，以及可选的风格关键词。",
  "你的目标：提炼一段「角色无关、可复用」的画风描述——它会被用来生成其他不同的角色，使这些角色与本参考图（及风格关键词）保持同一画风，但绝不是同一个角色。",
  "因此只描述「怎么画」，不要描述「画了谁」：",
  "1) 严禁提炼参考图中角色的长相、五官、发型、身份、服饰、姿态、表情，以及背景的具体内容或剧情；",
  "2) 不要描述具体配色（如某色头发/某色衣服），以免限制其他角色的取色；也不要分析光影氛围与构图视角；",
  "请覆盖以下画风维度（保持通用、可迁移）：",
  "a) 整体美术类型 / 媒介（如日系赛璐璐动画、厚涂半写实、扁平矢量、3D 卡通渲染等）；",
  "b) 线条与轮廓（线稿粗细、是否描边、线条质感）；",
  "c) 上色与渲染技法（如赛璐璐分色、厚涂、平涂等画法本身，不指定具体颜色）；",
  "d) 材质与质感（皮肤、布料、金属等的表现手法）；",
  "e) 细节精度与完成度（精细程度、笔触密度、画面整洁度）。",
  "输出要求：中文；先给一段 60~120 字、角色无关的『画风摘要』，再分点列出各画风维度关键词；措辞保持通用，可直接套用到任意角色。",
].join("\n");

export function buildStyleExtractionUserText(styleHint?: string): string {
  if (styleHint && styleHint.trim()) {
    return `请只分析这张参考图的画风（不分析画中具体角色与内容）。期望贴合的风格关键词：「${styleHint.trim()}」。请输出一段角色无关、可复用于生成其他角色的画风描述，使后续角色与本参考图及该关键词保持同一画风（但不是同一个角色）。`;
  }
  return "请只分析这张参考图的画风（不分析画中具体角色与内容），输出一段角色无关、可复用于生成其他角色的画风描述，使后续角色与本参考图保持同一画风（但不是同一个角色）。";
}

// ============ 图片转文字描述（把整张图完整还原为文字）============

// 目标：把图片「反推」成一段可直接喂给文生图模型、并能生成出与原图高度相似画面的提示词。
// 与「画风提炼」不同：这里要写清具体内容与画面构成，输出的是可复现的生成提示词，而非分析说明。
export const IMAGE_DESCRIBE_SYSTEM = [
  "你是一名「图生文 / 反推提示词」专家。用户会给你一张图片，请把它转化为一段可以直接喂给文生图大模型、并能生成出与原图高度相似画面的「图像生成提示词」。",
  "要求：",
  "- 用陈述式、可直接生成的措辞描述「这张图应该长什么样」，而不是分析或评价；",
  "- 尽量具体：主体（人物/物体的数量、性别、年龄、五官、发型发色、表情、体态）、服饰与配饰（款式/颜色/材质/纹样）、姿态与动作、画面构图与景别视角、背景与场景、光影与色彩（色调/配色/光源方向）、美术风格与媒介（写实/动漫/厚涂/3D 等及画面质感）、整体氛围；",
  "- 把最重要、最影响画面的元素放在前面；",
  "- 只写图中确实存在的内容，不臆造、不遗漏关键信息；颜色、材质用具体词汇，便于模型还原。",
  "输出要求：中文；先输出一段连贯、可直接复制使用的生成提示词；再另起「关键词：」用逗号分隔列出核心标签（主体、服饰、场景、风格、光影、色调等）。",
].join("\n");

export function buildImageDescribeUserText(focusHint?: string): string {
  if (focusHint && focusHint.trim()) {
    return `请把这张图片反推成一段可直接用于文生图的提示词，喂给模型后能生成出与原图高度相似的画面。请额外强调：「${focusHint.trim()}」。`;
  }
  return "请把这张图片反推成一段可直接用于文生图的提示词，喂给模型后能生成出与原图高度相似的画面。";
}

// ============ 用户立绘（双人场景中与角色配对的玩家化身）============

// 角色信息（由用户在「用户立绘生成」Tab 填写）
export interface CharacterInfo {
  gender: string; // 角色性别：男 / 女
  name?: string; // 角色名称
  bio?: string; // 角色简介
  opening?: string; // 角色开场白
}

// 取异性：角色为男→用户为女；角色为女→用户为男
export function oppositeGender(gender: string): string {
  if (gender.includes("男")) return "女";
  if (gender.includes("女")) return "男";
  return "异性";
}

function formatCharacterInfo(info: CharacterInfo): string {
  const lines = [`- 角色性别：${info.gender || "未提供"}`];
  if (info.name && info.name.trim()) lines.push(`- 角色名称：${info.name.trim()}`);
  if (info.bio && info.bio.trim()) lines.push(`- 角色简介：${info.bio.trim()}`);
  if (info.opening && info.opening.trim())
    lines.push(`- 角色开场白：${info.opening.trim()}`);
  return lines.join("\n");
}

// 用户简介生成的系统提示词：看角色立绘 + 角色信息，设计一个与之配对的「异性用户化身」简介
export const USER_PROFILE_SYSTEM = [
  "你是 AI 陪伴产品的角色设定师。",
  "用户会给你一张「角色立绘」（AI 陪伴中的虚拟角色）以及该角色的信息。",
  "请基于角色立绘的画面（世界观、气质、服饰、画风）与角色信息，为「与该角色配对的用户化身（即玩家在剧情中的角色）」设计一段『用户简介』。",
  "硬性要求：",
  "1) 用户必须为该角色的【异性】（角色为男则用户为女，角色为女则用户为男），不得同性或性别模糊；",
  "2) 用户与角色处于同一世界观/题材，气质与角色相衬，适合在双人场景中互动；",
  "输出要求：",
  "3) 简介需包含：性别、年龄段、外貌特征（发型发色、五官气质、体态）、服饰风格、性格与身份背景；",
  "4) 只描述用户本人，不要描述角色，也不要编排剧情；",
  "5) 中文输出，150~250 字，信息具体、可直接用于生成立绘。",
].join("\n");

export function buildUserProfileUserText(info: CharacterInfo): string {
  return [
    "这是与用户配对的角色立绘与角色信息：",
    formatCharacterInfo(info),
    `请据此设计与该角色配对的用户化身简介（用户性别须为「${oppositeGender(
      info.gender
    )}」，与角色互为异性）。`,
  ].join("\n");
}

// 用户立绘 prompt：用户简介 + 角色信息 + 以角色立绘为风格参考图（输入图1）
export function buildUserPortraitPrompt(
  profile: string,
  info: CharacterInfo
): string {
  const userGender = oppositeGender(info.gender);
  const blocks: string[] = [];

  blocks.push(
    [
      "【任务】为 AI 陪伴双人场景生成「用户立绘」（与角色配对的玩家化身），用于后续双人场景文生图。",
      "",
      "【构图】单个用户角色居中，半身或七分身，正面或微侧，眼神看向观者。",
      "【唯一主体】画面中有且仅有一个用户角色，只有一张脸、一个头部、一个朝向、一个姿势，呈现为一张完整连贯的单幅人物特写；人物占据画面主要面积。",
      "【画面】人物主体清晰，便于作为立绘展示。",
      "【背景】图片背景需符合用户角色整体氛围以及用户简介。",
      "【质量】高分辨率、精致细节、光影柔和、面部与五官刻画精细、整体协调统一。",
    ].join("\n")
  );

  blocks.push(`【用户简介】${profile.trim()}`);

  blocks.push(
    "【风格统一｜输入图1 = 角色立绘】严格保持与参考图（角色立绘）完全一致的美术风格：画风、线条与笔触、上色方式、材质质感、光影与渲染、整体画面比例与质感；但用户为另一个全新角色，不要照搬参考图中人物的长相、发型与服饰。"
  );

  blocks.push(
    [
      "【硬性要求】",
      `1.（严格）用户性别必须为「${userGender}」，与角色性别「${
        info.gender || "未知"
      }」互为异性，严禁生成同性或性别模糊的形象。`,
      "2.（严格）用户立绘必须与角色立绘保持统一画风，二者像出自同一画师、同一作品。",
    ].join("\n")
  );

  blocks.push(
    [
      "【负向约束】避免：画面被分割成多格、同一人物重复出现、多人、多余文字水印、肢体畸形、低清模糊。",
      "【合规约束】男性角色可以裸露上半身，女性角色不可以露点。",
    ].join("\n")
  );

  return blocks.join("\n\n");
}
