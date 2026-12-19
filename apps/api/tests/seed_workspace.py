"""Import only the bundled development samples, never user files."""

import asyncio
import base64
import json
import re
import sys
from dataclasses import dataclass, field
from uuid import UUID

from app.core.config import ROOT, settings
from app.core.runtime import Runtime, Scope
from app.modules.assets import service as assets
from app.modules.assets.schemas import Intake
from app.modules.auth import service as auth
from app.modules.drive import service as drive
from app.modules.gallery import service as gallery
from app.modules.gallery.schemas import ImportAlbum
from app.modules.materials import service as materials
from app.modules.materials.schemas import MaterialCreate, MaterialFilter, MaterialInfo
from app.storage.cas import file_chunks


async def _png(url: str):
    yield base64.b64decode(url.split(",", 1)[1], validate=True)


@dataclass
class Sample:
    s: Scope
    dataset: dict
    items: dict[str, MaterialInfo] = field(default_factory=dict)
    images: dict[tuple[str, str], UUID] = field(default_factory=dict)

    async def ingest(self, name: str, kind: str, source_url: str | None = None) -> UUID:
        key = (name, kind)
        if key in self.images:
            return self.images[key]
        if name.startswith("data:image/png;base64,") and len(name) <= 1_000_000:
            chunks = _png(name)
            filename = "pose.png"
        else:
            if not re.fullmatch(r"assets/(?:atelier/|series/)?[a-zA-Z0-9_-]+[.](?:png|jpg|webp)", name):
                raise ValueError("演示图片地址无效")
            path = ROOT / "prototype" / name
            if path.is_symlink() or not path.resolve().is_relative_to(ROOT / "prototype" / "assets"):
                raise ValueError("演示图片路径无效")
            chunks = file_chunks(path)
            filename = path.name
        data = Intake.model_validate(
            {
                "purpose": "external" if kind == "gallery" else "material",
                "kind": None if kind == "gallery" else kind,
                "filename": filename,
                "sourceUrl": source_url,
            }
        )
        asset = await assets.store(self.s, chunks, data)
        self.images[key] = asset.id
        return asset.id

    async def materials(self):
        _, count = await materials.search(self.s, MaterialFilter.model_validate({}))
        if count:
            raise RuntimeError("示例仅可初始化空素材库")
        allocated: dict[str, int] = {}
        for record in sorted(self.dataset["materials"], key=lambda r: (r["kind"], r["number"])):
            kind = record["kind"]
            while allocated.get(kind, 0) + 1 < record["number"]:
                allocated[kind] = await assets.allocate(self.s, kind)
            views = []
            for row in record["views"]:
                raw = row.pop("img")
                src = record.get("sourceUrl") if not raw.startswith("assets/atelier/study") else None
                views.append({**row, "assetId": await self.ingest(raw, kind, src)})
            profile = {"features": record["features"], "traits": record.get("traits", "")}
            if record["id"] == "snow":
                used = {v["slot"] for v in views}
                profile["candidates"] = {
                    str(n): await self.ingest(f"assets/atelier/study{n - 1}.jpg", "person")
                    for n in range(1, 33)
                    if n not in used
                }
            data = MaterialCreate.model_validate(
                {"kind": kind, "name": record["name"], "profile": profile, "views": views}
            )
            item = await materials.create(self.s, data)
            if item.number != record["number"]:
                raise ValueError("示例编号与契约不一致")
            allocated[kind] = item.number
            self.items[record["id"]] = item
        print("已导入素材", len(self.items))

    async def albums(self):
        from app.modules.gallery.schemas import AlbumFilter

        _, n = await gallery.page(self.s, AlbumFilter(page=1, page_size=12, view="images"))
        if n:
            raise RuntimeError("样例相册仅写入空的测试图库")
        materials_by_id = {item["id"]: item for item in self.dataset["materials"]}
        count = 0
        for post in reversed(self.dataset["posts"]):
            if not post["media"]:
                continue
            images = []
            entries = []
            for photo in post["media"]:
                images.append(await self.ingest(photo["img"], "gallery", post.get("sourceUrl")))
                row = {"caption": photo.get("label")}
                for link in photo.get("bindings", []):
                    for category, kind in [
                        ("portraits", "characterId"),
                        ("outfits", "costumeId"),
                        ("poses", "poseId"),
                    ]:
                        item = materials_by_id.get(link.get(kind))
                        if item:
                            row.setdefault(category, {})[link.get("slot", "A")] = {
                                "mode": "library",
                                "number": item["number"],
                            }
                entries.append(row)
            data = ImportAlbum.model_validate(
                {
                    "title": post["title"],
                    "style": post.get("style", ""),
                    "subject": post.get("subject"),
                    "sourceUrl": post.get("sourceUrl"),
                    "entries": entries,
                    "assetIds": images,
                    "tags": ["示例"],
                    "originalText": post.get("originalText"),
                }
            )
            await gallery.ingest(self.s, data)
            count += len(images)
        print("已导入原型照片", count)


async def main():
    config = settings()
    if not config.local or not config.enable_mock_providers:
        raise RuntimeError("仅限本机隔离测试环境")
    rt = Runtime(config)
    try:
        await rt.db.check()
        actor = await auth.load_local(rt)
        async with rt.db.transaction() as db:
            s = Scope(rt, db, actor)
            if (await drive.status(s)).connected:
                raise RuntimeError("请使用独立的未连接云盘的空测试环境")
            sample = Sample(s, json.load(sys.stdin))
            if "--albums" not in sys.argv:
                await sample.materials()
            await sample.albums()
    finally:
        await rt.providers.close()
        await rt.db.close()


if __name__ == "__main__":
    asyncio.run(main())
