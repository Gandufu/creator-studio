window.CS = window.CS || {};

(function initData() {
  const facetPools = {
    人像: ['hair-length:长发', 'hair-length:短发', 'lighting:逆光轮廓', 'angle:侧颜'],
    白模姿态: ['action:T-Pose标准', 'action:低角度跨步', 'action:奔跑', 'action:攻击收招'],
    服装: ['style:赛博机甲', 'style:机能硬壳', 'style:街头', 'style:杂志棚拍'],
    图像: ['scene:雨夜霓虹', 'scene:山脊晨雾', 'scene:棚拍光影'],
  };

  const projects = [
    {
      id: 'valkyrie',
      name: '赛博女武神新游宣发',
      slug: '赛博女武神新游宣发',
      sceneType: '游戏宣发全案',
      desc: '角色定妆换装 + 3D 三视图 → 30s 实机 PV 剪辑 → 公众号/小红书/PPT 宣发包 → 游戏 3D 绑骨模型与刀光 VFX',
      updated: '4 分钟前',
      cover: 'assets/rain.png',
      brandColors: ['#0f1218', '#6d94ff', '#22d3ee', '#f43f5e'],
      brandFont: 'Inter + 思源黑体',
      polyBudget: '18,000 Quads · 4K PBR · Unity Humanoid',
      lockedRefs: { portrait: 'sp_global_p1', mannequin: 'sp_global_m1', costume: 'sp_valk_c1' },
      driveRoot: '/CreatorStudio_Workspace/Projects/赛博女武神新游宣发',
      channels: [
        { id: 'ch1', title: '女武神定妆主视觉 · 小红书 3:4 套图', platform: '小红书', status: '已就绪 (5 张)', metrics: '阅读 24.8k · 收藏率 8.4%', note: '3:4 黄金留白卡片已自动切片，评论高频追问 3D 实机模型' },
        { id: 'ch2', title: '新游世界观与核心玩法 · 公众号推文', platform: '微信公众号', status: '待人工粘贴发布', metrics: '内联 CSS 校验通过', note: '已生成微信白名单内联富文本，一键复制直贴' },
        { id: 'ch3', title: '女武神 30s 实机宣发 PV', platform: '抖音 / B 站', status: '剪辑中（待延展第 3 镜）', metrics: '9:16 竖屏 · 含 Whisper 字幕', note: '第 3 镜待补全，禁止提前误标发布完成' },
      ],
    },
    {
      id: 'rain',
      name: '雨夜霓虹短片',
      slug: '雨夜霓虹短片',
      sceneType: '自媒体短片',
      desc: '35mm 冷青逆光角色定妆 → 多渠道改版 → Descript 文本剪辑与 9:16 短片 → 复盘回流下期',
      updated: '22 分钟前',
      cover: 'assets/fabric.png',
      brandColors: ['#111827', '#2857eb', '#38bdf8', '#f59e0b'],
      brandFont: 'Inter + 苹方',
      polyBudget: '3D 白模预演 (35mm Pitch -8°)',
      lockedRefs: { portrait: 'sp_global_p2', mannequin: 'sp_global_m2', costume: 'sp_rain_c1' },
      driveRoot: '/CreatorStudio_Workspace/Projects/雨夜霓虹短片',
      channels: [
        { id: 'ch4', title: '雨夜机能风定妆 · 小红书封面 v1', platform: '小红书', status: '已发布 · 不可变定稿', metrics: '阅读 18.4k · 收藏 1,420 (7.7%)', note: '评论区追问防水面料压胶微距，已回流第二期任务' },
        { id: 'ch5', title: 'X 平台 16:9 光学拆解对比卡', platform: 'X / Twitter', status: '已备稿', metrics: '16:9 · 2560×1440', note: '独立派生版本，不改动小红书定稿' },
      ],
    },
    {
      id: 'ridge',
      name: '山脊户外画册',
      slug: '山脊户外画册',
      sceneType: '品牌办公交付',
      desc: '青松晨雾情绪板 → 提案母稿 → 一份 AST 同步产出 Word / 可编辑 PPTX / 预算公式 Excel / 响应式网页',
      updated: '2 小时前',
      cover: 'assets/ridge.png',
      brandColors: ['#faf8f3', '#14532d', '#3f6212', '#d97706'],
      brandFont: 'Noto Serif SC + Inter',
      polyBudget: '无 3D 模型需求',
      lockedRefs: { portrait: 'sp_global_p1', mannequin: 'sp_global_m1', costume: 'sp_rain_c1' },
      driveRoot: '/CreatorStudio_Workspace/Projects/山脊户外画册',
      channels: [
        { id: 'ch6', title: 'Q4 品牌年度画册提案 · PPTX + Word', platform: '客户交付包', status: '已交付云盘', metrics: '5 页可编辑 PPTX · 12 页 Word', note: '客户反馈暖纸深松色板极佳' },
      ],
    },
  ];

  const tasks = [
    { id: 't1', projId: 'valkyrie', title: '女武神主视觉定妆换装 + T-Pose 三视图', stage: 'image', priority: 'urgent', studio: 'image', ver: 'v3', review: 'approved', notes: '脸部 FaceID 与胸甲纹路锁定通过', img: 'assets/rain.png', assetId: 'sp_valk_img1' },
    { id: 't2', projId: 'rain', title: '防水硬壳袖口微距局部重绘 (保留蒙版)', stage: 'image', priority: 'high', studio: 'image', ver: 'v2', review: 'in_review', notes: '水珠高光待拉高 10%', img: 'assets/fabric.png', assetId: 'sp_rain_img1' },
    { id: 't3', projId: 'valkyrie', title: '女武神首尾帧生视频 + 第 3 镜延展卡点', stage: 'video', priority: 'urgent', studio: 'video', ver: 'v2', review: 'in_review', notes: 'Frame 00:11:12 需卡在鼓点第 4 拍', img: 'assets/dawn.png', assetId: 'sp_valk_vid1' },
    { id: 't4', projId: 'rain', title: '30s 街拍口播 Descript 去气口 + 抖音字幕', stage: 'video', priority: 'normal', studio: 'video', ver: 'v1', review: 'changes_requested', notes: '已清除 2.4s 气口，待补第 3 镜实拍', img: 'assets/light.png', assetId: 'sp_rain_vid1' },
    { id: 't5', projId: 'valkyrie', title: '新游上线宣发总案（Word/PPT/Excel/公众号/小红书 6 端）', stage: 'doc', priority: 'high', studio: 'doc', ver: 'v4', review: 'in_review', notes: '公众号内联样式与小红书 5 图切片已校验', img: 'assets/board.png', assetId: 'sp_valk_doc1' },
    { id: 't6', projId: 'ridge', title: '山脊户外 Q4 预算表 (.xlsx) 与品牌演示 (.pptx)', stage: 'doc', priority: 'normal', studio: 'doc', ver: 'v2', review: 'approved', notes: 'SUM/毛利率公式动态验算通过', img: 'assets/ridge.png', assetId: 'sp_ridge_doc1' },
    { id: 't7', projId: 'valkyrie', title: '赛博女武神 18k 四边面重拓扑 + Humanoid 绑骨', stage: 'game3d', priority: 'urgent', studio: 'game3d', ver: 'v3', review: 'in_review', notes: '肩部权重已优化，可直接导出 Unity FBX+PBR', img: 'assets/pose.png', assetId: 'sp_valk_3d1' },
    { id: 't8', projId: 'valkyrie', title: '青蓝脉冲斩击 4×4 Alpha 透明 VFX 序列帧', stage: 'game3d', priority: 'high', studio: 'game3d', ver: 'v2', review: 'approved', notes: 'Premultiplied Alpha 无黑边，附 URP HLSL', img: 'assets/mark.png', assetId: 'sp_valk_vfx1' },
    { id: 't9', projId: 'valkyrie', title: '首批宣发主视觉与 3D 资产归档 Google Drive', stage: 'done', priority: 'normal', studio: 'space', ver: 'v3', review: 'approved', notes: 'SHA-256 全部一致，已写入 .project_manifest.json', img: 'assets/rain.png', assetId: 'sp_valk_img1' },
    { id: 't10', projId: 'ridge', title: '青松晨雾画册主封面定稿交付', stage: 'done', priority: 'low', studio: 'image', ver: 'v1', review: 'approved', notes: '不可变定稿，已云端备份', img: 'assets/ridge.png', assetId: 'sp_ridge_img1' },
  ];

  // Unified 4-Modality Vertical Library Taxonomy & Multi-Group Facet Dictionaries (scales to 500+ tags cleanly in left tree)
  const verticalTaxonomy = {
    image: {
      icon: '🖼️',
      label: '图像库',
      studioRoute: 'studio-image',
      studioLabel: '去图像合成',
      dockSlots: [
        { key: 'base', label: '主图' },
        { key: 'portrait', label: '颜值' },
        { key: 'costume', label: '服装' },
        { key: 'mannequin', label: '姿势' },
      ],
      libs: [
        {
          key: 'all', label: '全部图像',
          facetGroups: [
            { key: 'theme', label: '高频主题', items: ['中国历代·唐', '赛博机甲', '机能硬壳', '雨夜霓虹', '山脊晨雾', '逆光轮廓', 'T-Pose标准', '写实'] },
          ],
        },
        {
          key: 'portrait', label: '颜值 / 人像',
          facetGroups: [
            { key: 'type', label: '人像类型', items: ['正脸参考', '造型氛围', '逆光轮廓'] },
            { key: 'hair_len', label: '发长', items: ['短发', '中发', '中长发', '长发'] },
            { key: 'hairstyle', label: '细分发型 (10)', items: ['层次波波头', '狼尾头', '韩式轻羽剪', '空气刘海', '一刀切直发', '螺旋卷烫', '法式手刷染', '蝴蝶剪', '挽耳短发', '自然微卷'] },
          ],
        },
        {
          key: 'costume', label: '服装 / 风格',
          facetGroups: [
            { key: 'style', label: '画风', items: ['写实', '二次元'] },
            { key: 'category', label: '朝代与主题 (12)', items: ['中国历代', '赛博机甲', '机能硬壳', '通勤职场', '洛丽塔', '和服', '奇幻', '礼服派对', '校园制服', '运动户外', '偶像舞台', '居家睡衣'] },
            { key: 'garment', label: '朝代与单品细节 (12)', items: ['中国历代·唐', '汉', '魏晋', '宋', '明', '清', '民国', '婚服', '织金刺绣', '防风硬壳', '百褶裙', '皮质夹克'] },
            { key: 'color', label: '色系', items: ['炭黑', '绯红', '鎏金', '象牙白', '藏青', '松绿'] },
          ],
        },
        {
          key: 'pose', label: '姿势 / 白模',
          facetGroups: [
            { key: 'body', label: '取景', items: ['全身标准', '上半身单人', '双人互动'] },
            { key: 'action', label: '动作 (8)', items: ['T-Pose标准', '低角度跨步', '站姿', '坐姿', '蹲姿', '跪立', '侧坐', '后仰'] },
            { key: 'channel', label: '可用通道', items: ['参考图', '素体白模', '深度通道'] },
          ],
        },
        {
          key: 'scene', label: '场景 / 光影',
          facetGroups: [
            { key: 'env', label: '环境', items: ['雨夜霓虹', '山脊晨雾', '棚拍暖光', '古风建筑', '科幻室内'] },
            { key: 'lens', label: '景别与光位', items: ['35mm 宽银幕', '135mm 长焦', '逆光轮廓', '柔和漫射'] },
          ],
        },
      ],
    },
    video: {
      icon: '🎬',
      label: '视频库',
      studioRoute: 'studio-video',
      studioLabel: '去视频生成/NLE',
      dockSlots: [
        { key: 'firstFrame', label: '首帧' },
        { key: 'lastFrame', label: '尾帧' },
        { key: 'camera', label: '运镜参考' },
        { key: 'bgm', label: 'BGM' },
      ],
      libs: [
        {
          key: 'all', label: '全部视频',
          facetGroups: [
            { key: 'cam', label: '运镜与格式', items: ['缓慢推镜', '低机位跟拍', '360°环绕', '手持电影感', '9:16 · 30s', '16:9', '原生音频', '120 BPM'] },
          ],
        },
        {
          key: 'camera_motion', label: '运镜参考',
          facetGroups: [
            { key: 'move', label: '运镜类型', items: ['缓慢推镜', '低机位跟拍', '360°环绕', '拉远定场', '手持电影感', '固定微动'] },
            { key: 'ratio', label: '画幅', items: ['16:9', '9:16', '1:1'] },
          ],
        },
        {
          key: 'shot_clip', label: '分镜片段',
          facetGroups: [
            { key: 'shot', label: '镜别与时长', items: ['9:16 · 30s', '9:16 · 27.6s', '雨夜定场', '微距转场', '原生音频'] },
          ],
        },
        {
          key: 'bgm_sfx', label: 'BGM / 音效',
          facetGroups: [
            { key: 'audio', label: '节奏与风格', items: ['120 BPM', '赛博电子', '国风弦乐', '雨夜环境音'] },
          ],
        },
        {
          key: 'subtitle_style', label: '字幕 / 花字',
          facetGroups: [
            { key: 'sub', label: '预设样式', items: ['抖音爆款', '电影白字', '极简底框'] },
          ],
        },
      ],
    },
    doc: {
      icon: '📑',
      label: '文档母版库',
      studioRoute: 'studio-doc',
      studioLabel: '去文档与排版',
      dockSlots: [
        { key: 'master', label: '母版皮肤' },
        { key: 'cover', label: '嵌图' },
        { key: 'table', label: '公式表' },
      ],
      libs: [
        {
          key: 'all', label: '全部文档',
          facetGroups: [
            { key: 'doc_scene', label: '场景与格式', items: ['发布会', '小红书 3:4', '公众号内联', '预算公式', '专业深蓝', '暖纸深松'] },
          ],
        },
        {
          key: 'ppt_master', label: 'PPT 母版',
          facetGroups: [
            { key: 'scene', label: '业务场景', items: ['发布会', '项目复盘', '商业 BP', '季度汇报'] },
            { key: 'theme', label: '品牌皮肤', items: ['专业深蓝', '极简纯白', '暖纸深松', '赛博暗金'] },
          ],
        },
        {
          key: 'xhs_skin', label: '小红书皮肤',
          facetGroups: [
            { key: 'xhs', label: '卡片风格', items: ['小红书 3:4', '暗黑科技', '极简留白', '杂志封面'] },
          ],
        },
        {
          key: 'wechat_block', label: '公众号组件',
          facetGroups: [
            { key: 'wc', label: '组件类型', items: ['公众号内联', '标题栏', 'KPI 指标卡', '对比卡片'] },
          ],
        },
        {
          key: 'excel_model', label: 'Excel 公式模型',
          facetGroups: [
            { key: 'xl', label: '模型类型', items: ['预算公式', '投放 ROI', '排期甘特'] },
          ],
        },
      ],
    },
    game3d: {
      icon: '🧊',
      label: '游戏 3D / VFX',
      studioRoute: 'studio-game3d',
      studioLabel: '去游戏 3D/VFX',
      dockSlots: [
        { key: 'ref', label: '三视图' },
        { key: 'mesh', label: '模型/材质' },
        { key: 'vfx', label: 'VFX 叠加' },
      ],
      libs: [
        {
          key: 'all', label: '全部游戏资产',
          facetGroups: [
            { key: 'game_spec', label: '核心规格', items: ['Unity Humanoid', 'UE5 Mannequin', '18k Quads', '4K PBR', '4×4 Alpha', '64px · 8向'] },
          ],
        },
        {
          key: 'mesh_character', label: '角色 / 道具模型',
          facetGroups: [
            { key: 'rig', label: '骨骼标准', items: ['Unity Humanoid', 'UE5 Mannequin', 'Godot Humanoid'] },
            { key: 'poly', label: '四边面预算', items: ['5k–10k', '18k Quads', '30k–50k'] },
          ],
        },
        {
          key: 'pbr_material', label: 'PBR 材质球',
          facetGroups: [
            { key: 'pbr', label: '材质与精度', items: ['4K PBR', '2K PBR', '金属压胶', '织物刺绣'] },
          ],
        },
        {
          key: 'vfx_fx', label: 'VFX 特效 / Shader',
          facetGroups: [
            { key: 'vfx', label: '序列帧与引擎', items: ['4×4 Alpha', '8×8 Alpha', 'URP HLSL', 'UE5 Material', '刀光斩击'] },
          ],
        },
        {
          key: 'pixel_tileset', label: '2D 像素 / 瓦片',
          facetGroups: [
            { key: 'px', label: '规格', items: ['32px · 4向', '64px · 8向', 'Wang Tileset'] },
          ],
        },
      ],
    },
  };

  // Universal Cross-Modal Theme Collections / Style & Character Packs (asset_collections)
  const assetCollections = [
    {
      id: 'col_tang_costume', title: '盛唐齐胸襦裙穿搭套图（12 张）', spaceId: 'global', spaceName: '00_Global_Assets',
      modalityGroup: 'image', verticalLibrary: 'costume', kindLabel: '风格套图包', itemCount: 12,
      coverImg: 'assets/dawn.png', rights: '开源参考', facet: '中国历代·唐', updated: '今天 10:15',
      sharedPrompt: '盛唐齐胸襦裙、织金团花大袖衫与披帛质感，暖金侧逆光写实人像穿搭参考，保持发髻与配饰形制准确。',
      traits: ['中国历代', '唐装', '织金刺绣', '写实人像', '12 视角穿搭'],
      items: [
        { id: 'sp_global_tang1', role: '盛唐红金主套', img: 'assets/dawn.png', note: '正身全套齐胸襦裙' },
        { id: 'sp_valk_c1', role: '刺绣袖口细节', img: 'assets/fabric.png', note: '平铺织金纹理与纹样' },
        { id: 'sp_global_p2', role: '侧逆光造型氛围', img: 'assets/light.png', note: '披帛动态与头饰参考' },
        { id: 'sp_global_m1', role: '对应执扇站姿白模', img: 'assets/pose.png', note: '斜侧面白模姿态' },
      ],
    },
    {
      id: 'col_valk_char', title: '赛博女武神完整角色档案（立绘 + 三视图 + 壁纸）', spaceId: 'valkyrie', spaceName: '赛博女武神新游宣发',
      modalityGroup: 'image', verticalLibrary: 'portrait', kindLabel: '角色档案包', itemCount: 6,
      coverImg: 'assets/rain.png', rights: '自有', facet: '逆光轮廓', updated: '12 分钟前',
      sharedPrompt: '统一角色面部身份锁（FaceID 0.85）+ 碳纤维机能战甲 + 正交 T-Pose 三视图，可直接跨场景复用至视频与 3D 建模。',
      traits: ['角色锁定', '立绘', 'T-Pose 三视图', '4K 壁纸', '跨模态通用'],
      items: [
        { id: 'sp_valk_img1', role: '主视觉立绘', img: 'assets/rain.png', note: '雨夜宽银幕定妆照' },
        { id: 'sp_global_p1', role: '正脸 FaceID 锁', img: 'assets/dawn.png', note: '中性棚拍人像锁' },
        { id: 'sp_global_m1', role: 'T-Pose 三视图', img: 'assets/pose.png', note: '无光影正交视图' },
        { id: 'sp_valk_c1', role: '战甲平铺设定', img: 'assets/fabric.png', note: '压胶领口细节' },
      ],
    },
    {
      id: 'col_vid_rain_shots', title: '35mm 赛博雨夜推镜分镜套组（6 镜 + 卡点 BGM）', spaceId: 'valkyrie', spaceName: '赛博女武神新游宣发',
      modalityGroup: 'video', verticalLibrary: 'camera_motion', kindLabel: '分镜套组', itemCount: 6,
      coverImg: 'assets/light.png', rights: '自有', facet: '缓慢推镜', updated: '20 分钟前',
      sharedPrompt: '35mm 低机位 Dolly In 缓慢推镜接微距环绕与 120 BPM 电子脉冲鼓点，适合 15–30s 新游宣发 PV。',
      traits: ['缓慢推镜', '16:9 / 9:16', '120 BPM', '原生雨夜音'],
      items: [
        { id: 'sp_valk_vid1', role: 'Shot 01 定场推镜', img: 'assets/rain.png', note: '8s · Veo 3.1 原生音' },
        { id: 'sp_rain_vid1', role: 'Shot 02 街拍初剪', img: 'assets/light.png', note: 'Descript 删气口版' },
        { id: 'sp_global_cam1', role: '运镜节奏参考', img: 'assets/dawn.png', note: '35mm Dolly In 样片' },
      ],
    },
    {
      id: 'col_doc_launch_kit', title: '科技发布会 6 端全套发行母版（Brand Kit）', spaceId: 'global', spaceName: '00_Global_Assets',
      modalityGroup: 'doc', verticalLibrary: 'ppt_master', kindLabel: '品牌母版包', itemCount: 6,
      coverImg: 'assets/board.png', rights: '自有', facet: '发布会', updated: '昨天',
      sharedPrompt: '专业深蓝 + 钴蓝高对比色板，同一份 DocAST 直出 Word / PPT / Excel ROI 表 / 公众号内联 / 小红书 3:4 封面。',
      traits: ['PPT 16:9', '小红书 3:4', '公众号白名单', '动态公式表'],
      items: [
        { id: 'sp_valk_doc1', role: '6 端编译总案', img: 'assets/board.png', note: '完整宣发示例包' },
        { id: 'sp_global_ppt1', role: '发布会 PPT 母版', img: 'assets/ridge.png', note: '12 页版式母版' },
        { id: 'sp_draft_2', role: '小红书 3:4 皮肤', img: 'assets/dawn.png', note: '黄金字号卡片模板' },
      ],
    },
    {
      id: 'col_game_valk_unit', title: '女武神 Unity / UE5 入引擎完整包（模型 + PBR + VFX）', spaceId: 'valkyrie', spaceName: '赛博女武神新游宣发',
      modalityGroup: 'game3d', verticalLibrary: 'mesh_character', kindLabel: '入引擎整包', itemCount: 4,
      coverImg: 'assets/pose.png', rights: '自有', facet: 'Unity Humanoid', updated: '14 分钟前',
      sharedPrompt: '18k 四边面重拓扑 + Unity Humanoid 65 根骨骼 + 4K PBR 贴图 + 4×4 透明刀光 VFX 与 URP HLSL Shader。',
      traits: ['18k Quads', '4K PBR', 'Unity Humanoid', '4×4 Alpha VFX'],
      items: [
        { id: 'sp_valk_3d1', role: '18k 绑骨角色模型', img: 'assets/pose.png', note: '.glb / Unity FBX' },
        { id: 'sp_valk_vfx1', role: '青蓝斩击 VFX', img: 'assets/mark.png', note: '4×4 透明序列帧' },
        { id: 'sp_valk_img1', role: '上游 T-Pose 三视图', img: 'assets/rain.png', note: '建模基准图' },
      ],
    },
  ];

  // Unified Multimodal Asset Space Items (Global + Quick_Drafts + Projects)
  const spaceItems = [
    // --- 00_Global_Assets (全局公共复用库) ---
    {
      id: 'sp_global_p1', title: '御用女模肖像 · 冷调高辨识度 FaceID', spaceId: 'global', spaceName: '00_Global_Assets',
      category: 'portrait', catLabel: '颜值/人像', modality: 'image', modalityGroup: 'image', verticalLibrary: 'portrait', facet: '逆光轮廓',
      rights: '自有', size: '2048 × 2560', fileSize: '4.8 MB', ver: 'v2', versionCount: 2,
      driveSynced: true, driveSubfolder: '00_Global_Assets', img: 'assets/dawn.png',
      sha: '8f3c91a2e4b07d651c209f88e1d4a7c3a109f4c2', updated: '今天 09:20',
      formats: [{ key: 'png', label: '无损原图 (.png)', ext: 'png' }, { key: 'webp', label: '轻量化 (.webp)', ext: 'webp' }],
      lineage: { studio: '本机导入 · 御用人物库', model: 'Studio Portrait Lock', prompt: '真实皮肤纹理与自然发丝，中性棚拍漫射光，专为 FaceID 身份锁定准备。', inputs: [] },
      usages: ['赛博女武神新游宣发 · 主视觉定妆 v3', '山脊户外画册 · 封面参考'],
    },
    {
      id: 'sp_global_tang1', title: '盛唐织金齐胸襦裙 · 汉服穿搭参考', spaceId: 'global', spaceName: '00_Global_Assets',
      category: 'costume', catLabel: '服装/风格', modality: 'image', modalityGroup: 'image', verticalLibrary: 'costume', facet: '中国历代·唐',
      facets: ['写实', '中国历代', '中国历代·唐', '织金刺绣', '绯红', '鎏金'],
      rights: '开源参考', size: '1920 × 2560', fileSize: '3.6 MB', ver: 'v1', versionCount: 1,
      driveSynced: true, driveSubfolder: '00_Global_Assets', img: 'assets/dawn.png',
      sha: '5a71cc8920fe11223344556677889900aabbccdd', updated: '今天 10:15',
      formats: [{ key: 'png', label: '服装参考图 (.png)', ext: 'png' }],
      lineage: { studio: '服装垂直库 · 盛唐套图包', model: 'Costume Reference', prompt: '盛唐齐胸襦裙、大袖织金团花与半透披帛，写实人像穿搭参考。', inputs: [] },
      usages: ['盛唐齐胸襦裙穿搭套图 (12 张)'],
    },
    {
      id: 'sp_global_m1', title: '标准女性人台白模 · T-Pose / 三分跨步', spaceId: 'global', spaceName: '00_Global_Assets',
      category: 'mannequin', catLabel: '姿势/白模', modality: 'image', modalityGroup: 'image', verticalLibrary: 'pose', facet: 'T-Pose标准',
      rights: '开源参考', size: '1600 × 1200', fileSize: '2.4 MB', ver: 'v3', versionCount: 3,
      driveSynced: true, driveSubfolder: '00_Global_Assets', img: 'assets/pose.png',
      sha: '6d90ef4312ac8812bc745011e8a2c319f02a11c0', updated: '昨天 19:40',
      formats: [{ key: 'png', label: '深度/白模图 (.png)', ext: 'png' }, { key: 'glb', label: '白模网格 (.glb)', ext: 'glb' }],
      lineage: { studio: '3D 预演导出', model: 'Blender Clay Depth Pass', prompt: '中性灰泥白模姿态参考，输出标准 Depth 与 OpenPose 骨架通道。', inputs: [] },
      usages: ['赛博女武神新游宣发 · 定妆姿态锁', '雨夜霓虹短片 · 35mm 低机位预演'],
    },
    {
      id: 'sp_global_p2', title: '棚拍侧逆光人像 · 暖调氛围参考', spaceId: 'global', spaceName: '00_Global_Assets',
      category: 'portrait', catLabel: '颜值/人像', modality: 'image', modalityGroup: 'image', verticalLibrary: 'portrait', facet: '造型氛围',
      rights: '自有', size: '2048 × 1365', fileSize: '3.9 MB', ver: 'v1', versionCount: 1,
      driveSynced: true, driveSubfolder: '00_Global_Assets', img: 'assets/light.png',
      sha: '4e82bd1900ff4231ac891234d5e6f7a988123c4e', updated: '2 天前',
      formats: [{ key: 'png', label: '无损原图 (.png)', ext: 'png' }],
      lineage: { studio: '本机导入', model: 'Editorial Portrait', prompt: '暖色轮廓光分离发丝与暗背景，自然肤质。', inputs: [] },
      usages: ['雨夜霓虹短片 · 人物锁'],
    },
    {
      id: 'sp_global_m2', title: '动态低机位奔跑白模姿态（6 视角 + 深度）', spaceId: 'global', spaceName: '00_Global_Assets',
      category: 'mannequin', catLabel: '姿势/白模', modality: 'image', modalityGroup: 'image', verticalLibrary: 'pose', facet: '低角度跨步',
      rights: '开源参考', size: '1600 × 1200', fileSize: '2.1 MB', ver: 'v1', versionCount: 1,
      driveSynced: true, driveSubfolder: '00_Global_Assets', img: 'assets/pose.png',
      sha: '1c77ea4509bc1123de456789f0a1b2c3771122aa', updated: '3 天前',
      formats: [{ key: 'png', label: '姿态图 (.png)', ext: 'png' }],
      lineage: { studio: '开源姿态库', model: 'Clay Mannequin', prompt: '35mm 低机位动态跨步重心前倾白模。', inputs: [] },
      usages: ['雨夜霓虹短片 · 镜头 01 预演'],
    },
    {
      id: 'sp_global_cam1', title: '35mm 低机位缓慢推镜 · 影视运镜参考', spaceId: 'global', spaceName: '00_Global_Assets',
      category: 'video', catLabel: '运镜参考', modality: 'video', modalityGroup: 'video', verticalLibrary: 'camera_motion', facet: '缓慢推镜',
      rights: '自有', size: '1920 × 1080 · 24fps', fileSize: '18.2 MB', ver: 'v1', versionCount: 1,
      driveSynced: true, driveSubfolder: '00_Global_Assets', img: 'assets/dawn.png',
      sha: '7c99bb0123456789abcdef0123456789aabbcc11', updated: '2 天前',
      formats: [{ key: 'mp4', label: '运镜样片 (.mp4)', ext: 'mp4' }],
      lineage: { studio: '视频运镜参考库', model: 'Veo 3.1 Dolly Preset', prompt: '35mm 低机位缓推运镜节奏参考，可直接复用到视频生成台。', inputs: [] },
      usages: ['35mm 赛博雨夜推镜分镜套组'],
    },
    {
      id: 'sp_global_ppt1', title: '专业深蓝科技发布会 PPT 母版（12 版式）', spaceId: 'global', spaceName: '00_Global_Assets',
      category: 'doc', catLabel: 'PPT 母版', modality: 'doc', modalityGroup: 'doc', verticalLibrary: 'ppt_master', facet: '发布会',
      rights: '自有', size: '16:9 · 12 页母版', fileSize: '6.4 MB', ver: 'v2', versionCount: 2,
      driveSynced: true, driveSubfolder: '00_Global_Assets', img: 'assets/board.png',
      sha: '8d11aa2233445566778899001122334455667788', updated: '3 天前',
      formats: [{ key: 'pptx', label: 'PPT 母版 (.pptx)', ext: 'pptx' }, { key: 'html', label: '网页版式预览 (.html)', ext: 'html' }],
      lineage: { studio: '文档母版库', model: 'DocAST Brand Kit', prompt: '封面 / 指标卡 / 对比页 / 路线图 12 套原生可编辑版式。', inputs: [] },
      usages: ['科技发布会 6 端全套发行母版'],
    },

    // --- 赛博女武神新游宣发 (Flagship Cross-Modal Project) ---
    {
      id: 'sp_valk_img1', title: '赛博女武神 · 雨夜主视觉定妆照', spaceId: 'valkyrie', spaceName: '赛博女武神新游宣发',
      category: 'image', catLabel: '场景/图像', modality: 'image', modalityGroup: 'image', verticalLibrary: 'scene', facet: '雨夜霓虹',
      rights: '自有', size: '2560 × 1440', fileSize: '6.2 MB', ver: 'v3', versionCount: 3,
      driveSynced: true, driveSubfolder: 'Images', img: 'assets/rain.png',
      sha: '9a2b3c4d5e6f708192a3b4c5d6e7f80911223344', updated: '6 分钟前',
      formats: [
        { key: 'png', label: '分层定妆图 (.png)', ext: 'png' },
        { key: 'alpha_png', label: '透明通道抠图 (.png)', ext: 'png' },
        { key: 'tpose_zip', label: '3D 正侧背三视图包 (.zip)', ext: 'zip' },
      ],
      lineage: {
        studio: '图像合成 (Image Studio)',
        model: 'ComfyUI ControlNet Depth + FaceID + CatVTON',
        prompt: '赛博女武神冷青逆光雨夜主视觉，锁定御用肖像身份与碳纤维机能装甲外套，35mm 变形宽银幕湿润街道反光。',
        inputs: [
          { id: 'sp_global_p1', role: '人物肖像锁', img: 'assets/dawn.png' },
          { id: 'sp_global_m1', role: '3D 白模姿态锁', img: 'assets/pose.png' },
          { id: 'sp_valk_c1', role: '服装平铺锁', img: 'assets/fabric.png' },
        ],
      },
      usages: ['赛博女武神 · PV 视频首帧', '宣发总案 · 小红书封面', '3D 建模 · 三视图上游输入'],
    },
    {
      id: 'sp_valk_c1', title: '碳纤维压胶机能战甲外套 · 平铺图', spaceId: 'valkyrie', spaceName: '赛博女武神新游宣发',
      category: 'costume', catLabel: '服装/风格', modality: 'image', modalityGroup: 'image', verticalLibrary: 'costume', facet: '赛博机甲',
      facets: ['写实', '赛博机甲', '机能硬壳', '防风硬壳', '炭黑'],
      rights: '已获许可', size: '1920 × 1440', fileSize: '3.4 MB', ver: 'v2', versionCount: 2,
      driveSynced: true, driveSubfolder: 'Images', img: 'assets/fabric.png',
      sha: '2a14c70e98bd3145f6012a99c4e7b81209876543', updated: '25 分钟前',
      formats: [{ key: 'png', label: '透明平铺图 (.png)', ext: 'png' }],
      lineage: { studio: '服装参考库导入', model: 'Flatlay Garment Matting', prompt: '防风硬壳压胶战甲外套平铺细节，领口与徽标保留蒙版。', inputs: [] },
      usages: ['赛博女武神 · 主视觉定妆服装锁'],
    },
    {
      id: 'sp_valk_vid1', title: '女武神 30s 实机宣发 PV（含节拍卡点与字幕）', spaceId: 'valkyrie', spaceName: '赛博女武神新游宣发',
      category: 'video', catLabel: '分镜片段', modality: 'video', modalityGroup: 'video', verticalLibrary: 'shot_clip', facet: '9:16 · 30s',
      rights: '自有', size: '1080 × 1920 · 30fps', fileSize: '42.6 MB', ver: 'v2', versionCount: 2,
      driveSynced: true, driveSubfolder: 'Videos', img: 'assets/dawn.png',
      sha: 'b7e4c19a88d0f2134567890abcdef12345678901', updated: '18 分钟前',
      formats: [
        { key: 'mp4', label: '合成成片 (.mp4)', ext: 'mp4' },
        { key: 'json', label: '多轨时间轴工程 (.json)', ext: 'json' },
        { key: 'srt', label: 'Whisper 字幕文件 (.srt)', ext: 'srt' },
      ],
      lineage: {
        studio: '视频剪辑 (Video Studio)',
        model: 'Veo 3.1 I2V + FFmpeg + Whisper',
        prompt: '基于定妆照首尾帧生成 3 段低机位运镜，BGM 鼓点自动 Beat-Snap 吸附并烧录抖音爆款黄字字幕。',
        inputs: [{ id: 'sp_valk_img1', role: '首帧参考图', img: 'assets/rain.png' }],
      },
      usages: ['抖音 / B 站宣发任务 #t3'],
    },
    {
      id: 'sp_valk_doc1', title: '赛博女武神新游宣发总案（6 端全格式编译包）', spaceId: 'valkyrie', spaceName: '赛博女武神新游宣发',
      category: 'doc', catLabel: 'PPT 母版', modality: 'doc', modalityGroup: 'doc', verticalLibrary: 'ppt_master', facet: '发布会',
      rights: '自有', size: '6 种格式已就绪', fileSize: '11.4 MB', ver: 'v4', versionCount: 4,
      driveSynced: true, driveSubfolder: 'Docs_Publish', img: 'assets/board.png',
      sha: 'c4128d99a0b1e2f3c4d5e6f7a8b9c0d1e2f3a4b5', updated: '10 分钟前',
      formats: [
        { key: 'docx', label: 'Word 文档 (.docx)', ext: 'docx' },
        { key: 'pptx', label: '原生可编辑 PPT (.pptx)', ext: 'pptx' },
        { key: 'xlsx', label: '动态公式预算表 (.xlsx)', ext: 'xlsx' },
        { key: 'html', label: '响应式单页网页 (.html)', ext: 'html' },
        { key: 'wechat_html', label: '微信公众号内联 HTML (.html)', ext: 'html' },
        { key: 'xhs_zip', label: '小红书 3:4 套图打包 (.zip)', ext: 'zip' },
      ],
      lineage: {
        studio: '文档与排版 (Doc & Publish)',
        model: 'DocAST v1 → python-docx / python-pptx / openpyxl / css-inline / Playwright',
        prompt: '统一结构化块文档一次编译 6 端成品，继承项目 Brand Kit 色板与主视觉定妆配图。',
        inputs: [{ id: 'sp_valk_img1', role: '主视觉配图', img: 'assets/rain.png' }],
      },
      usages: ['公众号推文 #ch2', '小红书 5 图笔记 #ch1'],
    },
    {
      id: 'sp_valk_3d1', title: '赛博女武神角色 3D 模型（18k 四边面 + Humanoid 绑骨）', spaceId: 'valkyrie', spaceName: '赛博女武神新游宣发',
      category: 'model3d', catLabel: '3D 模型', modality: 'model3d', modalityGroup: 'game3d', verticalLibrary: 'mesh_character', facet: 'Unity Humanoid',
      rights: '自有', size: '18,240 Quads · 65 Bones', fileSize: '68.5 MB', ver: 'v3', versionCount: 3,
      driveSynced: true, driveSubfolder: 'Game_3D_VFX', img: 'assets/pose.png',
      sha: 'd5567e89a1b2c3d4e5f60718293a4b5c6d7e8f90', updated: '14 分钟前',
      formats: [
        { key: 'glb', label: '在线/轻量网格 (.glb)', ext: 'glb' },
        { key: 'unity_fbx_zip', label: 'Unity FBX + 4K PBR 完整包 (.zip)', ext: 'zip' },
        { key: 'ue5_fbx_zip', label: 'UE5 Mannequin FBX + PBR (.zip)', ext: 'zip' },
      ],
      lineage: {
        studio: '游戏 3D 与特效 (3D & VFX Studio)',
        model: 'Tripo3D v2.5 + Headless Blender QuadriFlow & Auto-Rig',
        prompt: '由女武神 T-Pose 正侧背三视图重建高模，服务端自动执行 18k 四边面重拓扑、4K PBR 烘焙与 Unity Humanoid 绑骨。',
        inputs: [{ id: 'sp_valk_img1', role: 'T-Pose 三视图', img: 'assets/rain.png' }],
      },
      usages: ['Unity 客户端 Assets/Models/Valkyrie/'],
    },
    {
      id: 'sp_valk_vfx1', title: '青蓝脉冲斩击 · 4×4 Alpha 透明 VFX 序列帧', spaceId: 'valkyrie', spaceName: '赛博女武神新游宣发',
      category: 'vfx', catLabel: 'VFX 特效', modality: 'vfx', modalityGroup: 'game3d', verticalLibrary: 'vfx_fx', facet: '4×4 Alpha',
      rights: '自有', size: '2048 × 2048 (16 Frames)', fileSize: '8.7 MB', ver: 'v2', versionCount: 2,
      driveSynced: true, driveSubfolder: 'Game_3D_VFX', img: 'assets/mark.png',
      sha: 'e9081f2a3b4c5d6e7f8091a2b3c4d5e6f708192a', updated: '32 分钟前',
      formats: [
        { key: 'png', label: 'Alpha 透明序列帧大图 (.png)', ext: 'png' },
        { key: 'shader_zip', label: '序列帧 + Unity/UE5 Shader 包 (.zip)', ext: 'zip' },
      ],
      lineage: {
        studio: '游戏 3D 与特效 (VFX Mode)',
        model: 'VFX Alpha Packer + URP Slash Shader',
        prompt: '16 帧环形青蓝电弧刀光，Premultiplied Alpha 无黑边，附溶解噪声贴图与 HLSL 参数。',
        inputs: [],
      },
      usages: ['Unity 技能特效 Vfx_ValkyrieSlash'],
    },

    // --- 01_Quick_Drafts (自由草稿箱 — 无需建项目即兴生产) ---
    {
      id: 'sp_draft_1', title: '即兴换装试拍 · 霓虹机能卫衣草稿', spaceId: 'sandbox', spaceName: '01_Quick_Drafts',
      category: 'image', catLabel: '场景/图像', modality: 'image', modalityGroup: 'image', verticalLibrary: 'scene', facet: '雨夜霓虹',
      rights: '待核对', size: '2048 × 2560', fileSize: '4.1 MB', ver: 'v1', versionCount: 1,
      driveSynced: true, driveSubfolder: '01_Quick_Drafts', img: 'assets/light.png',
      sha: 'f11223344556677889900aabbccddeeff0011223', updated: '45 分钟前',
      formats: [{ key: 'png', label: '高清成图 (.png)', ext: 'png' }],
      lineage: {
        studio: '自由创作 · 图像合成',
        model: 'Gemini Image Multi-Ref',
        prompt: '自由草稿箱快速试穿霓虹机能卫衣，满意后可一键移入正式项目。',
        inputs: [{ id: 'sp_global_p1', role: '全局人像', img: 'assets/dawn.png' }],
      },
      usages: ['位于自由草稿箱，尚未归属项目'],
    },
    {
      id: 'sp_draft_2', title: '小红书 3:4 爆款呼吸感卡片皮肤', spaceId: 'sandbox', spaceName: '01_Quick_Drafts',
      category: 'doc', catLabel: '小红书皮肤', modality: 'doc', modalityGroup: 'doc', verticalLibrary: 'xhs_skin', facet: '小红书 3:4',
      rights: '自有', size: '4 张 3:4 卡片', fileSize: '5.2 MB', ver: 'v1', versionCount: 1,
      driveSynced: true, driveSubfolder: '01_Quick_Drafts', img: 'assets/dawn.png',
      sha: 'aa11bb22cc33dd44ee55ff667788990011223344', updated: '1 小时前',
      formats: [
        { key: 'xhs_zip', label: '小红书 3:4 套图 (.zip)', ext: 'zip' },
        { key: 'wechat_html', label: '公众号内联富文本 (.html)', ext: 'html' },
      ],
      lineage: { studio: '自由创作 · 文档与排版', model: 'DocAST v1', prompt: '即兴测试小红书呼吸感大字卡片模板。', inputs: [] },
      usages: ['位于自由草稿箱'],
    },

    // --- 雨夜霓虹短片 & 山脊户外画册 ---
    {
      id: 'sp_rain_img1', title: '雨夜机能面料压胶微距定妆', spaceId: 'rain', spaceName: '雨夜霓虹短片',
      category: 'image', catLabel: '服装/风格', modality: 'image', modalityGroup: 'image', verticalLibrary: 'costume', facet: '机能硬壳',
      rights: '自有', size: '2048 × 1536', fileSize: '5.1 MB', ver: 'v2', versionCount: 2,
      driveSynced: true, driveSubfolder: 'Images', img: 'assets/fabric.png',
      sha: '7a55cf8812de3456ab789012c3d4e5f612345678', updated: '昨天 16:10',
      formats: [{ key: 'png', label: '无损原图 (.png)', ext: 'png' }],
      lineage: { studio: '图像合成', model: 'ComfyUI Inpaint Mask', prompt: '局部保留蒙版强化雨衣袖口水珠与冷青高光。', inputs: [] },
      usages: ['雨夜霓虹短片 · 镜头 02 参考'],
    },
    {
      id: 'sp_rain_c1', title: '深灰防风硬壳雨衣平铺素材', spaceId: 'rain', spaceName: '雨夜霓虹短片',
      category: 'costume', catLabel: '服装/风格', modality: 'image', modalityGroup: 'image', verticalLibrary: 'costume', facet: '机能硬壳',
      rights: '已获许可', size: '1920 × 1440', fileSize: '2.9 MB', ver: 'v1', versionCount: 1,
      driveSynced: true, driveSubfolder: 'Images', img: 'assets/fabric.png',
      sha: '3f11ab9987cd6543ef210987a6b5c4d322110099', updated: '2 天前',
      formats: [{ key: 'png', label: '服装平铺图 (.png)', ext: 'png' }],
      lineage: { studio: '本机导入', model: 'Costume Facet', prompt: '哑光防撕裂硬壳面料参考。', inputs: [] },
      usages: ['雨夜霓虹短片 · 服装锁'],
    },
    {
      id: 'sp_rain_vid1', title: '雨夜街拍 30s 初剪短片（Descript 删气口版）', spaceId: 'rain', spaceName: '雨夜霓虹短片',
      category: 'video', catLabel: '分镜片段', modality: 'video', modalityGroup: 'video', verticalLibrary: 'shot_clip', facet: '9:16 · 27.6s',
      rights: '自有', size: '1080 × 1920 · 30fps', fileSize: '36.8 MB', ver: 'v1', versionCount: 1,
      driveSynced: true, driveSubfolder: 'Videos', img: 'assets/light.png',
      sha: '5544332211ffeeddccbbaa998877665544332211', updated: '昨天 14:20',
      formats: [{ key: 'mp4', label: '初剪成片 (.mp4)', ext: 'mp4' }, { key: 'json', label: '剪辑工程 (.json)', ext: 'json' }],
      lineage: { studio: '视频剪辑', model: 'Descript Cut + FFmpeg', prompt: '无损清除 2.4s 气口，保留 35mm 雨夜环境音底噪。', inputs: [] },
      usages: ['雨夜霓虹短片 · 抖音发布待审'],
    },
    {
      id: 'sp_ridge_img1', title: '青松晨雾山脊长焦主视觉', spaceId: 'ridge', spaceName: '山脊户外画册',
      category: 'image', catLabel: '场景/图像', modality: 'image', modalityGroup: 'image', verticalLibrary: 'scene', facet: '山脊晨雾',
      rights: '自有', size: '2400 × 1600', fileSize: '7.4 MB', ver: 'v1', versionCount: 1,
      driveSynced: true, driveSubfolder: 'Images', img: 'assets/ridge.png',
      sha: '9b01fa6671cd2388ef910234a5b6c7d800998877', updated: '2 天前',
      formats: [{ key: 'png', label: '印刷级原图 (.png)', ext: 'png' }],
      lineage: { studio: '图像合成', model: 'Gemini Image 2K', prompt: '135mm 长焦青松晨雾三层景深压缩，顶部 35% 留白适配排版。', inputs: [] },
      usages: ['山脊户外画册 · 封面定稿'],
    },
    {
      id: 'sp_ridge_doc1', title: '山脊户外 Q4 品牌画册提案 & 预算公式表', spaceId: 'ridge', spaceName: '山脊户外画册',
      category: 'doc', catLabel: 'Excel 公式', modality: 'doc', modalityGroup: 'doc', verticalLibrary: 'excel_model', facet: '预算公式',
      rights: '自有', size: '3 种办公格式', fileSize: '9.1 MB', ver: 'v2', versionCount: 2,
      driveSynced: true, driveSubfolder: 'Docs_Publish', img: 'assets/ridge.png',
      sha: '77889900aabbccddeeff11223344556677889900', updated: '3 天前',
      formats: [
        { key: 'pptx', label: '可编辑演示 (.pptx)', ext: 'pptx' },
        { key: 'xlsx', label: '预算公式表 (.xlsx)', ext: 'xlsx' },
        { key: 'docx', label: 'Word 方案书 (.docx)', ext: 'docx' },
      ],
      lineage: { studio: '文档与排版', model: 'DocAST v1 → python-pptx + openpyxl', prompt: '暖纸深松母版 + Q4 预算汇总公式表。', inputs: [{ id: 'sp_ridge_img1', role: '封面图', img: 'assets/ridge.png' }] },
      usages: ['客户交付归档 #ch6'],
    },
  ];

  // Live Editable DocAST v1 powering Doc & Publish Studio's 6 real-time preview tabs
  const docAst = {
    title: '《赛博女武神》2026 春季跨模态宣发与资产交付总案',
    subtitle: '一份结构化文档 · 同步编译 Word / 可编辑 PPT / 动态公式 Excel / 响应式 HTML / 微信公众号 / 小红书 3:4 套图',
    theme: 'cobalt',
    blocks: [
      { id: 'b_lead', type: 'paragraph', label: '核心导语', text: '本次春季宣发围绕「赛博女武神」主角视觉升级展开：通过白模姿态锁与压胶战甲平铺图统一角色辨识度，一次产出贯穿 30 秒实机 PV、全平台图文种草与 Unity 18k 四边面绑骨模型。' },
      {
        id: 'b_kpi', type: 'kpi', label: '核心目标 KPI',
        items: [
          { label: '全网宣发曝光目标', value: '320 万', delta: '+48% vs 首测' },
          { label: '小红书 3:4 收藏率', value: '8.4%', delta: '行业 Top 3%' },
          { label: '3D 角色面数预算', value: '18,240', delta: 'Quad + 4K PBR' },
        ],
      },
      { id: 'b_img', type: 'image', label: '主视觉嵌图（来自资料空间）', assetId: 'sp_valk_img1', img: 'assets/rain.png', caption: '图 1 · 赛博女武神雨夜定妆照 v3（35mm 冷青轮廓光 · 已校验同步 Google Drive）' },
      {
        id: 'b_table', type: 'table', label: '渠道投放与资产预算表（含 Excel 动态公式）',
        columns: ['投放/制作项', '产出形式', '计划投入 (元)', '预估转化', '单次成本公式'],
        rows: [
          ['主视觉与三视图', '分层 PNG + T-Pose', 4800, 12000, '=C2/D2'],
          ['30s 实机宣发 PV', '9:16 MP4 + 字幕', 8200, 26500, '=C3/D3'],
          ['小红书/公众号种草', '3:4 套图 + 内联富文本', 3500, 18400, '=C4/D4'],
          ['3D 绑骨与刀光 VFX', 'FBX + 4K PBR + 4×4 Atlas', 6500, 15000, '=C5/D5'],
        ],
      },
      { id: 'b_note', type: 'callout', label: '跨团队执行与版权护栏', text: '全部角色定妆照均基于自有御用人像与已许可服装素材生成，严禁将「待核对」参考图直接纳入对外交付包；成片与 3D 资产均自动落盘 Google Drive /Projects/赛博女武神新游宣发/。' },
    ],
  };

  // 10+ Standardized MCP Tools (Tier 0 / Tier 1 / Tier 2)
  const mcpTools = [
    {
      name: 'space_search_assets', tier: 'Tier 0 · 只读', badge: 'ok',
      desc: '跨项目或按空间/模态/标签检索资料空间中的人像、白模、服装、文档、3D 或 VFX 资产（含 Google Drive 路径与 SHA-256）。',
      sampleArgs: { space: 'all', category: 'portrait', q: '女模' },
    },
    {
      name: 'space_download_local', tier: 'Tier 1 · 本地零费用', badge: 'accent',
      desc: '获取指定 asset_id（或整包 .zip）的本地流式直链，或写入白名单本地工程目录（如 Unity Assets/Models/）。',
      sampleArgs: { asset_id: 'sp_valk_3d1', format: 'unity_fbx_zip', target_dir: '~/GameProject/Assets/Models/Valkyrie/' },
    },
    {
      name: 'project_manage', tier: 'Tier 1 · 本地零费用', badge: 'accent',
      desc: '新建或切换项目上下文，并在绑定的 Google Drive 自动初始化 Images/Videos/Docs_Publish/Game_3D_VFX 标准目录树。',
      sampleArgs: { action: 'create', name: '机能风夏季企划', init_drive_tree: true },
    },
    {
      name: 'image_tryon_compose', tier: 'Tier 2 · 提案/预算闸门', badge: 'warn',
      desc: '传入肖像 ID + 白模 ID + 服装 ID + 提示词合成定妆照并回写资料空间（默认走待审提案，开预算后可自动执行）。',
      sampleArgs: { mode: 'propose', portrait_id: 'sp_global_p1', mannequin_id: 'sp_global_m1', costume_id: 'sp_valk_c1', ratio: '16:9', prompt: '冷青逆光赛博机能风定妆照' },
    },
    {
      name: 'image_ortho_multiview', tier: 'Tier 2 · 提案/预算闸门', badge: 'warn',
      desc: '将选定角色定妆图转换为无光影平涂标准 T-Pose 正/侧/背三视图并归档入库，供 3D 建模消费。',
      sampleArgs: { mode: 'budget_execute', source_asset_id: 'sp_valk_img1', pose: 'T-Pose', views: ['front', 'side', 'back'] },
    },
    {
      name: 'video_generate_and_extend', tier: 'Tier 2 · 提案/预算闸门', badge: 'warn',
      desc: '首尾帧图生视频（Veo 3.1 / Kling / Wan）或对已有视频片段抽末帧向后无损延展镜头。',
      sampleArgs: { mode: 'propose', provider: 'veo-3.1', first_frame_id: 'sp_valk_img1', duration_sec: 5, action: 'extend' },
    },
    {
      name: 'video_timeline_render', tier: 'Tier 1 · 本地 FFmpeg', badge: 'accent',
      desc: '按 TimelineProjectV2 JSON 轨道描述拼合视频片段、BGM Beat-Snap 节拍吸附与 Whisper 字幕，本地 FFmpeg 渲染 MP4 入库。',
      sampleArgs: { project_id: 'valkyrie', beat_snap: true, aspect: '9:16', burn_subtitles: true },
    },
    {
      name: 'doc_compile_multiformat', tier: 'Tier 1 · 本地确定性编译', badge: 'accent',
      desc: '将结构化 DocAST v1 一次确定性编译为 docx / pptx / xlsx / wechat_html / xhs_cards 并归档至资料空间 Docs_Publish/。',
      sampleArgs: { project_id: 'valkyrie', targets: ['docx', 'pptx', 'xlsx', 'wechat_html', 'xhs_cards'] },
    },
    {
      name: 'game3d_generate_asset', tier: 'Tier 2 · 提案/预算闸门', badge: 'warn',
      desc: '输入 T-Pose 三视图或提示词，生成高模并经 Headless Blender 四边面重拓扑 + 4K PBR 烘焙 + Humanoid 绑骨输出 .glb/.fbx。',
      sampleArgs: { mode: 'propose', multiview_asset_id: 'sp_valk_img1', target_quads: 18000, pbr_res: '4K', rig: 'unity_humanoid' },
    },
    {
      name: 'game_vfx_generate', tier: 'Tier 2 · 提案/预算闸门', badge: 'warn',
      desc: '生成带 Alpha 透明通道的 4×4 / 8×8 游戏特效序列帧 PNG 大图及 Unity URP / UE5 粒子 Shader 参数包入库。',
      sampleArgs: { mode: 'budget_execute', preset: 'cyber_slash', grid: '4x4', engine: 'unity_urp', premultiplied_alpha: true },
    },
  ];

  // 4 Standardized Official SKILL.md Packages
  const officialSkills = [
    {
      id: 'skill-asset-reuse-orchestrator',
      name: 'skill-asset-reuse-orchestrator',
      title: '项目管理与资料空间复用总控技能',
      badge: '总控编排 · 必装',
      cmd: 'npx @creator-studio/skills install asset-reuse-orchestrator',
      summary: '规定外部 AI 生产前必须先检索资料空间复用御用模特/白模/母版，生产后自动打标归档 Google Drive 并按需同步至用户本地磁盘。',
      markdown: `---
name: skill-asset-reuse-orchestrator
version: 1.0.0
requires_mcp: creator-studio (>=3.0)
---

# Asset Reuse & Workspace Orchestrator

## 硬性执行规约（SOP）
1. **先查复用，禁止盲目重生成**：
   - 开始任务前，必须先读取 \`studio://projects/{id}/spec\` 与 \`studio://space/assets?space=global\`；
   - 已有锁定的御用模特（portrait）、人台白模（mannequin）或 Brand Kit 母版时，严禁重新生成新脸或新底版。
2. **双模归档路由**：
   - 探索性尝试默认落入 \`01_Quick_Drafts\`；正式项目任务必须绑定 \`project_id\` 并按子目录（\`Images / Videos / Docs_Publish / Game_3D_VFX\`）落盘。
3. **本地工程同步与安全边界**：
   - 需要落盘到本地 Unity / UE5 / 设计目录时，调用 \`space_download_local\`（仅限白名单目录）；
   - 严禁绕过 Tier 2 预算审批与 Tier 3 人工版权/发布确认。`,
    },
    {
      id: 'skill-mannequin-fashion-workflow',
      name: 'skill-mannequin-fashion-workflow',
      title: '白模换装与电商/角色定妆视觉技能',
      badge: '图像合成 SOP',
      cmd: 'npx @creator-studio/skills install mannequin-fashion-workflow',
      summary: '封装肖像 FaceID、白模 Depth/Pose、服装平铺 VTON 槽位锁定及领口/印花防变形蒙版策略，支持一键派生 T-Pose 三视图。',
      markdown: `---
name: skill-mannequin-fashion-workflow
version: 1.0.0
requires_mcp: creator-studio (>=3.0)
---

# Mannequin Try-On & Character Lookdev SOP

## 槽位锁定纪律
1. 必须优先绑定 \`portrait_id\`（FaceID 权重 0.85）、\`mannequin_id\`（Depth/OpenPose 权重 0.80）与 \`costume_id\`；
2. 领口、拉链压胶与胸前印花区域自动附加 **局部保留蒙版（Preserve Mask）**，防止文字或徽标扭曲；
3. 角色需进入 3D 建模环节时，必须先调用 \`image_ortho_multiview\` 输出 **无强阴影平涂正/侧/背 T-Pose 三视图** 再移交下游。`,
    },
    {
      id: 'skill-omnichannel-publisher',
      name: 'skill-omnichannel-publisher',
      title: '办公文档与公众号/小红书多端排版技能',
      badge: '6 端编译 SOP',
      cmd: 'npx @creator-studio/skills install omnichannel-publisher',
      summary: '规范 DocAST v1 块文档结构、Excel 动态公式校验、微信公众号白名单内联 CSS 与小红书 3:4 卡片黄金字号呼吸感守则。',
      markdown: `---
name: skill-omnichannel-publisher
version: 1.0.0
requires_mcp: creator-studio (>=3.0)
---

# Omnichannel Document & Social Publishing SOP

## 编译铁律
1. **一份 AST 编译 6 端**：所有正文、KPI 卡、数据表与嵌图均写入 \`DocAST v1\`，调用零费用本地工具 \`doc_compile_multiformat\` 同步产出；
2. **Excel 真实公式**：汇总与单价列必须写入标准公式（\`=SUM(...)\` / \`=C2/D2\`），禁止写死纯文本数字；
3. **微信公众号安全白名单**：严禁使用 \`<script>\`、\`position:fixed\` 或外链 CSS，全部内联并做 \`section + flex/table\` 兼容；
4. **小红书 3:4 黄金排版**：卡片尺寸固定 \`1242×1660\`，四周留白 \`>= 72px\`，单卡正文不超过 90 字，封面主标题字号 \`>= 64px\`。`,
    },
    {
      id: 'skill-game-asset-vfx-pipeline',
      name: 'skill-game-asset-vfx-pipeline',
      title: '游戏 3D 建模、自动绑骨与特效入引擎技能',
      badge: 'Unity / UE5 / Godot',
      cmd: 'npx @creator-studio/skills install game-asset-vfx-pipeline',
      summary: '封装“平涂洗光影 → T-Pose 三视图 → Blender 5k–50k 四边面拓扑控制 → Humanoid 绑骨 → 自动拉取 .fbx 与 Alpha VFX 至本地游戏工程”。',
      markdown: `---
name: skill-game-asset-vfx-pipeline
version: 1.0.0
requires_mcp: creator-studio (>=3.0)
---

# Game 3D Asset & VFX Engine Pipeline

## 端到端自动化入引擎流程
1. **上游规范检查**：校验输入三视图为均匀平光（无 baked 强阴影与镜面高光）；
2. **拓扑与骨骼预算**：读取 \`studio://projects/{id}/spec\` 的面数预算（如 \`18,000 Quads\`），调用 \`game3d_generate_asset\` 执行 Headless Blender QuadriFlow 重拓扑 + 4K PBR 烘焙 + Humanoid 绑骨；
3. **VFX 透明通道校验**：调用 \`game_vfx_generate\` 输出 Premultiplied Alpha \`4×4 / 8×8\` Sprite Sheet，杜绝黑边；
4. **自动拉取入引擎**：调用 \`space_download_local\` 将 \`unity_fbx_zip\` 与 VFX 序列帧直拉至本地 \`Assets/Models/\` 与 \`Assets/VFX/\`。`,
    },
  ];

  // Preserved Cases, Prompts, Import Batches, MCP Grants/Proposals, Drive Queue for 100% continuity
  const cases = [
    {
      id: 'c1', title: '雨夜湿润霓虹 · 35mm 组图拆解', status: '已入馆', kind: '案例库', author: '@cine_frames', edition: 2, tags: ['逆光', '雨夜', '35mm'],
      frames: [
        { img: 'assets/light.png', orig: 'Medium shot, warm streetlamp side rim light, dark bokeh background, 50mm f/1.4', zh: '中景，暖色街灯侧逆光轮廓，深色散景背景，50mm 大光圈', observed: '暖侧光勾勒发丝与肩线', inferred: '推断使用柔光反光板补正面暗部' },
        { img: 'assets/rain.png', orig: '35mm anamorphic low-angle shot, wet asphalt neon cyan reflections, cool rim backlight on waterproof raincoat', zh: '35mm 变形宽银幕低机位，湿润柏油路面冷青霓虹反光，防水雨衣冷色轮廓逆光', observed: '低机位三分构图 + 湿润地面镜面反光', inferred: '冷青主光与暖背景形成色温对撞' },
        { img: 'assets/fabric.png', orig: 'Macro detail of waterproof ripstop sleeve cuff with water droplets, crisp directional rim light', zh: '防水防撕裂面料袖口水珠微距，锐利定向轮廓光', observed: '高密度织纹与水珠高光点', inferred: '适合作为局改袖口材质参考' },
      ],
    },
    {
      id: 'c2', title: '山雾长焦压缩感构图', status: '待审', kind: '案例库', author: '帧集导入', edition: 1, tags: ['远景', '晨雾'],
      frames: [
        { img: 'assets/ridge.png', orig: 'Telephoto 135mm mountain ridge mist, muted pine green palette, soft morning diffusion', zh: '135mm 长焦山脊薄雾压缩感，低饱和松绿色调，柔和晨间漫射光', observed: '三层远近山脊雾气衰减', inferred: '适合作为品牌画册与 PPT 封面' },
        { img: 'assets/dawn.png', orig: 'Minimalist dawn sky gradient, calm horizon, muted cyan and warm beige', zh: '极简破晓天空渐变，克制地平线，灰青与暖米色过渡', observed: '顶部 40% 干净留白适合排版', inferred: '可直接作为小红书封面背景' },
      ],
    },
    {
      id: 'c3', title: '机能面料微距质感研究', status: '草稿', kind: '案例库', author: '本机研究笔记', edition: 1, tags: ['材质', '棚拍'],
      frames: [{ img: 'assets/fabric.png', orig: 'Macro studio shot of waterproof ripstop fabric, crisp directional side light, matte finish', zh: '棚拍机能面料微距，锐利侧光勾边，哑光表面', observed: '接缝压胶与哑光反射一致', inferred: '可复用于战甲服装槽' }],
    },
    {
      id: 'c4', title: '赛博角色三点侧逆光档案', status: '已入馆', kind: '角色专题', author: '自有专题', edition: 3, tags: ['人像', '多视角'],
      frames: [
        { img: 'assets/light.png', orig: 'Editorial portrait, warm rim backlight separating hair from dark backdrop, natural skin texture', zh: '杂志感人像，暖色轮廓光分离发丝与暗背景，自然肤质', observed: '主光与轮廓光比约 1:2', inferred: '适合锁定面部身份后换装' },
        { img: 'assets/dawn.png', orig: 'Director moodboard sheet combining portrait lighting and color swatches', zh: '导演手记情绪板：人像光线与色板组合', observed: '多视角一致性高', inferred: '一键送入图像合成台参考槽' },
      ],
    },
    {
      id: 'c5', title: '低角度动态白模姿态集', status: '待审', kind: '角色专题', author: '开源白模', edition: 1, tags: ['姿态', '白模'],
      frames: [{ img: 'assets/pose.png', orig: 'Dynamic low-angle stride pose, neutral clay mannequin reference, clean perspective lines', zh: '低角度跨步动态，中性灰泥白模参考，清晰透视线', observed: '重心前倾，肩胯反向扭转', inferred: '仅作姿态与机位控制' }],
    },
  ];

  const prompts = [
    { id: 'pr1', title: '35mm 雨夜变形宽银幕人像', status: '已入馆', model: 'Gemini Image', tags: ['35mm', '逆光', '写实'], zh: '35mm 变形宽银幕低机位写实人像，湿润柏油街面冷青霓虹反光，深灰防风硬壳雨衣水珠微距，克制胶片颗粒。', orig: '35mm anamorphic low-angle realistic portrait, wet asphalt cyan neon reflection, matte dark waterproof shell jacket raindrops macro, restrained film grain.', uses: 42 },
    { id: 'pr2', title: 'T-Pose 标准 3D 建模无光影三视图', status: '已入馆', model: 'ComfyUI ControlNet', tags: ['3D', '三视图', 'T-Pose'], zh: '正交无透视正/侧/背标准 T-Pose 角色三视图，中性漫射平光无硬阴影，纯浅灰背景，装备轮廓清晰对称。', orig: 'Orthographic front/side/back T-Pose character turnaround sheet, flat even studio lighting, zero cast shadows, clean neutral gray backdrop.', uses: 58 },
    { id: 'pr3', title: '极简松绿山脊长焦压缩构图', status: '已入馆', model: 'GPT Image', tags: ['长焦', '松绿', '留白'], zh: '135mm 长焦山脊晨雾三层景深压缩，顶部保留 35% 干净留白适配封面排版。', orig: '135mm telephoto mountain ridge mist compression, clean top 35% negative space for editorial typography.', uses: 28 },
    { id: 'pr4', title: '4×4 透明通道青蓝刀光 VFX 序列帧', status: '已入馆', model: 'VFX Generator', tags: ['VFX', '刀光', '序列帧'], zh: '4×4 均布 16 帧赛博电弧环形斩击特效，纯黑/Alpha 透明底，核心高亮青白边缘霓虹蓝，每帧重心居中对齐。', orig: '4x4 uniform 16-frame cyber arc slash sprite sheet, clean alpha background, bright cyan core with electric blue trail, centered pivot per frame.', uses: 37 },
    { id: 'pr5', title: '小红书 3:4 高点击封面留白公式', status: '已入馆', model: 'DocAST Satori', tags: ['小红书', '封面', '版式'], zh: '主体居下三分之二、顶部留出清爽纯色标题区，强主体边缘分离，高可读性对比。', orig: '3:4 vertical editorial cover, subject anchored lower two-thirds, clean upper headline breathing room.', uses: 53 },
  ];

  window.CS.DATA = {
    projects,
    tasks,
    spaceItems,
    assetCollections,
    verticalTaxonomy,
    assets: spaceItems, // seamless alias for any legacy lookup
    docAst,
    mcpTools,
    officialSkills,
    cases,
    prompts,
    facets: facetPools,
    importBatches: [
      { id: 'imp-20261215-01', source: 'manifest.json 本地清单', created: '今天 14:10', added: 12, skipped: 3, failed: 0, status: '已完成' },
      { id: 'imp-20261214-03', source: 'X / Twitter 批量链接 (8 条)', created: '昨天 21:35', added: 6, skipped: 1, failed: 1, status: '部分失败' },
      { id: 'imp-20261212-02', source: 'Google Picker 云盘选入 (5 项)', created: '3 天前', added: 5, skipped: 0, failed: 0, status: '已完成' },
    ],
    legacyItems: [
      { id: 'l1', name: '雨夜街口定妆_v2.png', project: '雨夜霓虹短片', prompt: '保留冷青逆光与雨丝，主体改为深灰防水风衣', img: 'assets/rain.png', checked: true },
      { id: 'l2', name: '青松晨雾场景_raw.png', project: '山脊户外画册', prompt: '远景薄雾层次，保留松绿低饱和基调', img: 'assets/ridge.png', checked: true },
      { id: 'l3', name: '机能面料微距.png', project: '赛博女武神新游宣发', prompt: '微距防水压胶细节，侧光勾边', img: 'assets/fabric.png', checked: false },
    ],
    mcpGrants: [
      { id: 'g1', name: 'Antigravity 跨模态编排助手', project: '赛博女武神新游宣发', scopeMode: '全局只读 + 项目写入', caseText: true, previews: true, sourceText: true, propose: true, ingest: true, localExec: true, paidExec: true, dailyBudget: '$15.00', usedToday: '$2.40', expires: '2026-12-29', lastUsed: '2 分钟前', revoked: false },
      { id: 'g2', name: 'Claude Code Unity 资产同步', project: '赛博女武神新游宣发', scopeMode: '单项目 + 白名单下载', caseText: true, previews: true, sourceText: true, propose: true, ingest: true, localExec: true, paidExec: false, dailyBudget: '$0 (仅提案)', usedToday: '$0.00', expires: '2026-12-26', lastUsed: '14 分钟前', revoked: false },
      { id: 'g3', name: 'Codex 文档多端排版助手', project: '山脊户外画册', scopeMode: '单项目最小权限', caseText: true, previews: false, sourceText: true, propose: true, ingest: false, localExec: true, paidExec: false, dailyBudget: '$0 (仅提案)', usedToday: '$0.00', expires: '2026-12-22', lastUsed: '昨天 18:10', revoked: false },
    ],
    mcpProposals: [
      {
        id: 'p19', title: '赛博女武神 · 战损版定妆照 & T-Pose 三视图提案', project: '赛博女武神新游宣发', created: '8 分钟前',
        study: '来源案例 #c1 · 第 2 张', status: 'pending',
        style: '赛博写实', expression: '冷峻直视', ratio: '16:9', locked: ['人物肖像锁', '白模姿态锁', '服装平铺锁'],
        brief: '复用全局御用肖像与标准白模，叠加碳纤维压胶战甲外套与冷青雨夜轮廓光，先生成 3 张候选，定稿后再触发 T-Pose 三视图送入 3D 建模。',
        method: '路由：ComfyUI ControlNet Depth (0.8) + FaceID (0.85) + CatVTON 领口保留蒙版 · 预估费用 $0.18（等待创作者确认）。',
        refs: [
          { assetId: 'sp_global_p1', img: 'assets/dawn.png', role: '人物肖像', locked: true },
          { assetId: 'sp_global_m1', img: 'assets/pose.png', role: '3D 白模', locked: true },
          { assetId: 'sp_valk_c1', img: 'assets/fabric.png', role: '服装平铺', locked: true },
        ],
      },
      {
        id: 'p18', title: '雨夜霓虹 · 35mm 湿润逆光袖口微距局改', project: '雨夜霓虹短片', created: '昨天 20:05',
        study: '来源案例 #c3 · 第 1 张', status: 'accepted',
        style: '电影胶片', expression: '', ratio: '16:9', locked: ['服装'],
        brief: '仅对袖口区域使用局部重绘蒙版强化水珠折射高光，严格保持定稿主体构图不变。',
        method: '使用本机 ComfyUI Inpaint 蒙版零费用执行。',
        refs: [{ assetId: 'sp_rain_img1', img: 'assets/fabric.png', role: '面料微距', locked: true }],
      },
    ],
    mcpActivity: [
      { time: '刚刚', tool: 'Antigravity 跨模态编排助手', project: '赛博女武神新游宣发', op: 'READ resource studio://canvas/selection' },
      { time: '2 分钟前', tool: 'Antigravity 跨模态编排助手', project: '赛博女武神新游宣发', op: 'doc_compile_multiformat · 编译 6 端宣发总案 (Tier 1 · $0)' },
      { time: '8 分钟前', tool: 'Antigravity 跨模态编排助手', project: '赛博女武神新游宣发', op: 'image_tryon_compose (mode=propose) · 提交待审提案 #p19' },
      { time: '14 分钟前', tool: 'Claude Code Unity 资产同步', project: '赛博女武神新游宣发', op: 'space_download_local · 拉取 unity_fbx_zip → Assets/Models/' },
      { time: '22 分钟前', tool: 'Claude Code Unity 资产同步', project: '赛博女武神新游宣发', op: 'space_search_assets · 检索 Game_3D_VFX 模型 2 项' },
      { time: '1 小时前', tool: 'Codex 文档多端排版助手', project: '山脊户外画册', op: 'READ resource studio://projects/ridge/spec' },
    ],
    driveConfig: {
      callback: 'http://127.0.0.1:4390/api/v1/drive/oauth/callback',
      clientId: '482910384712-k9a7x2m1p4q8.apps.googleusercontent.com',
      configured: true,
      readerGoogleLogin: true,
      authorized: true,
      email: 'creator.studio@gmail.com',
      folderId: '1Root_CreatorStudio_Workspace',
      folderName: '/CreatorStudio_Workspace',
      automatic: true,
      availableFolders: [
        { id: '1Root_CreatorStudio_Workspace', name: '/CreatorStudio_Workspace (标准目录树)' },
        { id: '1X9y8Z_Valkyrie', name: '/CreatorStudio_Workspace/Projects/赛博女武神新游宣发' },
        { id: '1Q4w5E_Archive', name: '/2026 素材原件冷备份' },
      ],
    },
    driveQueue: [
      { id: 'dq1', assetId: 'sp_valk_img1', filename: 'Projects/赛博女武神新游宣发/Images/女武神主视觉_v3.png', folder: 'Images/', status: 'synced', attempts: 1, msg: '8MiB 分片完成 · SHA-256 一致', created: '6 分钟前' },
      { id: 'dq2', assetId: 'sp_valk_doc1', filename: 'Projects/赛博女武神新游宣发/Docs_Publish/宣发总案_6端包.zip', folder: 'Docs_Publish/', status: 'synced', attempts: 1, msg: '云端已校验 · .project_manifest.json 已更新', created: '10 分钟前' },
      { id: 'dq3', assetId: 'sp_valk_3d1', filename: 'Projects/赛博女武神新游宣发/Game_3D_VFX/Valkyrie_18k_Rig.glb', folder: 'Game_3D_VFX/', status: 'synced', attempts: 1, msg: '68.5MB 流式分片完成 · SHA-256 一致', created: '14 分钟前' },
      { id: 'dq4', assetId: 'sp_valk_vid1', filename: 'Projects/赛博女武神新游宣发/Videos/女武神30s_PV_v2.mp4', folder: 'Videos/', status: 'uploading', attempts: 1, msg: '分片上传 76% (32.4 / 42.6 MB)', created: '18 分钟前' },
      { id: 'dq5', assetId: 'sp_draft_1', filename: '01_Quick_Drafts/即兴换装试拍_霓虹卫衣.png', folder: '01_Quick_Drafts/', status: 'synced', attempts: 1, msg: '云端已校验 · SHA-256 一致', created: '45 分钟前' },
    ],
    driveStatusMap: {
      queued: ['排队中', ''],
      uploading: ['分片上传中', 'accent'],
      retry: ['等待重试', 'warn'],
      failed: ['待处理', 'danger'],
      synced: ['已校验同步', 'ok'],
      cancelled: ['已取消', ''],
    },
    canvasNodes: [],
    studioSessions: {
      图像: { title: '图像合成副驾驶', quickPrompts: ['按领口蒙版强化战甲质感', '派生标准 T-Pose 正侧背三视图', '透明通道智能抠图'], messages: [{ role: 'ai', text: '已挂载当前空间设定锁，可直接点击左侧 4 卡槽从资料空间选入参考，或直接告诉我如何微调光影。' }] },
      视频: { title: '视频剪辑副驾驶', quickPrompts: ['首尾帧生成 5 秒低机位推进镜头', '自动对齐 BGM 鼓点卡点', '一键去除口播气口'], messages: [{ role: 'ai', text: '已接入资料空间与 Whisper 转录，可从右侧直接将定妆照拖入首尾帧槽或视频轨。' }] },
      文档: { title: '多端排版副驾驶', quickPrompts: ['优化小红书封面大字标题', '核验 Excel 预算公式', '按公众号白名单清洗内联样式'], messages: [{ role: 'ai', text: '左侧编辑 DocAST 块内容时，右侧 6 种格式会实时同步编译。' }] },
      游戏3D: { title: '3D & VFX 管线副驾驶', quickPrompts: ['重拓扑压缩至 15k 四边面', '开启 Unity Humanoid 自动绑骨', '生成 4×4 透明刀光序列帧'], messages: [{ role: 'ai', text: '已连接 Headless Blender 管线规范，支持三视图一键生成并校验四边面拓扑与骨骼权重。' }] },
    },
  };
})();
