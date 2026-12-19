import re
from uuid import UUID

from app.core.errors import invalid, not_found
from app.core.runtime import Scope
from app.modules.creation import service as creation
from app.modules.gallery import service as gallery
from app.modules.materials import service as materials

from .schemas import Selection


async def validate_node(s: Scope, selection: Selection) -> None:
    _, raw, tail = selection.node_id.split(":")
    kind, key = tail.split("-", 1)
    try:
        ident = UUID(raw)
        match kind:
            case "portrait":
                item = await materials.lookup(s, ident)
                if item.kind != "person" or not 1 <= int(key) <= 32:
                    not_found()
            case "item":
                photo = await gallery.lookup_item(s, UUID(key))
                if photo.album_id != ident:
                    not_found()
            case _:
                if not re.fullmatch(
                    r"(?:wear|pose)-[AB]|output-main|prompt-final|draft-(?:[1-6])-(?:[1-9]|1[0-2])-[AB](?:-(?:pose|wear|person))?",
                    tail,
                ):
                    invalid("选区无效")
                task = await creation.node_task(s, kind, ident)
                if selection.task_id and selection.task_id != task:
                    not_found()
                selection.task_id = task
                return
    except ValueError:
        invalid("选区无效")
    if selection.task_id:
        invalid("选区归属不符")
