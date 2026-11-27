# 四类风格专属词汇库

组装提示词前，先按主文件的风格判定结果，读取对应分区。每个分区的"强制词"必须落入最终 Prompt，不可省略；"瑕疵词/反完美词"按主体实际择 2-4 个自然嵌入，不硬凑。

---

## 风格A：写实/真人影视（追求物理真实）

### 强制摄影参数（至少各取其一）
- **机身**：ARRI Alexa Mini LF、ARRI Alexa 65、RED V-RAPTOR、Sony VENICE 2、Canon C70、ALEXA Classic
- **焦段**：35mm（环境人像）、50mm（标准叙事）、85mm（特写/肖像，f/1.4 虚化）、135mm（压缩空间）、24mm（交代环境）
- **光圈**：f/1.4、f/2、f/2.8（浅景深）；f/8、f/11（全景深）
- **胶片/质感**：Kodak Portra 400、Kodak Vision3 250D、35mm film grain、halation（高光晕染）

### 强制光影（择一主光方案）
- **伦勃朗光**：Rembrandt lighting, triangular light patch on the cheek, deep shadow side
- **丁达尔光**：volumetric god rays, dust particles visible in the light beam, shafts through window blinds
- **实用光**：practical lighting, warm tungsten desk lamp, neon sign spill, single bare bulb
- **自然光**：overcast soft light, window light with falloff, golden hour side light

### 皮肤与材质瑕疵词（反塑料感，必加）
`visible skin pores, subtle blemishes, fine crow's feet, slight under-eye circles, uneven skin tone, natural skin texture, tiny scars, stray hairs, fabric weave visible, wrinkles in cloth, slight sweat sheen`

### 讲戏替代词（把情绪翻译成微动作）
- 伤心 → `brows drawn together, rims of eyes reddened, gaze unfocused, lower lip pressed`
- 愤怒 → `jaw clenched, nostrils flared, veins visible on the temple, fixed stare`
- 疲惫 → `shoulders slumped, eyelids heavy, rubs the back of the neck`

### 写实负面词（追加到负面提示词）
`plastic skin, waxy complexion, airbrushed, CGI, 3D render, doll-like face, cloned faces, over-smoothed, mannequin`

### 面孔锁定块（Ethnicity Lock，风格A 涉人物必加）

> 默认中国/东亚面孔，正面锁定为主、负面兜底；仅剧本明确指定异族时例外。只作用于首帧图，视频提示词不写面孔。

- **正面锁定词（写入主体描述）**：`East Asian facial features`, `Chinese person`, `Han Chinese`, `black hair, dark brown eyes`, `ancient Chinese man/woman`, `weathered East Asian face`
- **负面防西化词（追加到负面提示词）**：`western features, Caucasian, fair skin, high nose bridge`
- **例外**：剧本明确指定异族角色时（如 `Xiongnu warrior`, `Western merchant`）按剧本走，不加东亚锁定词。
- **群像**：面孔词随 LOCK 块逐字复制到每个分镜，避免整排西方面孔。

---

## 风格B：二次元/漫画/插画（追求画风流派与张力）

> 注意：本分区**放弃摄影机型号与光圈参数**，改用画风流派与绘法语言。

### 强制画风流派（择一，写明流派名）
- **吉卜力**：Studio Ghibli, Hayao Miyazaki style, hand-painted watercolor backgrounds, soft warm gouache sky
- **新海诚**：Makoto Shinkai style, hyper-detailed sky, lens flare, saturated twilight, tearful highlights
- **日式漫画**：Japanese manga, Naoki Urasawa / Kentaro Miura influence, high-contrast ink
- **欧美漫画**：Western comic book, Frank Miller / Moebius influence, bold black ink
- **国漫水墨**：Chinese guochao anime, ink-wash edges, rice-paper texture

### 强制线条与涂色
`bold outlines, varying line weight, cel shading, flat color blocks, hard cel shadows, selective ink line, limited palette, halftone dots, screen-tone texture`

### 强制夸张透视/张力
`dutch angle, dynamic pose, extreme foreshortening, low worm's-eye view, dramatic diagonal composition, motion lines, wind-swept hair, billowing fabric`

### 反完美词（避免"AI插画塑料感"）
`hand-drawn line wobble, imperfect line weight, paper grain visible, layered paint texture, slight color bleed, sketchy hatch marks, non-uniform fills`

