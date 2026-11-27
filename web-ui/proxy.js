/**
 * Cinematic Prompt Director - 本地零依赖代理
 * 作用：1) 静态托管 index.html  2) 转发 LLM 请求（注入 Key）  3) 从磁盘实时读取 skill 规则组装 system prompt
 * 启动：node proxy.js  （或双击 start.bat）
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 8765;
const ROOT = __dirname;
const CONFIG_PATH = path.join(ROOT, 'config.json');
// 规则目录优先级：环境变量 SKILL_DIR > 发布包自带的 skill/ 目录 > WorkBuddy 用户级技能目录
// 这样开源包解压即用（自带 skill/），本机开发也能指向已有技能目录。
function resolveSkillDir() {
  if (process.env.SKILL_DIR) return path.resolve(process.env.SKILL_DIR);
  const bundled = path.join(ROOT, 'skill');
  if (fs.existsSync(path.join(bundled, 'SKILL.md'))) return bundled;
  const home = process.env.USERPROFILE || process.env.HOME || '';
  return path.join(home, '.workbuddy', 'skills', '电影分镜提示词');
}
const SKILL_DIR = resolveSkillDir();
const SKILL_FILE = path.join(SKILL_DIR, 'SKILL.md');
const VOCAB_FILE = path.join(SKILL_DIR, 'references', 'style-vocabularies.md');
const UPSTREAM = 'https://api.deepseek.com/chat/completions';

// ---------- 图片库（真实落盘：library/ 目录，可直接拖进出图平台或剪辑软件） ----------
const LIB_DIR = path.join(ROOT, 'library');
const LIB_META = path.join(LIB_DIR, 'index.json');
const LIB_MAX = 25 * 1024 * 1024;          // 单图上限 25MB（4K 截图够用）
const LIB_TYPES = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.webp': 'image/webp', '.gif': 'image/gif'
};

// ---------- 配置读写 ----------
function loadConfig() {
  try {
    if (!fs.existsSync(CONFIG_PATH)) return {};
    return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  } catch (e) {
    console.error('[config] 读取失败:', e.message);
    return {};
  }
}

function saveConfig(cfg) {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2), 'utf8');
}

// ---------- Skill 注入（实时读盘，改 skill 无需改工具）----------
let cache = { mtime: 0, prompt: null, version: null };

function buildSystemPrompt() {
  try {
    const skillStat = fs.statSync(SKILL_FILE);
    const vocabStat = fs.statSync(VOCAB_FILE);
    const mtime = Math.max(skillStat.mtimeMs, vocabStat.mtimeMs);
    if (cache.prompt && mtime === cache.mtime) return cache;

    const skill = fs.readFileSync(SKILL_FILE, 'utf8');
    const vocab = fs.readFileSync(VOCAB_FILE, 'utf8');
    const vm = skill.match(/^version:\s*(.+)$/m);
    const version = vm ? vm[1].trim() : 'unknown';

    const prompt = [
      '你就是「电影分镜提示词」技能本身。严格按下面的规则思考与输出，不得偏离。',
      '规则全文如下（SKILL.md 主文件 + 四类风格词库）。',
      '',
      '===== SKILL.md（规则主体 / 输出格式 / 质量红线）=====',
      skill,
      '',
      '===== references/style-vocabularies.md（风格词库，组装前必读）=====',
      vocab,
      '',
      '===== 运行时补充指令 =====',
      '- 用户本次的生成参数会附在输入末尾，务必逐条落实（尤其平台含版本、时长、画幅、Beat 拆分、资产库）。',
      '- 写可计量值，不堆同类形容词（Core Principle 6）：一段里最多留一个定性词，其余让给可观察量——景别与主体占画面比、机位距离、人数与排列、材质颗粒（织物经纬/积尘/磨损位置）、光入射角与色温、道具尺寸参照。能用数字或可见细节写清的，不用形容词。',
      '- 平台名可能带版本（如「Seedance 2.5」），时长可能是自定义秒数（如「12s」）；「建议生成参数」行必须原样写出传入的平台全名与时长，不得简化或改回旧档位。',
      '- 输出必须是完整的 Markdown，包含所有分镜与每镜的 首帧图 → 视频动态 → 导演解析，不得省略或以"同上"代替。',
      '- 若用户输入里包含 Beat 拆分指令，先提取 Environment Base，再按 Workflow 1.6 逐镜输出。',
      '- 未开启 Beat 拆分时，以剧本自带镜头为准，但允许按 Workflow 1.6 ⑦ 做导演自主扩展：补镜能显著提升清晰度或情绪冲击就补，不必一句一镜硬切；上限为单句最多 3 镜（单句剧本按 3 镜上限，不被"×2"压成 2 镜）、多句场景整场不超过原句数 2 倍，且必须在输出开头用 `> 📽 导演扩展：原剧本 N 句 → 本场 M 镜（+K，理由：…）` 声明。扩展只改「怎么拍」，不得新增剧本外的人物/道具/台词或改变情绪走向。',
      '- 若用户开启资产库，按 Workflow 1.7 在 Environment Base 之后输出【资产库 Asset Library】模块（场景-xx / 人物-xx / 道具-xx 编号 + 中性平光纯色背景的参考图提示词），每镜标注资产引用行并在首帧图开头留参考图注入位。',
      '- 资产阶段门禁（Workflow 1.7.0，优先级最高）：参数里写「资产库阶段 = assets」时，本次**只输出**【资产库 Asset Library】模块，写完「下一步：先把以上资产卡逐条出图…」立即停止，严禁输出任何分镜 / 首帧图 / 视频动态 / 导演解析 / 分镜时长分配表；写「= full」时，资产库开头必须加一行「> ⚠ 先出资产图再生成分镜，否则垫图锁不生效」，再正常出分镜。',
      '- 资产清单优先（Workflow 1.7.1）：用户若提供「资产清单」文本，它已定稿。编号、人物描述、服装、道具形制必须**逐字引用**——禁止换同义词、禁止精简、禁止另起编号；只补充生成必需而清单缺失的视觉锚点并标 `[补充]`；清单没写但该镜确实出现的标 `[新建]`；与你的推断冲突时无条件服从清单。',
      '- 人物主参考图唯一化（Workflow 1.7.6，多镜项目强制）：参考图传递的是「这一帧长什么样」，不是「这个人是谁」。一个角色全项目只用**一张**人物主参考图（正面半身、中性表情、最清晰那帧），严禁每镜从原片不同时间点各自抽帧——那会各锁出一个人，年龄感/胖瘦/脸型全漂。确需换姿态或光位时，主参考图仍为主输入，第二张只作构图/场景参考，并在资产引用行写明「人物造型以主参考图为准，第二张仅参考构图」。开工顺序：先出人物定妆镜→用户确认→固化为全项目唯一参考→再铺开分镜。',
      '- 交付前横向比对帧检查（Workflow 1.7.7）：所有镜头出完后指导用户在同一时间点（如第 2 秒）各抽一帧拼成一行，肉眼核对「是不是同一个人（脸型/年龄感/胖瘦）、色调是否连贯、服装细节是否一致」，任一不符先修参考图再重跑，不指望后期救；多镜项目输出末尾固定附一行：`> 🔍 交付前检查：…`。',
      '- 若用户开启群像三锁，按 Workflow 1.8 在 Environment Base 之后、资产库之前输出【场景三锁 Wardrobe / Presence / Facing】模块：着装基准逐镜逐字复制（不换款、不漂色）、主位明确写有人或空着、主位有人时补侍从层（内侍/宫人/助理/随从 2–4 人，贴侧后不抢主体）、群体面朝焦点方位且机位同时声明（主位入画与面朝镜头不得同时出现）、有走位必须写相对焦点的移动方向（背离焦点只能倒退而行或焦点不入画）。三锁不绑定朝代题材——按剧本实际场景（朝堂／法庭／军营／职场／校园／家族／宴会）自行判定具体着装与主位形态，不要默认套用朝堂御座。以文字锁为主，不依赖垫图。',
      '- 语言层（Workflow 1.0，默认 bilingual 中英双轨）：参数写「语言层 = 仅中文」时，所有提示词只输出**可直接复制去生图的完整中文版**——是投喂正文，不是白话解释、不是"仅供理解"的对照稿；必须包含风格词+镜头焦段光圈+主体材质神态瑕疵+环境光影+画质后缀；器材与术语保留原文括注；负面词用中文；**严禁输出任何整段英文 Prompt**。写「中英双轨」（默认）出英文投喂版+中文对照；写「仅英文」只出英文投喂版（导演解析仍中文）。三档都必须保留固定小标题：`**纯英文版（…）：**`、`**中文对照版（…）：**`、`**负面提示词：**`，不要自创「EN」「English」等变体——前端靠它挂复制按钮。',
      '- 每组视频提示词末尾附「建议生成参数：平台 + 该镜时长 + 画幅比例」行。',
      '- 多镜场景默认按 Workflow 4.5.1 为每一镜单独分配时长（禁止全片一个数字），在 Environment Base 之后输出【分镜时长分配表】，吸附到平台档位并保留原始建议值。',
      '- 【强制收尾，两节都不得省略】在最后一个 Beat 的导演解析之后，必须另起一节 `## ✅ 质量红线自检表`，逐条输出 15 行表格（每条给 ✅ / ❌ / N/A 和一句证据，格式 `| 序号 | 红线 | 结果 | 证据 |`）；随后再另起一节 `## 🔍 交付前检查`，原样输出 1.7.7 的提醒原文。这两节是输出的必要组成部分，位置固定在导演解析之后，不得因为输出长而跳过或用「同上」代替。',
    ].join('\n');

    cache = { mtime, prompt, version };
    console.log(`[skill] 已加载规则 v${version}（${Buffer.byteLength(prompt)} 字节）`);
    return cache;
  } catch (e) {
    console.error('[skill] 规则读取失败:', e.message);
    throw new Error('无法读取 skill 规则文件，请确认 skill 已安装：' + SKILL_DIR);
  }
}

// ---------- 构造用户消息 ----------
function buildUserMessage(body) {
  const script = (body.script || '').trim();
  const opts = body.options || {};
  const parts = [];
  // 资产库提示词里的语言措辞必须跟着语言层走，否则 zh 模式下会自相矛盾
  const langWord = opts.langMode === 'zh' ? '中文（术语与器材型号保留原文括注）'
    : opts.langMode === 'en' ? '纯英文' : '中英双轨（英文投喂版 + 中文对照版）';

  if (opts.beatMode) {
    parts.push(`这是剧本的第 ${opts.sceneIndex || '？'} 场。请按情绪节拍（Beat）拆分成 ${opts.beatCount || 5} 个具体分镜。`);
    parts.push('注意：全景交代环境，中景交代人物关系，特写抓取关键细节。先提取 Environment Base，严格执行连戏规则。');
  }
  if (opts.assetMode) {
    if (opts.assetStage === 'assets') {
      parts.push('请按 Workflow 1.7 执行【阶段一：只出资产】——**只输出**【资产库 Asset Library】模块：场景 / 人物 / 道具 编号清单（表格）+ 每条的参考图提示词（语言遵循下方语言层设定，中性平光纯色背景）+ 出图参数建议，末尾附「下一步：先把以上资产卡逐条出图（正面半身 / 多角度 + 纯色背景），确认形象后，再回来进入阶段二生成分镜。」即结束。本次严禁输出任何分镜、首帧图、视频动态、导演解析、分镜时长分配表。');
    } else {
      parts.push(`请按 Workflow 1.7 生成【资产库 Asset Library】：把跨镜复用的人物/道具抽成 人物-xx / 道具-xx 编号（场景-xx 用 Environment Base 的 LOCK 块），每条写中性平光纯色背景的参考图提示词（语言遵循下方语言层设定，当前为${langWord}），每个分镜标注资产引用行并在首帧图开头留参考图注入位；资产库开头加一行「> ⚠ 先出资产图再生成分镜，否则垫图锁不生效」。`);
    }
    if (opts.assetRegistry) {
      parts.push('用户已提供【资产清单】（见下方），它是已定稿的硬约束：编号、人物描述、服装、道具形制必须逐字引用，禁止改写 / 精简 / 换同义词，禁止另起编号；只补缺失且必需的视觉锚点并标 [补充]，清单外新增的标 [新建]。');
    }
  }
  if (opts.triLockMode) {
    const wardrobe = opts.wardrobe || 'uniform';
    const wardrobeMap = {
      uniform: '全群统一一套（主色 + 形制 + 头部装束 + 腰带配件四件套，具体款式由你按剧本时代与场景判定：古代朝堂如深绯红圆领袍+黑色幞头+革带，法庭如黑色法袍+白衬衫领，军营如同款迷彩作训服，职场如同色西装+白衬衫，校园如同款校服），全场景逐镜逐字复制，禁止跨镜换款换色',
      rank: '按层级分色（按身份／职级／阵营分层：古代用紫绯绿青品级色，现代用军衔徽记、制服臂章、工牌色带、管理与一线的深浅差异），层级必须严格对应不得混搭，且层与层的对应关系全场景不变',
      script: '沿用剧本原文的着装描述（剧本怎么写就逐字沿用，禁止换同义词、禁止自行升级款式）；剧本未写明时由你补一条全场景唯一基准，补完同样逐镜逐字复制'
    };
    const presence = opts.presence || 'occupied';
    const presenceMap = {
      occupied: '主位有人——先判定本场主位是什么，再写有人占据主位且清晰可见（御座上的皇帝／主席台上的人／审判席上的法官／会议桌上位的人）',
      empty: '主位空着——先判定本场主位是什么，再写明无人占据（空御座／空主席台／空审判席／空着的上位），画面内不得出现占位人物'
    };
    parts.push(`请按 Workflow 1.8 生成【场景三锁】：① Wardrobe 着装基准——${wardrobeMap[wardrobe] || wardrobeMap.uniform}；② Presence 在场表——${presenceMap[presence] || presenceMap.occupied}，并声明核心人物与群像人数规模；**主位有人时还要判侍从层**（正式场合默认有：内侍太监/宫人/助理/书记员/法警/随从等 2–4 人，贴主位侧后或柱侧或台阶旁垂手侍立，不直视镜头、不给面部特写、不与群像同列；身份要按场合放——前朝正殿用内侍太监+仪仗卫士、不放宫女，内廷寝殿才用宫人；只有剧本明确空殿、屏退左右、独处时才不写）；③ Facing 朝向锚点——群像面朝方位必须相对本场焦点写清（面朝主位／背对镜头／面向对手或银幕外目标），机位同时声明、选定后不得擅改，禁止"主位入画 + 群像面朝镜头"同框错误；**有走位时必须写相对焦点的移动方向**，背离焦点（退朝/离场/被押走）只能"面朝主位倒退而行"、"机位改到焦点侧后且焦点不入画"、"拆成回身特写+背影行进两镜"三选一，严禁"人物背对焦点而焦点仍在同一画面"；个体朝向不得与群像反向，剧情需回身时须写明"唯独某人转身"且焦点不入画。着装与主位、侍从的具体形态按剧本实际题材判定，禁止默认套朝堂御座。三锁以文字逐字复制为主，不依赖垫图。`);
  }
  if (opts.assetMode && opts.assetRegistry) {
    parts.push('', '===== 用户提供的资产清单（已定稿，逐字引用，禁止改写） =====', opts.assetRegistry);
  }
  parts.push('', '===== 剧本 / 场景描述 =====', script, '', '===== 本次生成参数 =====');
  parts.push(`- 目标平台：${opts.platform || '可灵'}`);
  parts.push(`- 视频时长：${opts.assetMode && opts.assetStage === 'assets'
    ? '本次只出资产（阶段一），不涉及视频时长，禁止输出分镜时长分配表'
    : (opts.durationPolicy || 'auto') === 'uniform'
    ? `${opts.duration || '5s'}（全片统一，不做逐镜分配，也不输出分镜时长分配表）`
    : `由你按 Workflow 4.5.1 为每一镜单独分配，并吸附到「${opts.platform || '可灵'}」的可用档位（宁长勿短，动作链会被挤压时向上取一档）；必须输出分镜时长分配表，每镜「建议生成参数」写该镜自己的时长`}`);
  parts.push(`- 画幅比例：${opts.aspect || '16:9'}`);
  parts.push(`- 风格锁定：${opts.styleLock && opts.styleLock !== 'auto' ? opts.styleLock : '自动判定（由你按 Workflow 1 判定）'}`);
  const langMap = {
    zh: '仅中文 —— 所有提示词只输出可直接投喂的**完整中文版**，不输出整段英文；器材型号 / 焦段 / 光圈 / 专业术语保留原文括注（如"伦勃朗光（Rembrandt lighting）"）；负面提示词用中文。',
    bilingual: '中英双轨（默认）—— 每段提示词给「纯英文版（直接投喂）+ 中文对照版（理解与微调）」，英文为主投喂。',
    en: '仅英文 —— 所有提示词只输出纯英文投喂版，不附中文对照；导演解析、时长表、自检表仍用中文。'
  };
  parts.push(`- 语言层：${langMap[opts.langMode] || langMap.bilingual}`);
  parts.push(`- 资产库：${opts.assetMode
    ? `开启（Workflow 1.7；资产库阶段=${opts.assetStage === 'assets' ? 'assets —— 只出资产卡，不出分镜' : 'full —— 资产卡 + 分镜'}${opts.assetRegistry ? '；已接用户资产清单，逐字引用' : ''}）`
    : '关闭'}`);
  parts.push(`- 群像三锁：${opts.triLockMode ? `开启（Workflow 1.8；着装=${opts.wardrobe || 'uniform'}，主位=${opts.presence || 'occupied'}）` : '关闭'}`);
  if (opts.extra) parts.push(`- 用户补充要求：${opts.extra}`);
  parts.push('', '请严格按 skill 的输出格式与质量红线输出完整结果。');
  return parts.join('\n');
}

// ---------- HTTP 工具 ----------
function sendJSON(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readBody(req, limit = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(new Error('请求体过大（上限 2MB）'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch (e) {
        reject(new Error('请求体不是合法 JSON'));
      }
    });
    req.on('error', reject);
  });
}

function serveStatic(res, filename, contentType) {
  const file = path.join(ROOT, filename);
  if (!fs.existsSync(file)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('未找到 ' + filename);
    return;
  }
  const stat = fs.statSync(file);
  // HTML 用 no-store：改完刷新立刻见效，不用手动硬刷。
  // 图片仍用 no-cache + Last-Modified，命中时走 304，避免大图重复下载。
  const isHtml = /text\/html/i.test(contentType);
  res.writeHead(200, {
    'Content-Type': contentType,
    'Content-Length': stat.size,
    'Cache-Control': isHtml ? 'no-store, must-revalidate' : 'no-cache',
    'Last-Modified': stat.mtime.toUTCString()
  });
  fs.createReadStream(file).pipe(res);
}

// ---------- 图片库读写 ----------
function ensureLib() {
  if (!fs.existsSync(LIB_DIR)) fs.mkdirSync(LIB_DIR, { recursive: true });
}

function loadLibMeta() {
  try {
    ensureLib();
    if (!fs.existsSync(LIB_META)) return { items: [] };
    const d = JSON.parse(fs.readFileSync(LIB_META, 'utf8'));
    return Array.isArray(d.items) ? d : { items: [] };
  } catch (e) {
    console.error('[library] 索引读取失败:', e.message);
    return { items: [] };
  }
}

function saveLibMeta(meta) {
  ensureLib();
  fs.writeFileSync(LIB_META, JSON.stringify(meta, null, 2), 'utf8');
}

// 列表：顺手剔除磁盘上已不存在的条目（用户在资源管理器里手动删了图）
function listLibrary() {
  const meta = loadLibMeta();
  const alive = meta.items.filter((it) => fs.existsSync(path.join(LIB_DIR, it.file)));
  if (alive.length !== meta.items.length) {
    meta.items = alive;
    saveLibMeta(meta);
  }
  return alive.sort((a, b) => b.ts - a.ts);
}

// 只认魔数，不认扩展名（防止把 exe/脚本改名成 .png 混进来）
function sniffImageExt(buf) {
  if (buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return '.png';
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return '.jpg';
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return '.webp';
  if (buf.length > 6 && buf.toString('ascii', 0, 3) === 'GIF') return '.gif';
  return null;
}

function readBodyRaw(req, limit = LIB_MAX) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(new Error(`图片超过 ${Math.round(limit / 1024 / 1024)}MB 上限`));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function handleLibUpload(req, res, url) {
  let buf;
  try {
    buf = await readBodyRaw(req);
  } catch (e) {
    return sendJSON(res, 413, { error: e.message });
  }
  if (!buf || !buf.length) return sendJSON(res, 400, { error: '图片内容为空' });

  const ext = sniffImageExt(buf);
  if (!ext) return sendJSON(res, 415, { error: '只支持 JPG / PNG / WebP / GIF 图片' });

  ensureLib();
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const file = id + ext;
  try {
    fs.writeFileSync(path.join(LIB_DIR, file), buf);
  } catch (e) {
    return sendJSON(res, 500, { error: '写入图片失败：' + e.message });
  }

  const item = {
    id,
    file,
    name: (url.searchParams.get('name') || '').slice(0, 160) || file,
    tag: (url.searchParams.get('tag') || '').slice(0, 80),
    note: (url.searchParams.get('note') || '').slice(0, 4000),
    size: buf.length,
    ts: Date.now(),
    w: Number(url.searchParams.get('w')) || 0,
    h: Number(url.searchParams.get('h')) || 0
  };
  const meta = loadLibMeta();
  meta.items.push(item);
  saveLibMeta(meta);
  return sendJSON(res, 200, { ok: true, item });
}

function handleLibDelete(req, res) {
  readBody(req).then((body) => {
    const meta = loadLibMeta();
    const idx = meta.items.findIndex((it) => it.id === body.id);
    if (idx === -1) return sendJSON(res, 404, { error: '图片不存在（可能已被手动删除）' });
    const it = meta.items[idx];
    try {
      const f = path.join(LIB_DIR, it.file);
      if (fs.existsSync(f)) fs.unlinkSync(f);
    } catch (e) {
      console.error('[library] 删除文件失败:', e.message);
    }
    meta.items.splice(idx, 1);
    saveLibMeta(meta);
    return sendJSON(res, 200, { ok: true });
  }).catch((e) => sendJSON(res, 400, { error: e.message }));
}

function handleLibUpdate(req, res) {
  readBody(req).then((body) => {
    const meta = loadLibMeta();
    const it = meta.items.find((x) => x.id === body.id);
    if (!it) return sendJSON(res, 404, { error: '图片不存在' });
    if (typeof body.tag === 'string') it.tag = body.tag.slice(0, 80);
    if (typeof body.note === 'string') it.note = body.note.slice(0, 4000);
    if (typeof body.name === 'string' && body.name.trim()) it.name = body.name.trim().slice(0, 160);
    saveLibMeta(meta);
    return sendJSON(res, 200, { ok: true, item: it });
  }).catch((e) => sendJSON(res, 400, { error: e.message }));
}

// ---------- 流式转发 DeepSeek ----------
async function handleGenerate(req, res) {
  let body;
  try {
    body = await readBody(req);
  } catch (e) {
    return sendJSON(res, 400, { error: e.message });
  }

  const cfg = loadConfig();
  const apiKey = (body.apiKey || cfg.apiKey || '').trim();
  if (!apiKey) {
    return sendJSON(res, 400, { error: '尚未填写 API Key。请在界面顶部填入并保存到本地。' });
  }
  if (!body.script || !body.script.trim()) {
    return sendJSON(res, 400, { error: '剧本内容为空。' });
  }

  let system;
  try {
    system = buildSystemPrompt().prompt;
  } catch (e) {
    return sendJSON(res, 500, { error: e.message });
  }

  const model = body.model || cfg.model || 'deepseek-v4-flash';
  const payload = {
    model,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: buildUserMessage(body) }
    ],
    stream: true,
    temperature: 0.8
  };

  let upstream;
  try {
    upstream = await fetch(UPSTREAM, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + apiKey
      },
      body: JSON.stringify(payload)
    });
  } catch (e) {
    return sendJSON(res, 502, { error: '无法连接上游 API：' + e.message });
  }

  if (!upstream.ok) {
    let detail = '';
    try {
      const err = await upstream.json();
      detail = err.error?.message || JSON.stringify(err);
    } catch (_) {
      detail = upstream.statusText;
    }
    console.error('[upstream] HTTP', upstream.status, detail);
    return sendJSON(res, upstream.status, { error: `API 返回 ${upstream.status}：${detail}` });
  }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no'
  });

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let idx;
      while ((idx = buffer.indexOf('\n\n')) !== -1) {
        const chunk = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);
        if (!chunk.trim()) continue;
        res.write(chunk + '\n\n');
      }
    }
    if (buffer.trim()) res.write(buffer + '\n\n');
  } catch (e) {
    console.error('[stream] 中断:', e.message);
    res.write(`data: ${JSON.stringify({ error: '流中断：' + e.message })}\n\n`);
  } finally {
    res.end();
  }
}

// ---------- 路由 ----------
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);

  if (req.method === 'GET' && url.pathname === '/') {
    return serveStatic(res, 'index.html', 'text/html; charset=utf-8');
  }
  if (req.method === 'GET' && url.pathname.startsWith('/assets/')) {
    // 只允许 assets 目录内的静态资源，防止路径穿越
    const rel = decodeURIComponent(url.pathname.replace(/^\/assets\//, ''));
    if (!rel || rel.includes('..') || rel.includes('\\') || rel.includes('/')) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('非法资源路径');
    }
    const ext = path.extname(rel).toLowerCase();
    const types = {
      '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
      '.webp': 'image/webp', '.svg': 'image/svg+xml', '.gif': 'image/gif'
    };
    if (!types[ext]) {
      res.writeHead(415, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('不支持的资源类型');
    }
    return serveStatic(res, path.join('assets', rel), types[ext]);
  }
  // 图片库文件：只允许 library 目录下的单层文件名 + 图片扩展名
  if (req.method === 'GET' && url.pathname.startsWith('/library/')) {
    const rel = decodeURIComponent(url.pathname.replace(/^\/library\//, ''));
    const ext = path.extname(rel).toLowerCase();
    if (!rel || rel.includes('..') || rel.includes('\\') || rel.includes('/') || !LIB_TYPES[ext]) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('非法资源路径');
    }
    return serveStatic(res, path.join('library', rel), LIB_TYPES[ext]);
  }
  if (req.method === 'GET' && url.pathname === '/api/library') {
    return sendJSON(res, 200, { ok: true, dir: LIB_DIR, items: listLibrary() });
  }
  if (req.method === 'POST' && url.pathname === '/api/library/upload') {
    return handleLibUpload(req, res, url);
  }
  if (req.method === 'POST' && url.pathname === '/api/library/delete') {
    return handleLibDelete(req, res);
  }
  if (req.method === 'POST' && url.pathname === '/api/library/meta') {
    return handleLibUpdate(req, res);
  }
  if (req.method === 'POST' && url.pathname === '/api/library/reveal') {
    try {
      ensureLib();
      const { exec } = require('child_process');
      exec(`explorer "${LIB_DIR}"`);
      return sendJSON(res, 200, { ok: true, dir: LIB_DIR });
    } catch (e) {
      return sendJSON(res, 500, { error: e.message });
    }
  }
  if (req.method === 'GET' && url.pathname === '/api/health') {
    try {
      const loaded = buildSystemPrompt();
      const cfg = loadConfig();
      return sendJSON(res, 200, {
        ok: true,
        skillVersion: loaded.version,
        hasKey: !!(cfg.apiKey || '').trim(),
        model: cfg.model || 'deepseek-v4-flash'
      });
    } catch (e) {
      return sendJSON(res, 500, { ok: false, error: e.message });
    }
  }
  if (req.method === 'GET' && url.pathname === '/api/config') {
    const cfg = loadConfig();
    return sendJSON(res, 200, {
      hasKey: !!(cfg.apiKey || '').trim(),
      model: cfg.model || 'deepseek-v4-flash'
    });
  }
  if (req.method === 'POST' && url.pathname === '/api/config') {
    let body;
    try {
      body = await readBody(req);
    } catch (e) {
      return sendJSON(res, 400, { error: e.message });
    }
    const cfg = loadConfig();
    if (typeof body.apiKey === 'string' && body.apiKey.trim()) cfg.apiKey = body.apiKey.trim();
    if (typeof body.clearKey === 'boolean' && body.clearKey) delete cfg.apiKey;
    if (body.model) cfg.model = body.model;
    saveConfig(cfg);
    return sendJSON(res, 200, {
      ok: true,
      hasKey: !!(cfg.apiKey || '').trim(),
      model: cfg.model
    });
  }
  if (req.method === 'POST' && url.pathname === '/api/generate') {
    return handleGenerate(req, res);
  }

  sendJSON(res, 404, { error: 'Not found' });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log('');
  console.log('  Cinematic Prompt Director - 本地代理已启动');
  console.log('  ────────────────────────────────────────────');
  console.log(`  打开浏览器访问：http://localhost:${PORT}`);
  console.log('  停止服务：按 Ctrl + C');
  console.log('');
  try {
    const loaded = buildSystemPrompt();
    console.log(`  已加载 skill 规则 v${loaded.version}`);
  } catch (e) {
    console.error('  警告：skill 规则加载失败 -', e.message);
  }
  const cfg = loadConfig();
  console.log(`  API Key：${cfg.apiKey ? '已配置' : '未配置（请在界面填入）'}`);
  console.log('');
});
