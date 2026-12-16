# Creator Studio v5.0（平行双模跨模态 AI 创作与资产平台）

> **自由即兴创作 × 项目规范交付双模并行。** 本仓库采用 **Spec 驱动架构（Spec-Driven Development）**，完整沉淀了 v5.0 产品方案、设计系统（`DESIGN.md`）、PostgreSQL 数据总线与 MCP v3 协议规范，以及零构建直开的全功能联动高保真交互原型。

## 核心架构亮点

- **平行双模上下文总线**：左侧一级平行导航 + 顶栏 `[⚡ 自由草稿箱 (01_Quick_Drafts) ⇄ 📁 项目空间]` 切换器 + Google Drive 实时物理目录树胶囊；
- **四大自由创作场景**：
  1. **图像合成**（WeShop 4 结构化卡槽 + Lovart 无限画布 / 卷帘对比 / 保留蒙版 + 3D T-Pose 三视图）；
  2. **视频生成与剪辑**（`✨ AI 视频生成`：首尾帧 / Ingredients 多参考主体锁 / 文生 / 延展与编辑 / 运镜与原生音频 / 分镜池 ⇄ `✂️ 多轨剪辑 NLE`：Descript 文本删气口 / Beat-Snap 节拍吸附 / Whisper 字幕）；
  3. **文档与排版**（一份 `DocAST v1` 块文档实时编译 6 端：Word / 原生可编辑 PPT / 动态公式 Excel / 响应式 HTML / 微信公众号内联手机预览 + 一键复制富文本 / 小红书 3:4 套图切片）；
  4. **游戏 3D 与特效**（3D 建模与 Headless Blender 四边面重拓扑/4K PBR/Humanoid 绑骨 + Alpha VFX 序列帧与 Shader + 2D 像素骨骼 + 3D 布光预演）；
- **统一资料空间 × Google Drive × 双通道本地下载**：Playbook 版本堆叠网格、Frame Set 分面与版权状态机、多模态在线 Inspector（360° 3D / Alpha VFX / 6 端文档 / 视频 / 图像血缘图）、单文件多格式直下与批量 `.zip` 打包；
- **MCP v3 & Skills 开放中心**：Stdio / Streamable HTTP 配置、3 类实时 Resources（含 `data-studio-node-id` 画布选区桥）、Tier 0–3 分级权限与预算闸门、10 个全链路读写 Tools 调试台，以及 4 套官方标准化 `SKILL.md` 技能包。

## 目录结构

```text
creator-studio/
├── AGENTS.md                   # v5.0 工程与安全总宪章
├── .agents/                    # 项目专属治理规则（rules/）与领域技能（skills/）
├── specs/                      # 唯一产品、设计系统、数据与 MCP 契约事实源
│   ├── DESIGN.md               # 双主题 Design Tokens、四级容器与 data-studio-node-id 规范
│   ├── 00-overview/            # 产品全景、平行双模 IA 与四层架构图
│   ├── 01-design-system/       # 视觉基础、布局网格、组件与反模式清零规范
│   ├── 02-modules/             # 项目管理 / 资料空间 / 4 大创作台 / MCP v3 / Drive / 治理
│   ├── 03-implementation/      # 6 阶段生产级全栈实施路线图与验收门禁
│   └── contracts/              # design-tokens.json 机器可读设计令牌
└── prototype/                  # 零构建全功能联动高保真交互原型（Dark + Light 双主题）
```

## 快速体验交互原型

- **方式一（直接打开）**：用 Chrome / Safari 直接打开 [prototype/index.html](prototype/index.html)（零外部构建依赖，离线全功能可用）。
- **方式二（本地静态服务）**：
  ```bash
  python3 -m http.server 4399 --bind 127.0.0.1 -d prototype
  ```
  浏览器访问 `http://127.0.0.1:4399/`。
