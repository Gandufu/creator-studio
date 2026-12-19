"""An ordered, streaming ZIP. Only approved outputs and external gallery photos belong here."""

import hashlib
import json
import re
from collections.abc import Iterator
from dataclasses import dataclass
from pathlib import Path
from uuid import UUID

from anyio import to_thread
from zipstream import ZipStream

from app.core.errors import AppError
from app.core.runtime import Scope
from app.modules.assets import service as assets
from app.storage.cas import EXT, checksum

from . import catalog


def clean(value: str | None) -> str | None:
    if value is None:
        return None
    # Never propagate signed URLs or inadvertently pasted credentials into the bundle.
    value = re.sub(r"(?i)(https?://[^\s?#]+)[?#][^\s]+", r"\1", value)
    return re.sub(
        r"(?i)(?:cs_pat_|sk-|AIza|ya29\.|bearer\s+|(?:api[_ -]?key|access_token|token|cookie|secret|password)\s*[:=]\s*)[^\s]+",
        "[已隐藏]",
        value,
    )


@dataclass(frozen=True, slots=True)
class Archive:
    manifest: bytes
    entries: list[tuple[str, Path]]

    def __iter__(self) -> Iterator[bytes]:
        bundle = ZipStream()
        bundle.add(self.manifest, "manifest.json")
        for name, path in self.entries:
            bundle.add_path(path, arcname=name, recurse=False)
        yield from bundle


async def archive(
    s: Scope, ident: UUID, *, include_files: bool, item_ids: list[UUID] | None = None
) -> tuple[Archive, str, int]:
    album = await catalog.get(s, ident)
    if item_ids:
        selected = set(item_ids)
        album.items = [row for row in album.items if row.id in selected]
        if len(album.items) != len(selected):
            raise AppError("ITEM_UNAVAILABLE", "所选照片不在相册内", 404)
    media = await assets.permanent(s, {i.asset_id for i in album.items})
    entries = []
    photos = []
    for item in album.items:
        asset, blob = media[item.asset_id]
        filename = f"{item.position:03}-{str(item.id)[-8:]}.{EXT[blob.mime_type]}"
        if include_files:
            path = await assets.local_path(s, asset, blob)
            if await to_thread.run_sync(checksum, path) != blob.sha256:
                raise AppError("BLOB_INTEGRITY", "原件校验失败", 409)
            entries.append((filename, path))
        photos.append(
            {
                "position": item.position,
                "filename": filename,
                "assetId": str(item.asset_id),
                "versionId": str(item.version_id) if item.version_id else None,
                "source": album.source,
                "sourceUrl": clean(item.source_url or album.source_url),
                "credit": clean(item.attribution),
                "sha256": blob.sha256,
                "caption": clean(item.caption),
                "prompt": clean(item.prompt),
                "bindings": [
                    {
                        "kind": x.kind,
                        "number": x.number,
                        "actor": x.actor_slot,
                        "name": clean(x.name),
                        "revisionId": str(x.revision_id),
                    }
                    for x in item.bindings
                ],
            }
        )
    body = json.dumps(
        {
            "albumId": str(album.id),
            "number": album.number,
            "title": clean(album.title),
            "style": clean(album.style),
            "revision": album.revision,
            "items": photos,
        },
        ensure_ascii=False,
        indent=2,
    ).encode()
    return Archive(body, entries), hashlib.sha256(body).hexdigest(), album.number
