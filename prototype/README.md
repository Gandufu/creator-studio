# Creator Studio 交互原型

在仓库根目录运行 `python3 -m http.server 4409 --bind 127.0.0.1 --directory prototype`。草稿、导入图与评论保存在当前浏览器，使用同一地址恢复。示例链接会载入示例搭配。[MCP 与设置](http://localhost:4409/?route=settings&theme=dark)展示接入和存储配置。正式版首期必须打通外部 AI 调用和 Google Drive 自动存储，详见[首期需求](../specs/00-overview/01-product-vision.md)。

## AI创作台

[AI创作台](http://localhost:4409/?route=img-studio&work=recent&theme=dark)默认打开[创作记录](docs/creation-records.jpg)。人工和 AI 样例共用列表，按来源、状态、素材编号、提示词或评论查找。点「查看」逐张[核对图片与提示词](docs/creation-review.jpg)，用方向键切换照片。评论按张保存。取消审核可以恢复，通过后才进入[成品组图库](http://localhost:4409/?route=img-library&theme=dark)。

右上角「新增」直接打开[手动照片创作](docs/creation-new.jpg)。左侧选图并编辑本张提示词，右侧预览，点底片切换照片。「导入成图」可以替换本地样片。「存入图库」相当于手动确认当前组。

写真和 32 格人像卡分别使用人像摄影、角色设定的前置提示。角色卡点「本格提示词」查看。AI 来源为本地演示记录，未连接外部执行工具。

- [两张参考](http://localhost:4409/?route=img-studio&work=create&sample=two-refs&theme=dark)　图 1 是穿搭，图 2 是姿势。人物随机生成，保留自然完整的五官。
- [三张参考](http://localhost:4409/?route=img-studio&work=create&sample=three-refs&theme=dark)　指定雪宁后，人像、穿搭、动作依次为图 1、2、3。每项只取所选主图。上传或从成品组图库添加的照片排在后面。
- [三组共十八张](http://localhost:4409/?route=img-studio&work=create&sample=three-sets&theme=dark)　人像共用，每组一套穿搭，每张一个姿势。从空格开始连续选图，依次填入后面的空格。点已选格只替换这一处，移除恢复随机。双人分别搭配。

留空的人像为整次创作随机确定，穿搭每组随机一次，动作按张随机。预览使用本地样片或参考组合，实际成图可按张导入。原型不请求外部模型。

## 图库组图

[成品组图库](http://localhost:4409/?route=img-library&theme=dark)默认显示[多图封面](docs/gallery-albums.jpg)。点角色头像筛选，也可以搜「林晚 山野纪实 #002」。每次合并导入或整组入库保留独立组号，服装和白模跟随单张。

- [雪宁 · 雪景逆光 #001](http://localhost:4409/?route=img-library&album=album-winter&theme=dark) 用《雪落窗前》的两张原帖图和五张已有推演图演示换装。[七张照片](docs/gallery-photos.jpg)中青衣 4 张、绛红 3 张。点绛红只看 05 至 07，点单张查看原图和搭配。「整组复用」将[全部七张](docs/gallery-reuse.jpg)按原顺序带回创作台。
- [林晚 · 山野纪实 #001](http://localhost:4409/?route=img-library&album=album-ridge&theme=dark) 是[同款七张](docs/gallery-ridge.jpg)。[#002](http://localhost:4409/?route=img-library&album=album-mist&theme=dark) 换成红白两套服装，保留同一角色与风格。

「导入」选多张照片，选角色、填风格并合为一组。单张和分别导入的照片保留在[全部图片](http://localhost:4409/?route=img-library&view=images&theme=dark)中。外部组图可在「整理组图」里补选角色。下载整组时，ZIP 中的 `manifest.json` 记录组号、风格和逐张关联。


## 三个素材库

- [人像颜值库](http://localhost:4409/?route=img-chars&theme=dark)按人物筛选。点人物直接进入 [32 格](docs/character-card.jpg)，查看主肖像、辅助角度和当前格的提示词。
- [动作姿势库](http://localhost:4409/?route=img-poses&theme=dark)试搜「纸伞 侧面 深度」，在同一动作下切换白模、骨架和深度参考。
- [服装穿搭库](http://localhost:4409/?route=img-wardrobes&theme=dark)试搜「国风 轻纱 青色」，查看同套的不同角度，或从照片[提取服装](docs/garment-extract.jpg)。

原型使用仓库内的帖子样图、推演图和演示数据。原帖与作者信息集中在图库。临时上传直接绑定人物、远程执行和真实计费属于正式工程验收。
