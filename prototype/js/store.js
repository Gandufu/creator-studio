window.CS = window.CS || {};

(function () {
  var IMG = {
    dawn: 'assets/dawn.png',
    rain: 'assets/rain.png',
    ridge: 'assets/ridge.png',
    fabric: 'assets/fabric.png',
    light: 'assets/light.png',
    pose: 'assets/pose.png',
    board: 'assets/board.png',
    mark: 'assets/mark.png'
  };

  function sample(name) { return 'assets/atelier/' + name + '.jpg'; }
  var state = {
    theme: 'light',
    route: 'img-studio',
    expandedDomain: 'image',
    projectFilter: 'all',
    activeEditor: null, // { type: 'video'|'ppt'|'ui'|'game', id: string }
    selectedIds: [],
    tagExpandMap: {},
    treeFoldMap: {},

    projects: [
      { id: 'all', name: '全部空间', path: '/CreatorStudio_Workspace' },
      { id: 'drafts', name: '自由草稿箱', path: '/CreatorStudio_Workspace/01_Quick_Drafts' },
      { id: 'valkyrie', name: '赛博女武神宣发', path: '/CreatorStudio_Workspace/Projects/赛博女武神宣发' },
      { id: 'tang', name: '盛唐国风企划', path: '/CreatorStudio_Workspace/Projects/盛唐国风企划' },
      { id: 'saas', name: '云端产品官网', path: '/CreatorStudio_Workspace/Projects/云端产品官网' }
    ],

    // ── DOMAIN 1: IMAGE (Frame Set benchmark + 32-slice character + sets) ──
    image: {
      worksTab: 'all',
      worksCat: 'all',
      worksTag: 'all',
      worksModel: 'all',
      worksTreeOpen: true,
      worksTagsExpanded: false,
      worksQuery: '',
      worksPage: 1,
      refsTab: 'pose', // pose | costume | portrait
      refsCat: 'all',
      refsTag: 'all',
      refsTreeOpen: true,
      refsFacet1: 'all',
      refsFacet2: 'all',
      refsQuery: '',
      casesTab: 'cases', // cases | prompts
      casesStatus: 'all',
      casesCat: 'all',
      casesTag: 'all',
      casesModel: 'all',
      casesSource: 'all',
      casesTreeOpen: true,
      casesTagsExpanded: false,
      casesQuery: '',
      casesPage: 1,
      activeCharId: 'char-linwan',

      works: [
        {
          id: 'iw-101', title: '霓虹雨幕 · 女武神', kind: 'set', count: 3,
          category: '人像摄影/赛博科幻', ratio: '3:4',
          features: ['雨夜霓虹', '白模换装', '32格角色锁', '电影感', '冷暖光影'],
          projectId: 'valkyrie', cover: sample('series3'),
          images: [sample('series3'), sample('series4'), sample('series5')],
          model: 'Gemini 2.5 Image', status: '定稿', updatedAt: '10 分钟前',
          recipe: { char: '林晚 · 都市御用', costume: '暗红战术风衣', poses: ['斜侧回眸', '扶栏远眺', '雨夜行走', '半身侧颜', '低机位站姿', '背影回首'] }
        },
        {
          id: 'iw-102', title: '盛唐齐胸襦裙 · 庭院三景', kind: 'set', count: 3,
          category: '服装穿搭/中国历代·唐', ratio: '3:4',
          features: ['齐胸襦裙', '盛唐古风', '真丝垂坠', '白模换装', '自然晨光'],
          projectId: 'tang', cover: sample('series0'),
          images: [sample('series0'), sample('series1'), sample('series2')],
          model: 'GPT Image 1', status: '定稿', updatedAt: '1 小时前',
          recipe: { char: '清瑶 · 国风模特', costume: '盛唐朱砂齐胸襦裙', poses: ['执扇站立', '回廊轻步', '窗边坐姿', '斜前微笑'] }
        },
        {
          id: 'iw-103', title: '象牙白 · 山脊徒步', kind: 'single', count: 1,
          category: '服装穿搭/机能户外', ratio: '3:4',
          features: ['机能冲锋衣', '高原晨雾', '阴天散射光', '32格角色锁'],
          projectId: 'valkyrie', cover: sample('take4'),
          images: [sample('take4')],
          model: 'Flux.1 Pro', status: '定稿', updatedAt: '昨天',
          recipe: { char: '林晚 · 都市御用', costume: '朱砂机能冲锋衣', poses: ['山脊仰望'] }
        },
        {
          id: 'iw-104', title: '暖光书屋针织换装测试', kind: 'single', count: 1,
          category: '人像摄影/现代都市', ratio: '3:4',
          features: ['暖阳书屋', '针织日常', '胶片颗粒', '自然神态'],
          projectId: 'drafts', cover: sample('series6'),
          images: [sample('series6')],
          model: 'Gemini 2.5 Image', status: '草稿', updatedAt: '昨天',
          recipe: { char: '林晚 · 都市御用', costume: '米白粗针毛衣', poses: ['窗边坐姿'] }
        },
        {
          id: 'iw-105', title: '材质特写 · 高定丝缎光影', kind: 'set', count: 3,
          category: '材质与光影/织物微距', ratio: '16:9',
          features: ['微距水珠', '真丝垂坠', '盛唐古风', '棚拍柔光'],
          projectId: 'tang', cover: IMG.fabric,
          images: [IMG.fabric, IMG.dawn, IMG.light],
          model: 'GPT Image 1', status: '定稿', updatedAt: '2 天前',
          recipe: { char: '清瑶 · 国风模特', costume: '织金云锦披帛', poses: ['正面近景', '侧面手部', '低头垂眸'] }
        },
        {
          id: 'iw-106', title: '角色设定 · T-Pose 白模', kind: 'single', count: 1,
          category: '角色设定/三视图', ratio: '16:9',
          features: ['T-Pose', '纯白影棚', '3D 建模输入', '零阴影洗光'],
          projectId: 'valkyrie', cover: sample('ref11'),
          images: [sample('ref11')],
          model: 'ComfyUI Flux + ControlNet', status: '定稿', updatedAt: '3 天前',
          recipe: { char: '霓虹女武神 · 战斗态', costume: '黑金机甲轻装', poses: ['正面 T-Pose', '侧面 T-Pose', '背面 T-Pose'] }
        }
      ],

      characters: [
        {
          id: 'char-linwan',
          name: '林晚 · 都市御用',
          subtitle: '角色档案 · 户外人像',
          avatar: sample('ref0'),
          stripNativeOutfit: true,
          fixedTraits: [
            '黑色高马尾，额前碎发随风散开',
            '深棕色眼睛，鼻梁和脸颊有浅雀斑',
            '肩颈舒展，肤色自然偏暖',
          ],
          palette: [
            { label: '发色', hex: '#1E1D21' },
            { label: '瞳色', hex: '#382B26' },
            { label: '肤色', hex: '#EAD0BC' },
            { label: '唇色', hex: '#C77A77' },
            { label: '默认服', hex: '#26282E' },
            { label: '阴影', hex: '#8A8482' }
          ],
          groups: {
            fullBody: ['正面', '侧面', '背面', '斜前', '斜后'],
            face: ['正面', '侧颜', '45度', '俯视', '仰视'],
            expressions: ['通常', '微笑', '认真', '惊讶', '害羞', '困扰', '思考', '悲伤', '温柔'],
            details: ['眼', '眉', '鼻', '口', '耳', '轮廓', '肌理', '手部'],
            hair: ['刘海', '侧发', '后发', '发尾', '发流'],
            angles: ['正面', '右45°', '左45°', '右侧', '左侧', '后脑']
          },
          sampleImages: [sample('ref0'), sample('ref1'), sample('ref2'), sample('ref3')]
        },
        {
          id: 'char-valkyrie',
          name: '霓虹女武神 · 战斗态',
          subtitle: '角色档案 · 游戏/宣发锁定',
          avatar: sample('series4'),
          stripNativeOutfit: true,
          fixedTraits: [
            '冷银短发配耳侧编辫，左侧金属耳饰固定',
            '冷峻锐利眉形，琥珀色虹膜，高对比轮廓',
            '1:7.5 战斗高挑体型，肩甲比例恒定',
            '支持无缝切换轻甲/常服，脸部与发色锁死'
          ],
          palette: [
            { label: '发色', hex: '#C8D0DC' },
            { label: '瞳色', hex: '#D97706' },
            { label: '肤色', hex: '#E6D5C8' },
            { label: '唇色', hex: '#A96B6B' },
            { label: '主甲', hex: '#1F2430' },
            { label: '光效', hex: '#38BDF8' }
          ],
          groups: {
            fullBody: ['正面', '侧面', '背面', '斜前', '斜后'],
            face: ['正面', '侧颜', '45度', '俯视', '仰视'],
            expressions: ['通常', '冷笑', '战意', '警觉', '微怔', '克制', '凝思', '战损', '平静'],
            details: ['眼', '眉', '鼻', '口', '耳饰', '下颌', '肤质', '手套'],
            hair: ['刘海', '侧发', '后发', '编辫', '发流'],
            angles: ['正面', '右45°', '左45°', '右侧', '左侧', '后脑']
          },
          sampleImages: [sample('series4'), sample('series3')]
        },
        {
          id: 'char-qingyao',
          name: '清瑶 · 国风模特',
          subtitle: '角色档案 · 唐宋明汉服通用',
          avatar: sample('series1'),
          stripNativeOutfit: true,
          fixedTraits: [
            '乌黑长发适配高髻/垂鬟，额前细碎胎毛',
            '古典远山眉，杏眼含笑，温润珠唇',
            '匀称东方肩颈线条，适合宽袖襦裙垂坠',
            '自动剥离现代首饰与底衫，匹配朝代形制'
          ],
          palette: [
            { label: '发色', hex: '#18181A' },
            { label: '瞳色', hex: '#2F231E' },
            { label: '肤色', hex: '#F0DCC8' },
            { label: '唇色', hex: '#C25959' },
            { label: '底衫', hex: '#E8DFD5' },
            { label: '胭脂', hex: '#D98A82' }
          ],
          groups: {
            fullBody: ['正面', '侧面', '背面', '斜前', '斜后'],
            face: ['正面', '侧颜', '45度', '俯视', '仰视'],
            expressions: ['端庄', '浅笑', '垂眸', '回盼', '微羞', '凝神', '轻叹', '喜悦', '恬淡'],
            details: ['眼', '眉', '鼻', '口', '耳坠', '发际', '肤质', '纤手'],
            hair: ['前额', '鬓角', '发髻', '发尾', '发流'],
            angles: ['正面', '右45°', '左45°', '右侧', '左侧', '后脑']
          },
          sampleImages: [sample('series1'), sample('series0'), sample('series2')]
        }
      ],

      refs: {
        pose: [
          { id: 'ref-p1', name: '斜侧回眸站姿', body: '全身', action: '回眸', views: ['斜前', '正面', '侧面', '背面'], variants: ['素体白模', '深度图', '参考图'], thumb: sample('ref8'), prompt: 'standing three-quarter turn, looking back over shoulder, natural weight shift' },
          { id: 'ref-climb', name: '山脊攀登', body: '全身', action: '行走', views: ['侧面','斜前'], variants: ['素体白模','参考图'], thumb: sample('ref9'), prompt: '跨步登上山脊，屈膝向前' },
          { id: 'ref-p2', name: '山脊高机位仰望', body: '半身', action: '站立', views: ['斜前', '仰视', '侧面'], variants: ['素体白模', '深度图', '参考图'], thumb: sample('ref10'), prompt: 'low angle half-body pose, chin slightly raised toward sky, relaxed shoulders' },
          { id: 'ref-p3', name: '窗边倚桌坐姿', body: '半身', action: '坐姿', views: ['正面', '斜前', '侧面'], variants: ['素体白模', '参考图'], thumb: sample('series6'), prompt: 'seated beside window table, resting cheek gently on hand, calm posture' },
          { id: 'ref-p4', name: '山间迈步向前', body: '全身', action: '行走', views: ['正面', '斜前', '俯视', '背面'], variants: ['素体白模', '深度图', '参考图'], thumb: sample('take1'), prompt: 'mid-stride walking forward, coat hem swaying naturally, balanced arms' },
          { id: 'ref-p5', name: '标准 T-Pose 正面', body: '全身', action: '站立', views: ['正面', '侧面', '背面'], variants: ['素体白模', '深度图'], thumb: sample('ref11'), prompt: 'orthographic neutral T-pose, arms straight horizontal, symmetrical stance' },
          { id: 'ref-p6', name: '回廊执扇轻立', body: '全身', action: '站立', views: ['正面', '斜前', '背面'], variants: ['素体白模', '参考图'], thumb: sample('series0'), prompt: 'graceful upright posture holding silk fan near collarbone, gentle sway' }
        ],
        costume: [
          { id: 'ref-c1', name: '朱砂红户外机能冲锋衣', style: '写实', category: '现代穿搭', garment: '冲锋衣', color: '朱红', thumb: sample('ref4'), prompt: 'matte vermilion waterproof technical shell jacket with sealed zippers and storm hood' },
          { id: 'ref-ivory', name: '象牙白机能冲锋衣', style: '写实', category: '现代穿搭', garment: '冲锋衣', color: '米白', thumb: sample('ref5'), prompt: '象牙白防风面料，高领，黑色压胶拉链' },
          { id: 'ref-blue', name: '岩蓝机能冲锋衣', style: '写实', category: '现代穿搭', garment: '冲锋衣', color: '岩蓝', thumb: sample('ref6'), prompt: '岩蓝色冲锋衣，哑光表面' },
          { id: 'ref-c2', name: '盛唐朱砂齐胸襦裙', style: '国风', category: '中国历代·唐', garment: '齐胸襦裙', color: '朱红', thumb: sample('series0'), prompt: 'Tang dynasty high-waisted crimson silk ruqun dress with sheer embroidered pibo shawl' },
          { id: 'ref-c3', name: '黑色户外羽绒服', style: '写实', category: '现代穿搭', garment: '羽绒服', color: '黑色', thumb: sample('ref7'), prompt: '黑色蓬松羽绒服，立领连帽' },
          { id: 'ref-c4', name: '米白粗针织开衫', style: '写实', category: '现代穿搭', garment: '针织衫', color: '米白', thumb: sample('series6'), prompt: 'soft cream chunky knit cardigan layered over white cotton tee, warm tactile weave' },
          { id: 'ref-c5', name: '黑金轻甲战术战服', style: '赛博', category: '机能战甲', garment: '轻甲套装', color: '曜石黑', thumb: sample('series3'), prompt: 'sleek matte obsidian tactical bodysuit with brushed titanium shoulder plates and subtle cyan trim' },
          { id: 'ref-c6', name: '宋制素雅褙子长裙', style: '国风', category: '中国历代·宋', garment: '褙子', color: '月白', thumb: sample('series2'), prompt: 'Song dynasty pale celadon sheer beizi robe over pleated ivory silk skirt' }
        ],
        portrait: [
          { id: 'ref-s1', name: '山间薄雾清晨自然光', type: '外景环境', mood: '冷暖交错', thumb: sample('series8'), prompt: 'misty mountain overlook at golden dawn, crisp overcast rim light, shallow depth of field' },
          { id: 'ref-s2', name: '雨夜霓虹湿润街景', type: '外景环境', mood: '电影氛围', thumb: sample('series5'), prompt: 'rainy night urban street, wet reflections, soft amber and cyan bokeh lights' },
          { id: 'ref-s3', name: '木质书屋午后斜阳', type: '室内环境', mood: '暖调柔和', thumb: sample('series7'), prompt: 'quiet timber library beside tall window, warm afternoon sunlight beams and dust motes' },
          { id: 'ref-s4', name: '极简影棚中性灰背景', type: '影棚背景', mood: '商业干净', thumb: IMG.pose, prompt: 'clean studio cyclorama seamless neutral gray backdrop, softbox key light, zero clutter' }
        ]
      },

      cases: [
        {
          id: 'case-01', title: '窗边的侧影', model: 'GPT Image 1', source: 'X', status: '已上架',
          author: '@BeanieBlossom', sourceUrl: 'https://x.com/BeanieBlossom/status/2045411024489291957',
          category: '人像摄影', tags: ['暖阳书屋', '85mm定焦', '胶片颗粒', '侧颜特写'], cover: sample('series6'),
          promptOriginal: 'Warm afternoon sunlight through a wooden library window, portrait of a young woman resting her chin softly, natural film grain, 85mm lens',
          promptZh: '午后暖阳穿过木质书屋窗棂，少女轻托下巴的侧颜特写，自然胶片颗粒，85mm 定焦浅景深。',
          media: [
            { img: sample('series6'), label: '图 1 · 窗边特写', promptOverride: null },
            { img: sample('series7'), label: '图 2 · 远景延展', promptOverride: 'Pull camera back to medium shot showing bookshelves and sunlit oak desk' }
          ]
        },
        {
          id: 'case-02', title: '日出山脊 · 冲锋衣人像', model: 'Gemini 2.5 Image', source: 'AI 角色合成台', status: '已上架',
          author: '@StudioOwner', sourceUrl: '',
          category: '服装穿搭', tags: ['机能冲锋衣', '细雨薄雾', '户外时尚', '白模换装'], cover: sample('hero'),
          promptOriginal: 'Editorial outdoor portrait in mist and drizzle, vermilion shell jacket with fine rain droplets, cinematic overcast lighting',
          promptZh: '薄雾细雨中的户外时尚人像，朱红机能冲锋衣附着细密雨滴，电影感阴天散射光。',
          media: [{ img: sample('hero'), label: '图 1 · 主图', promptOverride: null }]
        },
        {
          id: 'case-03', title: '天光落入丝缎褶皱', model: 'Flux.1 Pro', source: 'OpenNana', status: '草稿',
          author: '@hakmgpt', sourceUrl: 'https://x.com/hakmgpt/status/2130184563087347898',
          category: '材质光影', tags: ['织物微距', '微距水珠', '丝缎褶皱', '棚拍柔光'], cover: IMG.fabric,
          promptOriginal: 'Macro textile photography of rain-kissed crimson technical silk, micro water beads, directional studio light',
          promptZh: '微距织物质感摄影，细雨附着朱红丝缎表面，微距水珠折射，定向柔光。',
          media: [{ img: IMG.fabric, label: '图 1 · 材质特写', promptOverride: null }]
        },
        {
          id: 'case-04', title: '雨幕霓虹电影感定妆', model: 'Gemini 2.5 Image', source: 'X', status: '已上架',
          author: '@CinePrompt', sourceUrl: 'https://x.com/CinePrompt/status/20499182312',
          category: '电影剧照', tags: ['雨夜霓虹', '宽银幕', '琥珀高光', '电影剧照'], cover: sample('series3'),
          promptOriginal: 'Anamorphic cinematic still in heavy rain, glowing amber highlights on damp coat, crisp skin texture',
          promptZh: '变形宽银幕雨夜电影剧照，琥珀高光映在湿润外套上，清晰肤质与雨丝。',
          media: [{ img: sample('series3'), label: '图 1 · 剧照', promptOverride: null }]
        },
        {
          id: 'case-05', title: '极简灰调动作白模参考', model: 'ComfyUI ControlNet', source: '手动录入', status: '已上架',
          author: '@StudioOwner', sourceUrl: '',
          category: '姿势参考', tags: ['素体白模', '中性影棚', '全身重心', '白模换装'], cover: IMG.pose,
          promptOriginal: 'Neutral studio lighting full body climbing stance, clean gray tone-on-tone apparel for silhouette clarity',
          promptZh: '中性棚拍全身攀登动作参考，统一浅灰服装凸显人体轮廓与重心线条。',
          media: [{ img: IMG.pose, label: '图 1 · 动作', promptOverride: null }]
        },
        {
          id: 'case-06', title: '晨雾高原轮廓剪影', model: 'GPT Image 1', source: 'X', status: '已下架',
          author: '@LensCraft', sourceUrl: 'https://x.com/LensCraft/status/20411882711',
          category: '人像摄影', tags: ['逆光发丝', '高原晨雾', '中画幅', '自然晨光'], cover: sample('take1'),
          promptOriginal: 'Golden hour mountain ridge portrait, cool mist below, backlit hair glow, Hasselblad medium format',
          promptZh: '金色时刻高原山脊人像，下方冷雾升腾，逆光发丝发光，中画幅质感。',
          media: [{ img: sample('take1'), label: '图 1 · 主图', promptOverride: null }]
        }
      ],

      purePrompts: [
        { id: 'pp-1', title: '32 格全维角色定妆表母词', category: '角色固化', model: 'Gemini 2.5 Image', text: 'Create a 32-panel orthographic character reference sheet on clean white grid: 5 full-body angles, 5 head angles, 9 expressions, 8 close-up facial/hand details, 5 hair views, 6 color swatches. Strictly preserve identical facial geometry and bone structure across all panels.' },
        { id: 'pp-2', title: '去影洗光平铺服装提取', category: '服装资产', model: 'GPT Image 1', text: 'Isolate the garment from the reference photo into a flat-lay studio product shot on pure neutral #F5F5F5 background, evenly diffused softbox light, remove human body and harsh shadows while keeping exact stitch and fabric grain.' },
        { id: 'pp-3', title: '白模防畸变换装约束段', category: '姿势白模', model: '通用多图', text: 'Reference image 1 (mannequin) defines pose, weight balance, head orientation axis, and framing only. Never render mannequin material, gray clay joints, or crosshair lines in the final photograph.' }
      ],

      studio: {
        title: '雾线 · 山脊晨光', mainId: 'ref-s1', charId: 'char-linwan', identity:null,
        costumeIds: ['ref-c1', 'ref-ivory'], poseIds: ['ref-p1', 'ref-climb', 'ref-p2'],
        poseVariant: '素体白模', poseView: '斜前', locks: {}, mainRole: '场景',
        model: 'Gemini 2.5 Image', stylePreset: '写实电影', expression: '自然重绘',
        ratio: '3:4', resolution: '2K',
        prompt: '清晨，山雾刚刚散开。风吹起林晚的碎发，第一束光擦过脸颊和衣领。保留冲锋衣的褶皱和细小水珠，远处的山脊有清晰的层次。'
      }
    },

    // ── DOMAIN 2: VIDEO (OpenCut / 剪映 Web + Storyboard Take Picker) ──────
    video: {
      assetsTab: 'camera', // camera | voice | audio
      worksCat: 'all',
      worksTag: 'all',
      worksTreeOpen: true,
      films: [
        {
          id: 'vid-01', title: '赛博女武神 · 30秒角色预告片', projectId: 'valkyrie',
          category: '宣发预告', ratio: '16:9 横屏', features: ['雨夜电影', '首尾帧衔接', '120BPM卡点', '克隆旁白'],
          cover: IMG.rain, duration: '00:24', resolution: '1920×1080', fps: 24,
          status: '剪辑中', updatedAt: '25 分钟前', mode: 'timeline', // storyboard | timeline
          activeShotId: 'sh-1', activeClipId: 'clip-1', playhead: 28,
          shots: [
            {
              id: 'sh-1', index: 1, title: '雨夜街角缓缓抬头', duration: '4.0s',
              startFrame: IMG.rain, chainPrev: false, camera: '缓慢推进 Dolly In',
              voice: '林晚 · 冷冽旁白', line: '雨水洗不掉这座城的记忆。',
              adoptedTake: 0,
              takes: [
                { id: 't1', label: 'Take A · 最稳', img: IMG.rain, score: '角色一致 98%' },
                { id: 't2', label: 'Take B · 镜头偏快', img: IMG.dawn, score: '角色一致 91%' },
                { id: 't3', label: 'Take C · 备选', img: IMG.ridge, score: '角色一致 88%' }
              ]
            },
            {
              id: 'sh-2', index: 2, title: '山脊晨雾回眸拔刃', duration: '5.0s',
              startFrame: IMG.ridge, chainPrev: true, camera: '半弧环绕 Orbit 45°',
              voice: '林晚 · 冷冽旁白', line: '但黎明之前，总要有人先醒来。',
              adoptedTake: 1,
              takes: [
                { id: 't1', label: 'Take A · 备选', img: IMG.dawn, score: '角色一致 90%' },
                { id: 't2', label: 'Take B · 最稳', img: IMG.ridge, score: '角色一致 97%' },
                { id: 't3', label: 'Take C · 过曝', img: IMG.light, score: '角色一致 84%' }
              ]
            },
            {
              id: 'sh-3', index: 3, title: '定妆全景与标题落版', duration: '4.5s',
              startFrame: IMG.dawn, chainPrev: true, camera: '慢拉升 Crane Up',
              voice: '无对白（音乐推高）', line: 'Valkyrie · 2026 春季实机公开',
              adoptedTake: 0,
              takes: [
                { id: 't1', label: 'Take A · 最稳', img: IMG.dawn, score: '角色一致 96%' },
                { id: 't2', label: 'Take B · 备选', img: IMG.rain, score: '角色一致 92%' },
                { id: 't3', label: 'Take C · 备选', img: IMG.pose, score: '角色一致 85%' }
              ]
            }
          ]
        },
        {
          id: 'vid-02', title: '盛唐齐胸襦裙 · 汉服转场短片', projectId: 'tang',
          category: '穿搭短片', ratio: '9:16 竖屏', features: ['国风转场', '齐胸襦裙', '丝缎音效'],
          cover: IMG.dawn, duration: '00:15', resolution: '1080×1920', fps: 30,
          status: '已成片', updatedAt: '昨天', mode: 'storyboard',
          activeShotId: 'sh-t1', activeClipId: 'clip-1', playhead: 12,
          shots: [
            {
              id: 'sh-t1', index: 1, title: '回廊推门光影转场', duration: '5.0s',
              startFrame: IMG.light, chainPrev: false, camera: '平滑横移 Truck Right',
              voice: '清瑶 · 温润女声', line: '一袭朱砂裙，半卷长安月。',
              adoptedTake: 0,
              takes: [
                { id: 't1', label: 'Take A · 最稳', img: IMG.light, score: '角色一致 97%' },
                { id: 't2', label: 'Take B · 备选', img: IMG.dawn, score: '角色一致 93%' },
                { id: 't3', label: 'Take C · 备选', img: IMG.fabric, score: '角色一致 89%' }
              ]
            }
          ]
        },
        {
          id: 'vid-03', title: '产品发布 15 秒功能演示', projectId: 'saas',
          category: '产品演示', ratio: '16:9 横屏', features: ['60fps丝滑', '极简解说', '科技演示'],
          cover: IMG.light, duration: '00:15', resolution: '1920×1080', fps: 60,
          status: '分镜中', updatedAt: '3 天前', mode: 'storyboard',
          activeShotId: 'sh-s1', activeClipId: 'clip-1', playhead: 0,
          shots: [
            {
              id: 'sh-s1', index: 1, title: '界面缩放开场', duration: '4.0s',
              startFrame: IMG.board, chainPrev: false, camera: '固定缓推 Zoom In',
              voice: '沉稳解说男声', line: '从风格规范到页面代码，一步到位。',
              adoptedTake: 0,
              takes: [
                { id: 't1', label: 'Take A · 最稳', img: IMG.board, score: '画面稳定 99%' },
                { id: 't2', label: 'Take B · 备选', img: IMG.mark, score: '画面稳定 94%' },
                { id: 't3', label: 'Take C · 备选', img: IMG.light, score: '画面稳定 90%' }
              ]
            }
          ]
        }
      ],
      assets: {
        camera: [
          { id: 'cam-1', name: '缓慢推进 Dolly In', spec: '焦段 50mm · 匀速前推 15%', motion: '适合情绪特写与开场' },
          { id: 'cam-2', name: '半弧环绕 Orbit 45°', spec: '半径恒定 · 人物居中心', motion: '适合服装/角色定妆展示' },
          { id: 'cam-3', name: '平滑横移 Truck Right', spec: '三轴稳像 · 前景遮挡转场', motion: '适合古建回廊与街景' },
          { id: 'cam-4', name: '慢拉升 Crane Up', spec: '收尾大景 · 抬头留标题区', motion: '适合预告片落版' }
        ],
        voice: [
          { id: 'voc-1', name: '林晚 · 冷冽旁白', spec: '克隆音色 · 语速 0.95x', motion: '电影预告 / 情绪独白' },
          { id: 'voc-2', name: '清瑶 · 温润女声', spec: '克隆音色 · 语速 0.90x', motion: '国风剧情 / 文案朗读' },
          { id: 'voc-3', name: '沉稳解说男声', spec: '标准棚录 · 语速 1.05x', motion: '产品发布 / 科技演示' }
        ],
        audio: [
          { id: 'aud-1', name: 'Rain & Synth Pulse 120BPM', spec: 'BGM · 01:30 · 含节拍点', motion: '自动卡点吸附就绪' },
          { id: 'aud-2', name: 'Kodak 2383 冷暖电影 LUT', spec: '3D LUT (.cube)', motion: '暗部青蓝 / 肤色暖润' },
          { id: 'aud-3', name: '绸缎拂风与玉佩轻响', spec: 'SFX 包 · 12 轨无损 WAV', motion: '国风转场音效' }
        ]
      }
    },

    // ── DOMAIN 3: PPT (Word / PowerPoint / Presenton) ──────────────────────
    ppt: {
      tplTab: 'official', // official | custom
      worksCat: 'all',
      worksTag: 'all',
      worksTreeOpen: true,
      masters: [
        {
          id: 'm-momentum', scope: 'official', name: 'Momentum 商务汇报', category: '汇报复盘',
          bg: '#FFFFFF', surface: '#F4F6FA', ink: '#111827', accent: '#2857EB',
          font: 'PingFang SC / Inter', layouts: ['封面', '目录', '双栏图文', 'KPI 数据', '结语']
        },
        {
          id: 'm-swiss', scope: 'official', name: 'Swiss 瑞士网格', category: '设计提案',
          bg: '#F3F2EE', surface: '#E7E5DE', ink: '#111111', accent: '#E5481F',
          font: 'Helvetica Neue / 思源黑体', layouts: ['大字封面', '网格目录', '三列色块', '图表剖析', '极简致谢']
        },
        {
          id: 'm-valkyrie', scope: 'official', name: 'Obsidian 暗夜宣发', category: '游戏宣发',
          bg: '#12151E', surface: '#1B2030', ink: '#F9FAFB', accent: '#60A5FA',
          font: 'Inter / PingFang SC', layouts: ['海报封面', '世界观', '角色设定', '里程碑', '上线预告']
        },
        {
          id: 'm-executive', scope: 'official', name: 'Executive 战略方案', category: '高层决策',
          bg: '#FAFAF8', surface: '#EFECE6', ink: '#1C1917', accent: '#0F766E',
          font: 'Georgia / 思源宋体', layouts: ['典雅封面', '核心结论', '对比矩阵', '财务测算', '行动清单']
        },
        {
          id: 'm-custom-1', scope: 'custom', name: '2026 企业品牌母版.pptx', category: '自上传母版',
          bg: '#FFFFFF', surface: '#EEF2FF', ink: '#0F172A', accent: '#4F46E5',
          font: 'HarmonyOS Sans', layouts: ['品牌封面', '议程', '图文并排', '数据大盘', '封底']
        }
      ],
      decks: [
        {
          id: 'deck-01', title: '2026 Q2 赛博女武神宣发结案汇报', projectId: 'valkyrie',
          category: '宣发结案', features: ['暗夜视觉', '含KPI大盘', '角色定妆'],
          masterId: 'm-valkyrie', status: '定稿', updatedAt: '30 分钟前', activeSlide: 0,
          slides: [
            { layout: '封面', title: '赛博女武神 · 春季宣发方案', subtitle: '全视觉一致性资产与节点排期 · 2026 Q2', bullets: [], metrics: [], image: IMG.rain, notes: '开场明确本次宣发统一采用 32 格角色卡，确保图、视频、3D 零走样。' },
            { layout: 'KPI 数据', title: '核心投放目标与产能提升', subtitle: '固定角色资产复用后的实测对比', bullets: ['单套角色定妆图制作周期由 3 天降至 20 分钟', '跨镜头换装与角度一致率达到 96%'], metrics: [{ v: '96%', k: '视觉一致率' }, { v: '6.4×', k: '出图效率提升' }, { v: '24 组', k: '首月定稿套图' }], image: '', notes: '重点强调拒绝抽卡带来的返工成本下降。' },
            { layout: '双栏图文', title: '核心视觉规范与场景落地', subtitle: '从定妆照到 30 秒实机预告的无缝衔接', bullets: ['32 格角色卡锁定五官与发流', '白模动作库统一构图与透视', '首尾帧锚点直推视频分镜'], metrics: [], image: IMG.ridge, notes: '右侧直接复用图像成品作为主视觉。' },
            { layout: '结语', title: '下阶段交付节点', subtitle: '4 月 20 日全平台素材包归档 · 感谢审阅', bullets: ['完成 3 套皮肤定妆图', '输出 30 秒横竖屏成片', '同步 Unity 角色资源包'], metrics: [], image: '', notes: 'Q&A 环节。' }
          ]
        },
        {
          id: 'deck-02', title: 'AI 商业工作台产品方案介绍', projectId: 'saas',
          category: '产品方案', features: ['商务蓝白', '含KPI大盘', '架构说明'],
          masterId: 'm-momentum', status: '编辑中', updatedAt: '2 小时前', activeSlide: 0,
          slides: [
            { layout: '封面', title: '拒绝抽卡的 AI 生产工作台', subtitle: '五大专业创作域与标准化资产沉淀', bullets: [], metrics: [], image: '', notes: '产品总览封面。' },
            { layout: 'KPI 数据', title: '按业务域独立沉淀的价值', subtitle: '每个场景拥有最贴合业务的素材结构', bullets: ['图像：32格角色 + 三类参考库', '视频：多 Take 分镜 + 剪辑时间轴', 'PPT：真实母版约束，零排版溢出'], metrics: [{ v: '5 域', k: '独立资产体系' }, { v: '100%', k: '原生 PPTX 可编辑' }, { v: 'MCP', k: '外部 AI 直连' }], image: '', notes: '说明不搞大而全杂烩库的原因。' }
          ]
        },
        {
          id: 'deck-03', title: '盛唐国风视觉提案 · 瑞士版式', projectId: 'tang',
          category: '视觉提案', features: ['瑞士网格', '双栏图文', '朝代色卡'],
          masterId: 'm-swiss', status: '定稿', updatedAt: '昨天', activeSlide: 0,
          slides: [
            { layout: '封面', title: '盛唐织锦 · 当代视觉叙事', subtitle: '齐胸襦裙系列造型规划与色卡定义', bullets: [], metrics: [], image: IMG.dawn, notes: '国风配色与瑞士克制网格的结合。' },
            { layout: '双栏图文', title: '朝代形制与色彩锚点', subtitle: '朱砂、月白与织金的三色体系', bullets: ['主色调：盛唐朱砂红 #B93A2B', '辅色调：月白素绫 #EDE6DC', '织物材质：真丝暗纹与薄纱披帛'], metrics: [], image: IMG.fabric, notes: '核对织物细节。' }
          ]
        }
      ]
    },

    // ── DOMAIN 4: UI (OpenDesign benchmark: Home + Design Systems + Skills) ─
    ui: {
      dsTab: 'mine', // mine | official
      activeSystemId: 'ds-stripe',
      skillCat: '全部',
      worksCat: 'all',
      worksTag: 'all',
      worksTreeOpen: true,
      composerSystemId: 'ds-stripe',
      composerKind: '官网落地页',
      systems: [
        {
          id: 'ds-stripe', scope: 'mine', name: 'Stripe Financial', url: 'stripe.com',
          tagline: '高信任金融级清透网格与锐利排印体系',
          identity: '以纯白画布、冷灰细边框与饱和靛蓝主操作构成的现代开发者与金融产品界面规范，强调整齐的数据层级与克制的动效反馈。',
          glyph: 'S', bg: '#635BFF', fg: '#FFFFFF', published: true,
          fonts: { display: 'sohne-var', body: 'Inter' },
          radius: '8px / 12px',
          palette: [
            { name: 'Primary', hex: '#635BFF' },
            { name: 'Ink', hex: '#0A2540' },
            { name: 'Muted', hex: '#425466' },
            { name: 'Surface', hex: '#F6F9FC' },
            { name: 'Border', hex: '#E3E8EE' }
          ],
          designMd: '# DESIGN.md · Stripe Financial\n\n## Core Principles\n- Canvas: #FFFFFF, Sidebar/Subtle: #F6F9FC\n- Primary CTA: #635BFF (radius 8px, weight 600)\n- Typography: sohne-var Display 700, tracking -0.025em\n- Borders: 1px solid #E3E8EE, zero heavy drop shadows\n- Components: Content-width buttons, tabular numeric KPIs',
          tokensCss: ':root {\n  --brand: #635BFF;\n  --ink: #0A2540;\n  --surface: #F6F9FC;\n  --border: #E3E8EE;\n  --radius: 8px;\n}'
        },
        {
          id: 'ds-linear', scope: 'mine', name: 'Linear Precision', url: 'linear.app',
          tagline: '极简高密度生产力工具暗/亮双态规范',
          identity: '面向高频专业工具的低噪点高对比设计系统，极窄 1px 描边、键盘优先交互与克制单点高亮，让用户注意力始终留在核心画布。',
          glyph: 'L', bg: '#111318', fg: '#FFFFFF', published: true,
          fonts: { display: 'Inter', body: 'Inter' },
          radius: '6px / 10px',
          palette: [
            { name: 'Accent', hex: '#5E6AD2' },
            { name: 'Canvas', hex: '#0F1116' },
            { name: 'Surface', hex: '#171A22' },
            { name: 'Ink', hex: '#F3F4F6' },
            { name: 'Border', hex: '#262B38' }
          ],
          designMd: '# DESIGN.md · Linear Precision\n\n## Core Principles\n- Ultra-low chrome, 1px hairline separation\n- Keyboard shortcuts visible in secondary muted pill\n- Single accent #5E6AD2 reserved for active focus and primary submit',
          tokensCss: ':root {\n  --brand: #5E6AD2;\n  --bg: #0F1116;\n  --surface: #171A22;\n  --border: #262B38;\n}'
        },
        {
          id: 'ds-swiss', scope: 'official', name: 'Swiss International', url: 'swiss-grid.design',
          tagline: '瑞士国际主义粗黑排印与高对比原色块',
          identity: '源自瑞士平面网格传统，理性留白、粗体无衬线大标题与纯平红黄蓝信号色块，适合品牌专题站、展览页与作品集。',
          glyph: 'SW', bg: '#E5481F', fg: '#FFFFFF', published: true,
          fonts: { display: 'Helvetica Neue', body: 'Helvetica Neue' },
          radius: '0px / 2px',
          palette: [
            { name: 'Signal Orange', hex: '#E5481F' },
            { name: 'Swiss Blue', hex: '#0066FF' },
            { name: 'Key Yellow', hex: '#F5D90A' },
            { name: 'Paper', hex: '#F3F2EE' },
            { name: 'Ink', hex: '#111111' }
          ],
          designMd: '# DESIGN.md · Swiss International\n\n## Core Principles\n- Strict 12-column baseline grid, 0px–2px hard edges\n- Heavy uppercase metadata headers paired with oversized display titles',
          tokensCss: ':root {\n  --brand: #E5481F;\n  --blue: #0066FF;\n  --paper: #F3F2EE;\n  --ink: #111111;\n}'
        },
        {
          id: 'ds-nike', scope: 'official', name: 'Nike Editorial', url: 'nike.com',
          tagline: '大幅视觉海报、极黑按键与干净商品网格',
          identity: '以满屏高质感摄影为主角，黑白极简控件退居二线，强调强烈的节奏感与零干扰转化路径。',
          glyph: 'N', bg: '#111111', fg: '#FFFFFF', published: true,
          fonts: { display: 'Futura / Inter', body: 'Helvetica Neue' },
          radius: '999px / 8px',
          palette: [
            { name: 'Jet', hex: '#111111' },
            { name: 'Canvas', hex: '#FFFFFF' },
            { name: 'Soft', hex: '#F5F5F5' },
            { name: 'Alert', hex: '#D43F21' },
            { name: 'Muted', hex: '#707072' }
          ],
          designMd: '# DESIGN.md · Nike Editorial\n\n## Core Principles\n- Full-bleed photography with pill #111111 CTA buttons\n- Generous 32px–48px vertical section cadence',
          tokensCss: ':root {\n  --brand: #111111;\n  --bg: #FFFFFF;\n  --soft: #F5F5F5;\n}'
        }
      ],
      projects: [
        {
          id: 'uip-1', title: 'Creator Cloud 官网落地页', projectId: 'saas', systemId: 'ds-stripe',
          kind: '官网落地页', features: ['金融级清透', '响应式双端', '含定价区'], updatedAt: '18 分钟前', previewMode: 'preview', device: 'desktop',
          headline: '用统一风格规范驱动每一页产品界面',
          subline: '从竞品网址提取 DESIGN.md 与 Token，直接生成可交付的 React / HTML 页面。',
          messages: [
            { role: 'user', text: '按 Stripe Financial 风格生成产品官网首屏、三列能力区和定价区。' },
            { role: 'ai', text: '已按 Stripe Financial 的 `sohne-var` 字阶与 `#635BFF` 主色生成首屏与三列栅格，所有按钮已锁定内容定宽。' }
          ]
        },
        {
          id: 'uip-2', title: '女武神赛季专题站 · 瑞士网格版', projectId: 'valkyrie', systemId: 'ds-swiss',
          kind: '官网落地页', features: ['瑞士网格', '粗黑排印', '游戏宣发'], updatedAt: '3 小时前', previewMode: 'preview', device: 'desktop',
          headline: 'VALKYRIE · 2026 SPRING',
          subline: '高对比瑞士粗黑网格专题页，突出角色定妆照与预约转化。',
          messages: [
            { role: 'user', text: '用 Swiss International 风格做一版新游春季预约专题页。' },
            { role: 'ai', text: '已应用硬边网格、瑞士蓝/信号橙色块与大号标题排版，可随时切换移动端或导出代码。' }
          ]
        },
        {
          id: 'uip-3', title: '内部数据工作台（Linear 规范）', projectId: 'saas', systemId: 'ds-linear',
          kind: 'SaaS 控制台', features: ['暗色高密度', '1px描边', '键盘优先'], updatedAt: '昨天', previewMode: 'preview', device: 'desktop',
          headline: '低噪点多租户运营控制台',
          subline: '左导航 + 单行筛选栏 + 紧凑指标条，支持亮暗双态无缝切换。',
          messages: [
            { role: 'user', text: '套用 Linear Precision 风格搭建运营工作台主壳与列表页。' },
            { role: 'ai', text: '已完成 1px 描边表格与单行筛选栏，零多余徽章。' }
          ]
        }
      ],
      skills: [
        { id: 'sk-1', code: 'BE', name: 'brand-extract', cat: '风格提取', desc: '从任意网址或截图反推完整色板、字体、圆角与 DESIGN.md', cmd: 'npx @creator-studio/skills add brand-extract' },
        { id: 'sk-2', code: 'DS', name: 'design-system-lock', cat: '风格提取', desc: '强制外部 AI 编码助手严格引用 tokens.css，杜绝手写杂色', cmd: 'npx @creator-studio/skills add design-system-lock' },
        { id: 'sk-3', code: 'SW', name: 'swiss-grid-editorial', cat: '网页排版', desc: '瑞士国际主义网格与粗黑标题排版规范，适合专题与作品集', cmd: 'npx @creator-studio/skills add swiss-grid-editorial' },
        { id: 'sk-4', code: 'SA', name: 'saas-console-clean', cat: '后台界面', desc: 'Linear / Stripe 风格高密度后台壳层、列表与分页规范', cmd: 'npx @creator-studio/skills add saas-console-clean' },
        { id: 'sk-5', code: 'AH', name: 'apple-hig-motion', cat: '交互规范', desc: '桌面与移动端极简克制微交互与无障碍焦距检查清单', cmd: 'npx @creator-studio/skills add apple-hig-motion' },
        { id: 'sk-6', code: 'CP', name: 'zero-clutter-copy', cat: '界面文案', desc: '自动清除免责墙、废话副标题与过长按钮文案，保持产品克制感', cmd: 'npx @creator-studio/skills add zero-clutter-copy' }
      ]
    },

    // ── DOMAIN 5: GAME (Tripo Studio × Meshy) ──────────────────────────────
    game: {
      worksFilter: 'all', // all | 3d | vfx | pixel
      worksCat: 'all',
      worksTag: 'all',
      worksTreeOpen: true,
      specsTab: 'engines', // engines | materials | vfx
      assets: [
        {
          id: 'gm-1', kind: '3d', title: '女武神主战角色模型', projectId: 'valkyrie',
          category: '3D 角色', features: ['Humanoid绑骨', '四边面≤30k', '4K PBR', 'Unity URP'],
          cover: IMG.pose, engine: 'Unity URP', polyCount: 28400, maxPoly: 35000,
          rigged: true, pbr: '4K PBR (ORM)', viewMode: 'pbr', yaw: 24, status: '可入引擎', updatedAt: '40 分钟前',
          checks: ['四边面重拓扑通过', 'Humanoid 65 根骨骼自动绑定', 'UV 利用率 88% · 无重叠']
        },
        {
          id: 'gm-2', kind: 'vfx', title: '霓虹弧光斩击 4×4 序列帧', projectId: 'valkyrie',
          category: 'VFX 特效', features: ['Alpha透明通道', '4×4序列帧', '24fps循环', 'Unity URP'],
          cover: IMG.rain, engine: 'Unity URP', polyCount: 0, maxPoly: 0,
          rigged: false, pbr: 'Alpha PNG · 2048×2048', viewMode: 'vfx', yaw: 0, status: '可入引擎', updatedAt: '2 小时前',
          vfxGrid: '4×4 (16 帧 · 24fps)',
          checks: ['Alpha 透明通道干净无黑边', '无缝循环首尾帧一致', '已附 Shader 粒子参数']
        },
        {
          id: 'gm-3', kind: 'pixel', title: '赛博像素主角 8 帧跑动图集', projectId: 'drafts',
          category: '2D 像素', features: ['16色调色板', '64×64网格', '8帧循环', 'Godot 4'],
          cover: IMG.ridge, engine: 'Godot 4', polyCount: 0, maxPoly: 0,
          rigged: false, pbr: '64×64 · 16色索引', viewMode: 'pixel', yaw: 0, status: '草稿', updatedAt: '昨天',
          pixelSize: '64×64px · 8 Frames',
          checks: ['严格锁定 16 色调色板', '脚底锚点对齐零抖动', '已生成 JSON 帧索引']
        },
        {
          id: 'gm-4', kind: '3d', title: '盛唐朱漆宫灯道具模型', projectId: 'tang',
          category: '3D 道具', features: ['国风道具', '四边面≤15k', 'Nanite就绪', 'UE5 Nanite'],
          cover: IMG.dawn, engine: 'UE5 Nanite', polyCount: 12600, maxPoly: 20000,
          rigged: false, pbr: '2K PBR (Base/N/R/M)', viewMode: 'pbr', yaw: -18, status: '可入引擎', updatedAt: '3 天前',
          checks: ['底面枢轴归零 (0,0,0)', 'LOD0 / LOD1 自动生成', '法线方向全检通过']
        }
      ],
      specs: {
        engines: [
          { id: 'eng-unity', name: 'Unity URP 移动端/PC 规范', budget: '角色 ≤ 35k 面 · 道具 ≤ 15k 面', rig: 'Humanoid 标准骨骼 · Z-Forward', textures: 'Albedo + Normal + MetallicSmoothness (2K/4K)' },
          { id: 'eng-ue5', name: 'Unreal Engine 5 规范', budget: '角色 ≤ 65k 面 · 场景支持 Nanite', rig: 'UE5 Manny/Quinn 骨架映射', textures: 'BaseColor + Normal + ORM 通道合并' },
          { id: 'eng-godot', name: 'Godot 4 轻量独立规范', budget: '3D ≤ 15k 面 · 2D 整数像素网格', rig: 'glTF 2.0 (.glb) 原生导入', textures: '16/32 色索引色板 + SpriteFrames JSON' }
        ],
        materials: [
          { id: 'mat-1', name: '哑光碳纤维战术甲', meta: '4K Seamless · Roughness 0.42', thumb: IMG.board },
          { id: 'mat-2', name: '盛唐朱漆描金木纹', meta: '4K Seamless · Metallic 0.18', thumb: IMG.fabric },
          { id: 'mat-3', name: '雨湿玄武岩路面', meta: '4K Seamless · Wetness Mask', thumb: IMG.rain }
        ],
        vfx: [
          { id: 'vfx-1', name: 'Perlin 火焰扰动噪声', meta: '1024×1024 Tileable Grayscale', thumb: IMG.light },
          { id: 'vfx-2', name: '刀光拖尾梯度遮罩', meta: '512×512 Linear Alpha', thumb: IMG.pose },
          { id: 'vfx-3', name: '复古 16 色赛博像素板', meta: '.aseprite / .gpl 色板文件', thumb: IMG.mark }
        ]
      }
    },

    // ── STANDALONE DECOUPLED CMS (Self-contained, zero links from studios) ─
    cms: {
      channel: 'wechat', // wechat | xhs | douyin
      statusFilter: 'all',
      wechatTheme: 'minimal', // minimal | navy | editorial
      activePostId: 'post-1',
      posts: [
        {
          id: 'post-1', channel: 'wechat', title: '实测：用 32 格定妆卡解决 AI 换装崩脸问题',
          author: '创作实验室', status: '草稿', updatedAt: '15 分钟前',
          cover: IMG.dawn,
          tags: ['AI 视觉', '工作流', '实操记录'],
          body: '过去用单张大头照做 AI 换装，一换侧面或动作就容易变脸。\n\n这次我们把人物提前沉淀为 32 格全维定妆卡，包含全身五面、脸部五角度、九种表情和局部细节，并剥离原图服装。\n\n实际合成时，只需要按照动作白模的角度自动匹配对应切片，再叠加服装平铺参考图，一次即可稳定输出整组连贯套图。'
        },
        {
          id: 'post-2', channel: 'xhs', title: '盛唐齐胸襦裙 4 张成组写真｜零抽卡心得',
          author: '国风视觉志', status: '待发布', updatedAt: '2 小时前',
          cover: IMG.fabric,
          tags: ['国风摄影', '唐装', 'AI生图技巧'],
          body: '整理了一套盛唐朱砂色齐胸襦裙的搭配思路：\n1. 先固定模特面部与发髻细节\n2. 统一选取 4 个回廊站姿与坐姿白模\n3. 保持同一组自然光影参考\n\n成片色调和人物脸型非常稳定，直接做封面和内页图几乎不用返工。'
        },
        {
          id: 'post-3', channel: 'douyin', title: '30 秒赛博预告片幕后：首尾帧怎么接才不跳戏',
          author: '影像笔记', status: '已发布', updatedAt: '昨天',
          cover: IMG.rain,
          tags: ['AI视频', '分镜剪辑', '运镜'],
          body: '口播脚本：\n00:00-00:05 很多同学做 AI 短片最头疼镜头一剪就换人。\n00:05-00:18 关键就两步：上一镜的尾帧直接锁成下一镜的首帧，每个镜头出 3 条候选挑最稳的一条进时间轴。\n00:18-00:30 最后配好克隆旁白和节拍点，一条顺滑的 30 秒短片就出来了。'
        }
      ],
      mediaPool: [
        { id: 'cm-1', name: '晨雾封面.png', img: IMG.dawn },
        { id: 'cm-2', name: '雨夜配图.png', img: IMG.rain },
        { id: 'cm-3', name: '山脊竖图.png', img: IMG.ridge },
        { id: 'cm-4', name: '织锦特写.png', img: IMG.fabric },
        { id: 'cm-5', name: '书屋午后.png', img: IMG.light }
      ]
    },

    // ── SETTINGS & MCP ─────────────────────────────────────────────────────
    settings: {
      tab: 'mcp', // mcp | models | drive | dicts
      tokens: [
        { id: 'tok-1', name: 'Antigravity 本机接入', scope: '只读 + 零费用本地工具 + 待审提案', lastUsed: '3 分钟前', active: true },
        { id: 'tok-2', name: 'Claude Code Unity 同步', scope: '游戏资产拉取 + UI 风格读取', lastUsed: '2 小时前', active: true }
      ],
      models: [
        { id: 'mod-1', domain: '图像合成', provider: 'Google Gemini', modelId: 'gemini-2.5-flash-image', mode: '工作区托管', status: '已连接' },
        { id: 'mod-2', domain: '图像合成', provider: 'OpenAI', modelId: 'gpt-image-1', mode: '个人密钥', status: '已连接' },
        { id: 'mod-3', domain: '图像/白模', provider: '本机 ComfyUI', modelId: 'Flux.1 + ControlNet Depth', mode: 'http://127.0.0.1:8188', status: '已连接' },
        { id: 'mod-4', domain: '视频生成', provider: 'Google Veo', modelId: 'veo-3.1', mode: '工作区托管', status: '已连接' },
        { id: 'mod-5', domain: '3D 建模', provider: 'Tripo / Hunyuan3D', modelId: 'tripo-v2.5-quad', mode: '个人密钥', status: '待配置' }
      ],
      driveAutoSync: true,
      driveConnected: true
    }
  };

  // Frame Set deterministic reference ordering & prompt composer (characterPrompt.ts faithful port)
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function matchProject(item) {
    if (state.projectFilter === 'all') return true;
    return item.projectId === state.projectFilter;
  }

  function projectName(pid) {
    var p = state.projects.find(function (x) { return x.id === pid; });
    return p ? p.name : '自由草稿箱';
  }

  window.CS.IMG = IMG;
  window.CS.state = state;

  window.CS.esc = esc;
  window.CS.matchProject = matchProject;
  window.CS.projectName = projectName;
})();
