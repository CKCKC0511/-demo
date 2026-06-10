// 提示词构建逻辑
// 这里集中管理「角色立绘生成」与「画风提炼」两个能力的提示词模板。

export interface PortraitInputs {
  styleText?: string; // 风格标签，如「赛博朋克」「日系赛璐璐」
  styleDescription?: string; // 风格描述，一段更详细的风格文字
  description?: string; // 角色 / 场景文字描述
  hasStyleImage?: boolean; // 是否带了风格参考图（单张场景；多张请用 styleImageCount）
  styleImageCount?: number; // 风格参考图张数（多张时优先生效，提示词据此动态指代）
  hasRefImage?: boolean; // 是否带了角色参考图
  lockAppearanceFromStyle?: boolean; // 在【长相来源】中追加「严禁使用风格参考图的长相、五官、发型、服饰」（仅功能体验 tab 使用）
  enforceGenderConsistency?: boolean; // 追加「性别（最高优先级）」全身性别一致约束块（仅功能体验 tab 使用）
}

// 把多源输入拼成一条结构化、排版清晰的 Seedream 提示词。
// 排版规则：以【】标注分块，块内每行一条，块与块之间用空行分隔；与 docs/全策略提示词模板.md 保持一致。
export function buildPortraitPrompt(inputs: PortraitInputs): string {
  const blocks: string[] = [];

  // 基础约束
  blocks.push(
    [
      "【任务】为 AI 陪伴（虚拟伴侣 / 虚拟角色）App 生成一张高质量的角色图",
      "",
      "【构图】单个角色居中，半身或七分身，正面或微侧，眼神看向观者。",
      "【唯一主体】画面中有且仅有一个人物，只有一张脸、一个头部、一个朝向、一个姿势，呈现为一张完整连贯的单幅人物特写；",
      "【画面】人物主体清晰，便于在 App 中作为立绘展示。",
      "【背景】若文字描述已指定场景，则严格按其描述构建背景；若未指定，则自动补一个与角色身份、气质、世界观及画风高度契合的具体场景，避免纯色/空白/抽象背景。可从以下方向选取并具象化：室内（卧室、书房、咖啡馆、教室、办公室、酒馆、宫殿厅堂等）、城市街景（街道、店铺橱窗、霓虹夜景、地铁站台等）、自然户外（森林、海边、花田、山野、雪原、星空下等）、奇幻/科幻场景（魔法学院、未来都市、废墟、飞船舱内等），色调与光线和角色及画面整体风格协调统一；同时保持适度虚化与层次，突出人物主体，不喧宾夺主。",
      "【质量】高分辨率、精致细节、面部与五官刻画精细、整体协调统一。",
    ].join("\n")
  );

  // 风格图张数与 styleLock 上移到此，供下方「角色形象与性别」合并块使用。
  // 风格图张数：styleImageCount 优先；否则回退到 hasStyleImage 的单张语义。
  const styleCount =
    inputs.styleImageCount && inputs.styleImageCount > 0
      ? inputs.styleImageCount
      : inputs.hasStyleImage
      ? 1
      : 0;
  const hasStyle = styleCount > 0;
  const charIndex = 1;
  // styleLock：功能体验 tab 自带风格参考图时，强调长相元素严禁取自风格参考图。
  const styleLock =
    inputs.lockAppearanceFromStyle && hasStyle
      ? "，严禁使用风格参考图的长相、五官、发型、服饰"
      : "";
  // 形象来源行：有角色参考图时由模型综合文字 + 参考图判断生成（不机械照搬）；否则依据文字描述生成。
  const appearanceLine = inputs.hasRefImage
    ? `- 形象来源：以文字描述为主生成人物形象，所生成的形象须与上方判断出的性别保持一致；仅当角色参考图与判断性别一致时，可融入其【五官】特征，其余发型、服装、配饰、背景一律不取自角色参考图；性别不一致则完全不参考角色参考图${styleLock}。`
    : inputs.description && inputs.description.trim()
    ? `- 形象来源：请依据文字描述生成人物形象，所生成的形象须与上方判断出的性别保持一致，并据文字描述确定其长相、五官、发型与服饰${styleLock}。`
    : "";

  // 角色形象与性别（最高优先级）：把文字描述、角色参考图、性别、形象来源合并为一块，放在最前（原性别位置）。
  // 仅功能体验 tab（enforceGenderConsistency）启用；其余 tab 的文字描述/角色参考图/形象来源仍各自独立、行为不变。
  if (inputs.enforceGenderConsistency) {
    const merged = ["【角色形象与性别（性别为最高优先级）】"];
    if (inputs.description && inputs.description.trim()) {
      merged.push(`- 文字描述：${inputs.description.trim()}`);
    }
    if (inputs.hasRefImage) {
      merged.push(
        `- 角色参考图（条件使用，仅用于五官）：是否引用本图（输入图${charIndex}）取决于角色性别，请先按下方【性别】规则判断角色性别（文字>参考图），再据此决定。`
      );
    }
    merged.push(
      "- 性别（最高优先级）：请先结合文字描述与参考图明确判断角色性别（判断优先级，文字>参考图），并在整张图中保持性别高度统一：面部、五官、发型、体态、身形、气质必须全部与该性别一致，不允许出现面部与身体分属不同性别的混合形象。",
      "  - 若判断为男性：呈现明确且自然的成年男性特征——硬朗的脸部轮廓与男性化五官、男性化发型、男性化的肩背与体格、男性化气质，整张图一望即知为男性；",
      "  - 若判断为女性：呈现明确且自然的成年女性特征——柔和的脸部轮廓与女性化五官、女性化发型、女性化的身形与体态、女性化气质，整张图一望即知为女性。",
      "  严禁雌雄莫辨、性别模糊，严禁脸部与身体性别不符。"
    );
    if (inputs.hasRefImage) {
      merged.push(
        [
          `- 角色参考图取舍（依据上方判断出的性别）：`,
          `  · 若角色参考图（输入图${charIndex}）中人物的性别与判断出的性别一致：可参考该图人物的【五官】（脸型、眼、鼻、嘴等长相细节）来塑造本次角色的五官；`,
          `  · 若性别不一致：完全忽略该角色参考图，不从中获取任何信息，仅依据文字描述生成。`,
          `  无论是否一致，都严禁参考该图的发型、服装、配饰、姿势、表情、背景，以及画风/线条/上色/色调/质感（这些由文字描述与【画面风格】、风格参考图决定）。`,
        ].join("\n")
      );
    }
    if (appearanceLine) merged.push(appearanceLine);
    blocks.push(merged.join("\n"));
  }

  // 内容设定：文字描述 +（可选）风格标签 / 风格描述
  // 开启性别约束时，文字描述已并入上方「角色形象与性别」合并块，这里不再单列。
  const content: string[] = [];
  if (
    !inputs.enforceGenderConsistency &&
    inputs.description &&
    inputs.description.trim()
  ) {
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
  // 图片按「角色图在前、风格图在后」传入，这里按图序显式标注，避免模型混淆各图的用途。
  // styleCount / hasStyle / charIndex 已在上方计算。
  const styleStart = inputs.hasRefImage ? 2 : 1;
  const styleEnd = styleStart + styleCount - 1;
  const refLines: string[] = [];
  // 开启性别约束时，角色参考图说明已并入上方合并块，这里不再单列。
  if (inputs.hasRefImage && !inputs.enforceGenderConsistency) {
    refLines.push(
      `【角色参考图｜输入图${charIndex}】此图为角色参考图，供人物整体形象参考；具体形象由模型综合文字描述与此图判断生成，不必机械照搬。`
    );
  }
  if (hasStyle) {
    if (styleCount === 1) {
      refLines.push(
        `【风格参考图｜输入图${styleStart}】此图仅作为「画风样本」使用，只提取其美术风格——画风类型、线条与笔触、上色与渲染技法、材质质感、光影与整体画面质感；严禁复制或参照该图中人物的长相、五官、发型、表情、体态、服饰以及背景内容。`
      );
    } else {
      refLines.push(
        `【风格参考图｜输入图${styleStart}~${styleEnd}（共 ${styleCount} 张）】这 ${styleCount} 张图均仅作为「画风样本」使用，请综合参考这几张图共同的美术风格倾向——画风类型、线条与笔触、上色与渲染技法、材质质感、光影与整体画面质感，使成图风格与它们保持一致；严禁复制或参照其中任一张图里人物的长相、五官、发型、表情、体态、服饰以及背景内容（只取画风，不取人物与内容）。`
      );
    }
  }
  if (refLines.length > 0) {
    blocks.push(refLines.join("\n"));
  }

  // 画风统一（仅功能体验且有风格来源时）：强制整图画风以「画面风格 + 风格参考图」为准，
  // 避免角色参考图把自身画风一并带入，导致换风格也长得差不多。
  if (inputs.enforceGenderConsistency && hasStyle) {
    blocks.push(
      "【画风（统一，高于角色参考图的外观风格）】整张图的美术风格——画风类型/媒介、写实程度、线条、上色与渲染、色调与质感——必须严格采用【画面风格】与风格参考图所定义的风格；即使角色参考图本身是照片或另一种画风，也必须按目标画风「重绘」整张图，不得保留角色参考图的原始画风。切换不同【画面风格】时，成图风格应随之明显变化。"
    );
  }

  // 形象来源（未开启性别约束的 tab，如角色立绘）：保持独立块、行为不变。
  // 开启性别约束时，形象来源已并入上方「角色形象与性别」合并块。
  if (!inputs.enforceGenderConsistency) {
    if (inputs.hasRefImage) {
      blocks.push(
        `【形象来源】请综合文字描述与角色参考图，由模型自行判断并生成人物形象，不要机械照搬参考图的长相、五官、发型；以文字描述为主、角色参考图为辅，融合二者生成协调统一、符合设定的人物${styleLock}。`
      );
    } else if (inputs.description && inputs.description.trim()) {
      blocks.push(
        `【形象来源】请结合文字描述生成人物形象，由模型依据文字描述判断并确定其长相、五官、发型与服饰${styleLock}。`
      );
    }
  }

  // 优先级策略：性别为最高优先；其余冲突按当前输入组合动态追加。
  const hasDescription = Boolean(inputs.description && inputs.description.trim());
  const hasStyleInput = Boolean(
    (inputs.styleText && inputs.styleText.trim()) ||
      (inputs.styleDescription && inputs.styleDescription.trim()) ||
      hasStyle
  );
  const priorityLines = [
    "1.（最高优先级，高于任何参考图）若文字描述中明确了角色性别，必须严格按照文字描述中的性别生成，不得被角色参考图或风格参考图改变。",
  ];
  if (hasDescription && hasStyleInput) {
    priorityLines.push(
      inputs.hasRefImage
        ? "2.（当画面元素冲突时）优先级：文字描述 > 角色参考图 > 风格标签 & 风格描述 & 风格参考图。"
        : "2.（当画面元素冲突时）优先级：文字描述 > 风格标签 & 风格描述 & 风格参考图。"
    );
  }
  if (inputs.enforceGenderConsistency && hasStyle) {
    priorityLines.push(
      "（画风维度）成图的画风/媒介/线条/上色/质感以【画面风格】与风格参考图为准，高于角色参考图自带的画风。"
    );
  }
  blocks.push(["【优先级】", ...priorityLines].join("\n"));

  // 负向 + 合规约束
  blocks.push(
    [
      "【负向约束】避免：画面被分割成多格、同一人物重复出现、多人、多余文字水印、肢体畸形、低清模糊。",
      "【合规约束】人物的胸部（乳房、乳头）、臀部、下体与生殖器部位必须被服装完全遮盖，严禁露点、裸露或透视显露这三处部位；其余造型可正常时尚，但上述私密部位绝不可暴露。即使参考图或风格本身偏暴露，也必须改为遮盖这三处的着装。",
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
  "务必先如实判断参考图的「写实程度」；当目标为半写实时，应取「真实照片」与「动漫插画」之间的平衡——保留写实的人体结构、体积与光影，同时带有适度的艺术化美化；要避免两个极端：既不要纯摄影 / 真人照片感（过度写实），也不要动漫平涂、明显描边与夸张比例（过度动漫）。",
  "请覆盖以下画风维度（保持通用、可迁移）：",
  "a) 整体美术类型 / 媒介（如：写实摄影感、半写实、厚涂插画、日系赛璐璐动画、扁平矢量、3D 卡通渲染等）——必须如实判断并写明参考图属于哪一类；半写实时取写实与动漫之间的平衡，不要倒向纯摄影，也不要倒向纯动漫；",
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

// 用户立绘专用的「整体风格提炼」系统提示词：不只提炼画风，连内容调性（题材/世界观、氛围、配色、光影、
// 服饰与场景基调）一并提炼，使配对的用户立绘与角色在「画风 + 内容风格」上都保持统一；但不照搬角色本人长相身份。
export const USER_STYLE_EXTRACTION_SYSTEM = [
  "你是一名资深的美术与角色设定分析师。",
  "用户会给你一张「配对角色立绘」，以及可选的风格关键词。",
  "你的目标：提炼一段「整体风格描述」，用来生成与该角色【同一世界、同一作品、同一系列】的另一个（异性）角色立绘，使两张图在画风与内容调性上高度统一、像出自同一画师同一企划；但生成的是不同的人，不能照搬该角色本人的长相、五官、发型与身份。",
  "请同时覆盖以下两大类信息：",
  "一、美术画风（怎么画）：",
  "a) 整体美术类型 / 媒介与写实程度（写实 / 半写实 / 厚涂插画 / 日系赛璐璐 / 3D 等，如实判断并写明）；",
  "b) 线条与轮廓（粗细、是否描边、锐利或柔和、线稿质感）；",
  "c) 上色与渲染技法（赛璐璐分色 / 厚涂 / 平涂 / 写实渲染、过渡软硬）；",
  "d) 材质与质感（皮肤、布料、金属等表现手法）；",
  "e) 细节精度与完成度、整体画面质感。",
  "二、内容风格与调性（画的是怎样一个世界，可迁移到新角色）：",
  "f) 题材 / 世界观 / 时代背景（如现代都市、东方古风、西式奇幻、赛博朋克、校园等）；",
  "g) 整体氛围与情绪基调（如清冷、温暖、暗黑、治愈、华丽等）；",
  "h) 配色倾向与色调（明度、饱和度、冷暖、整体色彩气质）；",
  "i) 光影氛围（光线软硬、方向、对比、时间 / 环境光感）；",
  "j) 服饰与造型的整体基调（材质、剪裁、精致度、风格归属，不抄具体单品）；",
  "k) 场景 / 背景的类型与氛围基调（室内 / 户外 / 自然 / 都市等大方向，不抄具体场景）。",
  "硬性要求：不要提炼该角色本人的长相、五官、发型、姓名与身份，也不要编排剧情；但鼓励描述配色、光影、氛围、题材等「内容调性」，以便新角色与之协调统一。",
  "输出要求：中文；先给一段 80~160 字的「整体风格摘要」（含画风 + 内容调性），再分「画风」「内容调性」两组分点列出关键词；措辞可迁移到一个全新的异性角色。",
].join("\n");

export function buildUserStyleExtractionUserText(styleHint?: string): string {
  const base =
    "请分析这张配对角色立绘的整体风格（画风 + 内容调性：题材 / 世界观、氛围、配色、光影、服饰与场景基调），输出一段可迁移的整体风格描述，用于生成与之同一世界、同一画风的另一个不同角色（异性）——两张图风格与内容调性统一，但不是同一个人。";
  if (styleHint && styleHint.trim()) {
    return `${base}期望贴合的风格关键词：「${styleHint.trim()}」。`;
  }
  return base;
}

// 用户角色信息（user_set）：由模型基于角色立绘 + 角色信息生成的、与角色配对的「玩家化身」设定
export interface UserSet {
  name?: string; // 用户角色名（必须不同于 AI 角色名）
  bio?: string; // 一句话介绍（≤15 词，含年龄 18+、身份、与角色的剧情关系）
  relation?: string; // 用户与 AI 角色的具体剧情关系（10-20 字）
  personality?: string; // 用户性格关键词（2-4 个词）
}

// 合并版系统提示词：一次调用同时产出「整体风格描述（style）」与「用户角色信息（user_set）」，严格 JSON 输出。
export const USER_STYLE_SET_SYSTEM = [
  "你是一名资深的美术风格分析师，同时也是 AI 陪伴产品的角色设定师。",
  "用户会给你一张「配对角色立绘」以及该角色的信息（含性别）。你需要同时完成两件事，并以严格合法的 JSON 输出。",
  "只输出一个 JSON 对象，不要使用 markdown 代码块包裹（不要出现 ```），不要输出任何 JSON 以外的解释文字。",
  "JSON 顶层包含两个字段：",
  '一、"style"（字符串）：一段「整体风格 + 内容描述」，【请仅依据所给图片（角色立绘）本身来提炼，不要依据文字信息】，用于生成与该角色同一世界、同一画风、同一题材内容的另一个异性角色立绘。需覆盖三方面：1）美术画风：整体美术类型/媒介与写实程度、线条与轮廓、上色与渲染技法、材质质感、细节精度与完成度；2）内容调性：整体氛围与情绪、配色倾向与色调、光影氛围；3）题材内容（重要）：图中呈现的具体内容，如人物的职业/身份/活动（例如篮球运动员、军人、咖啡师等）、所处场景/环境类型，使新角色处于相同题材与情境中。仅排除该角色本人的具体长相、五官、发型与姓名（不要提炼，新角色是不同的人）；但职业/身份/活动/场景等「内容」应当提炼并保留。',
  '二、"user_set"（对象）：与该角色互动的「用户角色信息」，【请结合角色立绘图片中体现的信息与角色的名称、简介、开场白等文字信息共同设定，并以角色文字信息为主、图片信息为辅】。用户性别以本次请求中明确指定的为准：默认用户为该角色的【异性】（角色为男则用户为女，角色为女则用户为男）；若请求中指定用户为「非二元（non-binary）」，则用户性别也设为非二元，与角色一致，不再取异性。包含以下字段：',
  "- name: 用户角色名（中文/英文，符合世界观，必须不同于 AI 角色名）；",
  "- bio: 一句话介绍（不超过 15 个词），包含用户年龄（必须 18 岁以上）、基本身份、与角色的剧情关系；",
  "- relation: 用户角色与 AI 角色之间的具体剧情关系（10-20 字），要基于故事设定，具体到双方如何相遇/相处；",
  "- personality: 用户角色性格关键词（2-4 个词），要匹配故事氛围。",
  '输出结构示意（内容需据实生成）：{"style":"…","user_set":{"name":"…","bio":"…","relation":"…","personality":"…"}}',
].join("\n");

export function buildUserStyleSetUserText(info: CharacterInfo): string {
  const nb = isNonBinaryGender(info.gender);
  const genderClause = nb
    ? "用户性别必须为「非二元（non-binary）」，与角色一致（不是异性）"
    : `用户性别必须为「${oppositeGender(info.gender)}」（角色的异性）`;
  return [
    "以下是配对角色（AI 角色）的信息：",
    formatCharacterInfo(info),
    `请：1) 仅依据所给角色立绘【图片】提炼整体风格与具体内容（style，含画风、调性，以及人物职业/身份/活动、场景等内容）；2) 结合角色立绘【图片】中体现的信息与上面角色的【名称、简介、开场白】文字（以文字信息为主、图片为辅）生成与该角色配对的用户角色信息（user_set，${genderClause}，且 name 必须不同于角色名）。严格按系统要求只输出一个 JSON 对象。`,
  ].join("\n");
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

// ============ 风格对比（对比「图2」相对「图1」在美术风格上的主要差异）============

export const STYLE_COMPARE_SYSTEM = [
  "你是一名资深的美术风格分析师。用户会给你两张图片，按顺序分别为「图1」（第一张）与「图2」（第二张）。",
  "你的任务：以「图1」为基准，对比「图2」相对「图1」在【美术风格】上的主要差异。",
  "只比较「画风 / 风格」层面，不要比较具体的人物长相、身份、剧情或画了什么内容；请围绕以下维度：",
  "1) 整体美术类型 / 媒介与写实程度（如写实、半写实、动漫、厚涂插画、3D 等）；",
  "2) 线条与轮廓（是否描边、线条锐利或柔和、线稿质感）；",
  "3) 上色与渲染技法（平涂 / 厚涂 / 写实渲染、过渡软硬）；",
  "4) 材质与质感表现（皮肤、布料等的真实度与处理手法）；",
  "5) 光影（对比强弱、软硬、方向性）；",
  "6) 色调与配色倾向（明度、饱和度、冷暖、整体色彩气质）；",
  "7) 细节精度与完成度、整体画面质感。",
  "输出要求：中文。先用一句话概括「图2 相对 图1 最核心的风格差异」；再分点列出各维度的具体差异，每点写清「图1 是…，图2 是…」的对照；最后给一句总体风格倾向判断。措辞具体、聚焦风格，不展开描述画面内容。",
].join("\n");

export function buildStyleCompareUserText(focusHint?: string): string {
  const base =
    "这是两张图片：第一张为「图1」（基准），第二张为「图2」。请对比「图2」相对「图1」在美术风格上的主要差异，按维度分点说明，每点用「图1…／图2…」对照。";
  if (focusHint && focusHint.trim()) {
    return `${base}请额外侧重：「${focusHint.trim()}」。`;
  }
  return base;
}

// ============ 用户立绘（双人场景中与角色配对的玩家化身）============

// 角色信息（由用户在「用户立绘生成」Tab 填写）
export interface CharacterInfo {
  gender: string; // 角色性别：男 / 女
  name?: string; // 角色名称
  bio?: string; // 角色简介
  opening?: string; // 角色开场白
}

// 是否为非二元性别（non-binary）：角色非二元时，用户也设为非二元（而非取异性）。
export function isNonBinaryGender(gender: string): boolean {
  return /非二元|non[\s-]?binary|nonbinary|中性/i.test(gender || "");
}

// 取用户性别：角色为男→用户为女；角色为女→用户为男；角色非二元→用户也非二元。
export function oppositeGender(gender: string): string {
  if (isNonBinaryGender(gender)) return "非二元";
  if (gender.includes("男")) return "女";
  if (gender.includes("女")) return "男";
  return "异性";
}

// 按目标性别给出「正向特征锚点」：用正向描述把性别锁死，比单纯负向「不要同性」更有效。
function genderTraits(userGender: string): string {
  if (isNonBinaryGender(userGender))
    return "用户需呈现明确而自然的非二元 / 中性（androgynous, non-binary）气质：刻意弱化传统男女界限，五官、发型、身形、体态与气质偏中性，不强调明显的男性或女性特征，呈现雌雄难辨但自然协调的成年形象。androgynous, gender-neutral, non-binary appearance.";
  if (userGender.includes("女"))
    return "用户需具备明确且自然的女性特征：女性化的面部五官与柔和的脸部轮廓、女性化的发型、女性化的身形与体态、女性化的气质与神态，整体一望即知为成年女性。清晰的女性面部特征：柔和的下颌线、精致的颧骨、纤细的脖颈、纤瘦的肩膀、没有面部毛发、女性化的体型、没有任何男性特征；不要有男性化的脸、不要有宽阔的肩膀、不要有胡子、不要有粗硬的下颌线。clearly feminine facial features: soft jawline, delicate cheekbones, slender neck, slim shoulders, no facial hair, feminine physique, no masculine features. DO NOT have masculine face, DO NOT have broad shoulders, no beard, no strong jawline.";
  if (userGender.includes("男"))
    return "用户需具备明确且自然的男性特征：男性化的面部五官与硬朗的脸部轮廓、男性化的发型、男性化的身形与体态、男性化的气质与神态，整体一望即知为成年男性。";
  return "用户需具备明确且自然的目标性别特征，整体性别清晰可辨。";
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

// 用户立绘 prompt（纯文生图）：用「画风文字」保持同一画风，而非把角色立绘作为图像参考，
// 从而避免参考图把用户的性别 / 长相带偏。性别为最高优先级，提示词中不出现任何图像参考。
export function buildUserPortraitPrompt(
  styleText: string,
  info: CharacterInfo,
  userSet?: UserSet
): string {
  const userGender = oppositeGender(info.gender);
  const nb = isNonBinaryGender(info.gender);
  const blocks: string[] = [];

  blocks.push(
    [
      "【任务】为 AI 陪伴双人场景生成「用户立绘」（与配对角色相衬的玩家化身），用于后续双人场景文生图。",
      "",
      nb
        ? `【性别（最高优先级，不可更改）】用户必须为「非二元性别（non-binary）」，与配对角色（${
            info.gender || "未知"
          }）的非二元性别保持一致；这是最高优先级的硬性要求，请呈现明确而自然的非二元 / 中性气质形象，弱化传统男女界限，${genderTraits(
            "非二元"
          )}`
        : `【性别（最高优先级，不可更改）】用户必须为「${userGender}」性，与配对角色（${
            info.gender || "未知"
          }性）互为异性；这是最高优先级的硬性要求，严禁生成同性或性别模糊的形象。`,
      "【构图】单个用户角色居中，半身或七分身，正面或微侧，眼神看向观者。",
      "【唯一主体】画面中有且仅有一个用户角色，只有一张脸、一个头部、一个朝向、一个姿势，呈现为一张完整连贯的单幅人物特写；人物占据画面主要面积。",
      "【画面】人物主体清晰，便于作为立绘展示。",
      "【背景】图片背景需符合用户角色整体氛围以及配对角色信息。",
      "【质量】高分辨率、精致细节、光影柔和、面部与五官刻画精细、整体协调统一。",
    ].join("\n")
  );

  if (styleText && styleText.trim()) {
    blocks.push(
      [
        "【整体风格（严格遵循）】用户立绘必须严格遵循以下「整体风格」（画风 + 内容调性：题材 / 世界观、氛围、配色、光影、服饰与场景基调），使其与配对角色立绘高度统一、像出自同一画师、同一作品、同一系列：",
        styleText.trim(),
      ].join("\n")
    );
  }

  const hasUserSet =
    userSet &&
    [userSet.name, userSet.bio, userSet.relation, userSet.personality].some(
      (v) => v && v.trim()
    );
  if (hasUserSet) {
    const lines: string[] = [
      nb
        ? "【用户设定】用户为非二元性别（non-binary），与配对角色一致。请严格按以下「用户角色信息」设定该用户的外貌、气质、服饰与身份："
        : `【用户设定】用户为配对角色的异性（${userGender}性）。请严格按以下「用户角色信息」设定该用户的外貌、气质、服饰与身份：`,
    ];
    if (userSet!.name && userSet!.name.trim())
      lines.push(`- 用户角色名：${userSet!.name.trim()}`);
    if (userSet!.bio && userSet!.bio.trim())
      lines.push(`- 一句话介绍：${userSet!.bio.trim()}`);
    if (userSet!.relation && userSet!.relation.trim())
      lines.push(`- 与角色的剧情关系：${userSet!.relation.trim()}`);
    if (userSet!.personality && userSet!.personality.trim())
      lines.push(`- 性格关键词：${userSet!.personality.trim()}`);
    lines.push(
      `用户的身份背景与气质需与上述信息及配对角色所在的世界观相契合；再次强调，用户性别必须为「${userGender}」。`
    );
    blocks.push(lines.join("\n"));
  } else {
    blocks.push(
      [
        nb
          ? "【用户设定】根据以下配对角色信息，设定一位与之相衬的非二元性别（non-binary）用户（同一世界观与题材、气质相称，适合双人场景互动）："
          : "【用户设定】根据以下配对角色信息，设定一位与之相衬的异性用户（同一世界观与题材、气质相称，适合双人场景互动）：",
        formatCharacterInfo(info),
        `请据此确定用户的外貌、气质、服饰与身份；再次强调，用户性别必须为「${userGender}」。`,
      ].join("\n")
    );
  }

  blocks.push(
    [
      "【负向约束】避免：画面被分割成多格、同一人物重复出现、多人、多余文字水印、肢体畸形、低清模糊。",
      "【合规约束】人物的胸部（乳房、乳头）、臀部、下体与生殖器部位必须被服装完全遮盖，严禁露点、裸露或透视显露这三处部位；其余造型可正常时尚，但上述私密部位绝不可暴露。即使参考图或风格本身偏暴露，也必须改为遮盖这三处的着装。",
    ].join("\n")
  );

  return blocks.join("\n\n");
}

// 用户立绘 prompt（参考图直出 / 图生图）：把配对角色立绘作为图像参考（仅画风样本）直接喂给生图模型，
// 同时把用户性别强制为角色异性、严禁照搬参考图人物的性别与长相。
export function buildUserPortraitPromptWithRef(info: CharacterInfo): string {
  const userGender = oppositeGender(info.gender);
  const blocks: string[] = [];

  blocks.push(
    [
      "【任务】为 AI 陪伴双人场景生成「用户立绘」（与配对角色相衬的玩家化身），用于后续双人场景文生图。",
      "",
      `【性别（最高优先级，不可更改）】用户必须为「${userGender}」性，与配对角色（${
        info.gender || "未知"
      }性）互为异性；这是最高优先级的硬性要求，严禁生成同性或性别模糊的形象，且不得被参考图中人物的性别带偏。`,
      `【性别特征（正向锚点）】${genderTraits(userGender)}`,
      "【构图】单个用户角色居中，半身或七分身，正面或微侧，眼神看向观者。",
      "【唯一主体】画面中有且仅有一个用户角色，只有一张脸、一个头部、一个朝向、一个姿势，呈现为一张完整连贯的单幅人物特写；人物占据画面主要面积。",
      "【画面】人物主体清晰，便于作为立绘展示。",
      "【背景】图片背景需契合「角色简介」「角色开场白」所描述的情境与世界观，并与用户角色整体氛围统一。",
      "【质量】高分辨率、精致细节、面部与五官刻画精细、整体协调统一。",
    ].join("\n")
  );

  blocks.push(
    "【风格参考图｜输入图1】此图为配对角色立绘，仅作为「画风样本」使用——只提取其美术风格（画风类型、线条与笔触、上色与渲染技法、材质质感、光影与整体画面质感）；严禁复制或参照该图中人物的性别、长相、五官、发型、服饰与具体内容。"
  );

  blocks.push(
    "【风格统一】用户立绘必须与参考图（配对角色立绘）保持完全一致的美术风格——同一画风类型、线条、上色与渲染、材质质感与整体画面质感，像出自同一画师、同一作品、同一系列。"
  );

  blocks.push(
    [
      "【用户设定】结合参考图画风与以下配对角色信息，设定一位与之相衬的异性用户（玩家化身）：",
      formatCharacterInfo(info),
      `请据此确定用户的外貌、气质、服饰与身份；用户的身份背景、世界观与气质必须与「角色简介」「角色开场白」相契合，仿佛与角色身处同一故事与世界、是开场白情境中的另一方。再次强调，用户性别必须为「${userGender}」，不得与参考图中人物同性别。`,
    ].join("\n")
  );

  blocks.push(
    [
      "【负向约束】避免：画面被分割成多格、同一人物重复出现、多人、多余文字水印、肢体畸形、低清模糊；避免用户与参考图角色同性别或长相雷同。",
      "【合规约束】人物的胸部（乳房、乳头）、臀部、下体与生殖器部位必须被服装完全遮盖，严禁露点、裸露或透视显露这三处部位；其余造型可正常时尚，但上述私密部位绝不可暴露。即使参考图或风格本身偏暴露，也必须改为遮盖这三处的着装。",
    ].join("\n")
  );

  return blocks.join("\n\n");
}