### 漫画负面词
`3D render, CGI, plastic shading, airbrushed, photorealistic skin, symmetrical perfect face, generic anime eyes`

---

## 风格C：风景/宏大建筑（追求空间纵深与环境氛围）

> 本分区含**反完美法则**，瑕疵词 + 空气透视 + 去滤镜化为强制项。

### 强制广角与景深
`24mm wide-angle, 16mm ultra-wide, deep depth of field, hyperfocal focus, everything sharp from foreground to horizon, low camera position`

### 强制自然光影
`golden hour, volumetric fog, god rays through trees, overcast diffused light, blue hour, long shadows, mist rising off water`

### 强制现实瑕疵词（择 2-4 个自然嵌入）
`weathered textures, decaying leaves, moss on rocks, scattered dry twigs, cracked bark, wilted grass, chipped stone, rusted metal, peeling paint, uneven cobblestones, fallen branches, dust on ledges`

### 强制空气透视
`atmospheric perspective, distant mountains fading to grey, layered haze, mist softening the far background, depth haze`

### 强制去滤镜化
`unfiltered, slightly desaturated colors, natural color grading, no HDR, no vignette, muted earth tones, realistic sky gradient`

### 风景负面词
`overly saturated, HDR, painted sky, perfect symmetry, artificial lens flare, stock-wallpaper look, plastic foliage, overly clean`

---

## 风格D：静物/产品/特写（追求极致材质与布光）

### 强制棚拍布光
`studio lighting, large softbox, octabox key light, rim light, negative fill, black flag, gradient backdrop, single hard light with sharp shadow, bounce card fill`

### 强制极致材质词
`water droplets, condensation beads, subsurface scattering, caustics, macro detail, crisp reflections, brushed metal, frosted glass, fabric weave, fine dust motes, oil sheen, micro-scratches`

### 强制焦段
`100mm macro lens, f/2.8, focus stacking, shallow depth of field with one point of sharp focus`

### 反完美词
`imperfect surface, tiny fingerprints, slight dust, natural asymmetry, minor imperfections in the material, soft edge falloff`

### 静物负面词
`CGI, 3D render, plastic material, flat lighting, artificial saturation, over-smoothed, cloned reflections, unrealistic highlights`

---

## 群像场景通用负面词（Crowd Control 追加）

`cloned faces, identical people, same face repeated, uniform appearance, extra limbs, mutated hands, fused bodies`

## 视频动态提示词通用结构（核心动词前置）

运镜核心动词库（选一前置）：`Push in slowly`、`Pull back`、`Pan left/right`、`Tilt down`、`Dolly forward`、`Orbit around`、`Crane up slightly`、`Handheld drift`、`Static with subtle breathing`

物理环境微动库（择 1-2 个）：`dust motes drifting through the light`、`fabric gently rustling`、`hair moving in the breeze`、`leaves trembling`、`water rippling`、`smoke curling upward`、`film grain flicker`、`light shifting as clouds pass`

> 视频提示词铁律：动作幅度克制，只写微动作 + 环境微动，不写大范围位移，避免画面崩坏；不带入任何生图参数（机身/焦段/画质后缀）。

### 时长与动作密度（Duration，主文件 Workflow 4.5 配套）

| 时长 | 微动作 | 环境微动 | 运镜 |
|------|--------|----------|------|
| 4s / 5s（短档；Runway 4s 同此档） | 1–2 个 | 1 个 | 几乎不动，推镜幅度压到最小 |
| 8s / 10s（中档；Runway 8s 同此档） | 一个短动作链（起→承→转） | 2–3 个 | 允许一次慢推或轻升 |
| 15s（长档；Seedance 2.0 上限） | 两段式（起→承，停顿，转→合） | 3–4 个 | 一次慢推 + 一次轻摇/轻升，中间可停顿 |
| 20s / 30s（超长档；Seedance 2.5 上限） | 多段动作链 + 情绪节拍推进 | 4–6 个 | 两次运镜转换；30s 可有一次景别切换节点，禁大范围位移 |

