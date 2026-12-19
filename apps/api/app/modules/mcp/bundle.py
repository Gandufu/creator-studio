"""Build a portable, deterministic Skill package from public source files only."""

from functools import lru_cache
from io import BytesIO
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from app.core.config import ROOT

SKILL = "image-creation"
FILES = (
    "SKILL.md",
    "agents/openai.yaml",
    "references/clients.md",
    "references/harness.md",
    "references/materials.md",
    "references/prompt.md",
    "references/series.md",
    "scripts/compose.py",
    "scripts/harness.py",
    "scripts/studio_client.py",
    "scripts/upload.py",
)


@lru_cache(maxsize=1)
def package() -> bytes:
    source = ROOT / "packages" / "skills" / SKILL
    buffer = BytesIO()
    with ZipFile(buffer, "w") as archive:
        for name in FILES:
            path = source / name
            if path.resolve() != path or not path.is_file():
                raise RuntimeError("图像 Skill 文件缺失")
            member = ZipInfo(f"{SKILL}/{name}")
            member.external_attr = 0o100644 << 16
            archive.writestr(member, path.read_bytes(), compress_type=ZIP_DEFLATED)
    return buffer.getvalue()
