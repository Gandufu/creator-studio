# Creator Studio

首期只交付图像生成。创作者在 **AI创作台** 查看记录或新建照片，在 **人像颜值库、动作姿势库、服装穿搭库** 选材，在 **成品组图库** 管理通过的作品和导入的参考图。

[产品需求](specs/00-overview/01-product-vision.md) · [页面与原型](specs/00-overview/02-information-architecture.md) · [开发顺序](specs/03-implementation/roadmap.md) · [验收清单](specs/03-implementation/acceptance-checklist.md)

![首期图像创作架构](specs/00-overview/product-architecture.svg)

## 运行原型

```bash
python3 -m http.server 4409 --bind 127.0.0.1 --directory prototype
```

打开 [AI创作台](http://localhost:4409/?route=img-studio&work=recent&theme=dark) 或 [直接体验三组六张](http://localhost:4409/?route=img-studio&work=create&sample=three-sets&theme=dark)。[原型说明](prototype/README.md)列出示例、截图与本地保存范围。

仓库可运行部分是静态交互原型。AI 示例使用预制样片或参考拼图，数据留在浏览器。正式服务、可计费生图与生产迁移尚未交付。其他原型页面不构成首期开发任务。

## 工程入口

技术框架沿用 TypeScript、React 19、Vite 6、Python 3.12、FastAPI、SQLAlchemy 2、Alembic 和 PostgreSQL 17。保留 `APP_MODE=local|server`、流式 CAS 和 PG 任务队列。

1. [仓库约定](AGENTS.md)与[架构决策](specs/01-architecture/01-system-architecture.md)
2. [素材](specs/02-modules/01-image-materials.md)、[照片创作](specs/02-modules/03-creative-studio.md)、[组图与提示词](specs/02-modules/03-image-series.md)、[记录与图库](specs/02-modules/02-image-review.md)
3. [表结构与验证](specs/01-architecture/03-database-schema.md)、[接口与队列](specs/01-architecture/04-api-and-worker-contracts.md)、[设计规范](specs/DESIGN.md)
4. [工程目录](specs/01-architecture/02-monorepo-and-coding-standards.md)、[实施任务](specs/03-implementation/gpt-execution-guide.md)、[延期范围](specs/03-implementation/deferred.md)