- **短镜忌堆动作**：5s 里塞三个动作 = 崩坏配方，宁可少写。
- **长镜忌堆动作**：20/30s 靠情绪节拍 + 环境微动填充，不是把人物动作堆满；超长按 Beat 拆段时每段内部按 8–10s 档控制。
- **平台档位（以工具实际选项为准）**：可灵 / 即梦 5s/10s；Seedance 2.0 5s/10s/15s；Seedance 2.5 5s/10s/15s/20s/30s；Runway 4s/8s；自定义 1–60s 按最接近档位处理，超 30s 建议分镜。
- **输出**：每组视频末尾附「建议生成参数：平台（含版本）+**该镜时长**+画幅比例（默认 16:9）」。多镜时每镜写自己的时长，不得全片一个数字。

#### 分镜时长分配参考（主文件 Workflow 4.5.1 配套）

**按内容类型给基准秒数（分配起点，再按情绪权重调整）**：

| 镜头内容类型 | 建议基准 | 说明 |
|---|---|---|
| 环境交代 / 空镜 / 定场 | 4–6s | 观众读环境信息需要时间，但不宜拖沓 |
| 人物中景对峙 / 对话 | 5–8s | 台词按 4–5 字/秒 + 1s 反应 |
| 微动作特写（手、眼、器物） | 3–5s | 信息单一，短即有力 |
| 情绪转折 / 爆发点 | 8–15s | 全场最长，留给停顿与表情变化 |
| 群像全景 / 大殿调度 | 6–10s | 人数多、层级复杂，需时间铺陈 |
| 快速剪辑段落中的单镜 | 3–4s | 整段节奏压短时，单镜同步收 |

**吸附示例（可灵 5/10s 档）**：
- 建议 3s → 采用 5s（画面装得下，稍拖可接受）
- 建议 7s → 采用 10s（若动作链为两段式，5s 会挤爆，向上取）
- 建议 13s → 采用 10s 或改用 Seedance 2.0 的 15s 档（跨平台时优先换档而非压缩动作）

**总时长校验**：分镜时长合计若明显超出用户预期或平台单场承载，先说明再给「拆镜」建议，不擅自压缩单镜动作。

---

## 资产参考图词库（Asset Library，主文件 Workflow 1.7 配套）

> 资产卡 ≠ 剧照。目的是生成可复用的参考图供后续垫图，所以**必须中性布光 + 纯色背景**，禁止任何戏剧性光位，否则垫图时会污染后续镜头的光。

### 通用中性布光与背景（资产卡强制项）
`character reference sheet, neutral even lighting, flat softbox illumination, plain light-grey seamless backdrop, no dramatic shadows, no colored rim light, no environmental context, full sharp focus`

### 人物卡（套用默认面孔锁定）
- **结构词**：`character reference sheet, front-facing, neutral expression, head-and-shoulders plus full body view, consistent identity across views`
- **东亚面孔锁定**（除非剧本指定异族）：`East Asian facial features, Han Chinese, black hair, dark brown eyes`
- **辨识锚点**：年龄、发髻/发型、标志伤痕、服装材质与磨损、随身物件——从剧本提取，写具体不用空词。
- **禁止**：`Rembrandt lighting, golden hour side light, volumetric god rays, moody backlight`（资产卡不带戏）。

### 道具卡
- **结构词**：`prop reference sheet, multiple angles, front view and side view, isolated object, neutral grey background`
- **材质与岁月词**：`visible wood grain, chipped edges, rusted metal, frayed fabric, water stains, scratches, worn patina`（按道具实际择取）
- **尺度**：需要时写 `shown next to a human hand for scale`。
- **禁止**：同角色卡，不带戏、不带环境。

### 场景卡
直接用 Workflow 1.5 的 LOCK 块原文 + `empty establishing shot, no people, no characters`，不另造描述。

### 阶段一输出模板（`assetStage=assets`）

只出这一块，写完即停，不接分镜：

```
## 🧩 资产库 Asset Library（阶段一 · 待出图）

| 编号 | 名称 | 类型 | 出现镜头 |
|------|------|------|----------|
| 场景-01 | 大殿 | 场景 | 镜1,2 |
| 人物-01 | 黄光 | 人物 | 镜1,2,3 |
| 道具-01 | 坦克帽 | 道具 | 镜2 |

### 场景-01 大殿
**EN**: <LOCK 块原文 + empty establishing shot, no people, no characters>
**中**: <逐句对照>
**出图建议**: 16:9 · 1024×576 · 不带人物

### 人物-01 黄光
**EN**: character reference sheet, front-facing, neutral expression, ... 
**中**: <逐句对照>
**出图建议**: 3:4 · 1024×1365 · 正面半身（做垫图时按镜别裁）

> 下一步：先把以上资产卡逐条出图（正面半身 / 多角度 + 纯色背景），确认形象后，再回来进入阶段二生成分镜。
```

### 外部资产清单的接法（`assetStage=full` + 用户提供清单）

用户清单常见形态（导演台「角色列表」、手写设定表）：编号 + 姓名 + 人物描述 + 参考图说明。接的时候：

- **原文照搬**：`30岁，坦克车长，宽脸阔额，眼神锐利，嘴角紧绷，身着苏式坦克兵皮夹克，胸前挂望远镜，脸上有尘土与汗渍` 这类描述整段搬进首帧正文的英文翻译里，不许压成 `a tank commander in his 30s`。
- **编号不改**：用户写 `人物-01 黄光`，就继续用 `人物-01`，不要重新编号。用户若还在用旧英文编号（`CHAR-01` / `PROP-01` / `ENV-01`），**原样保留英文**，不要翻译——改编号等于换人，之前的垫图全废。
- **补锚点要标记**：用户没写发型/身高/手部特征而生成需要时，补上并标 `[补充]`。
- **冲突服从用户**：用户写"皮夹克"，你别改成"棉服"。



---

## 群像三锁词库（Wardrobe / Presence / Facing，主文件 Workflow 1.8 配套）

> 三锁解决"环境锁了、单人资产锁了，但群像衣服换色 / 御座空着 / 朝拜方向反了"的漂移。以文字逐字复制为主，垫图为辅。

### 锁 A：Wardrobe 制服基准（群像逐镜逐字复制）
- **结构句式**：`all officials in identical [color] round-collar robes, [headwear], [belt/accessories], uniform attire across the entire court`
- **颜色按用户方案择一（默认统一色，禁止跨镜换色）**：
  - 统一绯红（默认推荐）：`deep crimson robes`
  - 统一黑青：`dark charcoal-black robes, muted indigo accents`
  - 按品级分色（仅用户指定考据时）：`rank-based robes — purple for highest rank, crimson for fourth-fifth rank, green for sixth-seventh, blue-black for eighth-ninth, strictly corresponding to rank, no mixing`
- **形制/头部/配件（唐宋朝堂常用，按剧本朝代调整）**：`round-collar cross-panel robes, black futou headwear with side flaps, leather belts with carved jade plaques, layered collar undergarments`
- **群像防翻车追加**：`diverse faces, varied ages, no cloned faces`（与 Workflow 3 群像策略叠加）
- **负面词**：`mixed costume colors, inconsistent uniforms, modern clothing, western suit lapels, fantasy armor`

### 锁 B：Presence 在场表（权力中心必须写死）
- **权力中心有人**：`an emperor seated upright on the ornate dragon throne, clearly visible, imperial yellow dragon robe` / 中文：皇帝端坐御座、清晰可见
- **权力中心无人**：`empty throne, no figure seated, vacant imperial seat` / 中文：御座空置、无人落座
- **主角在场**：`[角色名] kneeling in the center aisle, clearly visible`
- **群像规模**：`rows of dozens of officials standing in formation on both sides, symmetrical ranks`
- **禁止留白**：不写 `throne` 就跑，必须跟 `occupied by ...` 或 `empty, no figure`，否则模型自由决定 → 皇位空着。

### 锁 C：Facing 朝向锚点（朝拜场景铁律）
- **标准朝拜（御座入画）**：`officials facing the throne, backs to camera, prostrating toward the emperor` / 中文：臣子面朝御座、背对镜头、向皇帝叩拜
- **皇帝主观镜头（御座不入画）**：`seen from the emperor's POV, officials facing camera as they kneel, no throne in frame` / 中文：皇帝视角、百官面朝镜头跪拜、画面无御座
- **侧面 45°（兼顾表情与御座）**：`three-quarter side view, officials kneeling turned toward the throne at depth, profile visible, throne visible in background`
- **互斥铁律（写进提示词自检）**：`throne visible in frame` 与 `officials facing camera` 不得同时出现——出现即为朝向错误。
- **机位一致性**：本场机位一旦选定，除 FLOW 标注的切换外不得擅改；换机位同步改朝向句。
