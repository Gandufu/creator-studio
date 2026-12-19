"""Produce one explicit, reproducible recipe per visible coordinate."""

import re
from typing import Literal
from uuid import UUID, uuid5

from app.core.crypto import fingerprint
from app.core.errors import AppError, invalid
from app.core.runtime import Scope
from app.modules.assets import service as assets
from app.modules.materials import service as materials
from app.modules.materials.schemas import MaterialUse

from .schemas import (
    Binding,
    Draft,
    Library,
    MaterialPlan,
    PhotoPlan,
    Portrait,
    Preview,
    Random,
    Side,
    SourceInput,
    Temporary,
)


def _slot_key(task: UUID, side: Side, kind: str, g: int, i: int, choice: Portrait) -> UUID:
    if kind == "person":
        extent = side
    elif kind == "wear":
        extent = f"{side}/{g}"
    else:
        extent = f"{side}/{g}/{i}"
    return uuid5(task, f"{kind}/{extent}/{choice.model_dump_json(exclude_none=True)}")


def portrait_prompt(
    plan: PhotoPlan, g: int, i: int, bindings: list[Binding], inputs: list[SourceInput]
) -> str:
    pair = plan.people == 2
    series = len(plan.groups) > 1 or len(plan.groups[0].shots) > 1
    count = len(inputs)
    goal = "两位人物同框的照片" if pair else "完整的单人人像"
    lead = f"请根据提供的 {count} 张参考图，" if count else "请"
    lines = [
        "你是一位专业人像摄影师兼视觉导演。让光线、构图与人物神态协调，优先遵守指定参考。",
        f"{lead}生成一张{goal}。",
    ]
    if series:
        outfits = plan.groups[g - 1].shots
        clothes = (
            "本组包含换装，服装以本张指定的搭配为准。"
            if any(f.outfit_overrides for f in outfits)
            else "同组服装保持一致。"
        )
        lines.append(f"第 {g} 组 · 第 {i:02} 张。所有组沿用各自的人物身份，{clothes}")
    if pair:
        lines.append("两人脸部与着装分别绑定各自位置，不混合五官，不互换穿搭。")
    refs = {(x.actor_slot, x.purpose): f"图{x.position}" for x in inputs}
    for slot in range(1, plan.people + 1):
        side = ("左侧" if slot == 1 else "右侧") if pair else ""
        for b in bindings:
            if b.actor_slot != slot:
                continue
            ref = refs.get((slot, b.kind))
            if b.kind == "person":
                text = (
                    f"使用{ref}中的{b.name}，保持脸型、五官比例、肤色、发型和发色一致，忽略原有服装和动作。"
                    if ref
                    else "随机生成一位五官完整、神态自然的人物。"
                    + ("以首次生成的形象为准，跨组保持同一张脸和发型。" if series else "")
                )
                if ref and not b.ignore_outfit and not refs.get((slot, "wear")):
                    text = text.replace("忽略原有服装和动作", "忽略原有动作，穿搭可延续原图")
                lines.append(f"• {side}人物　{text}" + (f" 固定特征为{b.traits}。" if b.traits else ""))
            if b.kind == "wear":
                text = (
                    f"穿上{ref}的整套服装及配饰（{b.name}），颜色、版型、面料和叠穿结构以图片为准。"
                    if ref
                    else "为本组随机搭配一套衣服，组内保持一致，组间更换穿搭。"
                    if series
                    else "随机搭配适合人物的服装。"
                )
                lines.append(f"• {side}服装　{text}")
            if b.kind == "pose":
                action = "，".join(filter(None, [b.name, b.angle]))
                text = (
                    f"以{ref}为动作参考（{action}），保留身体朝向、重心、关节位置和机位，不沿用白模的材质或肤色。"
                    if ref
                    else "随机安排自然动作，避开本组其他照片已用的姿势。"
                    if len(plan.groups[0].shots) > 1
                    else "随机安排自然动作。"
                )
                lines.append(f"• {side}姿势　{text}")
    for item in inputs:
        if not item.actor_slot:
            use = {
                "composition": "构图和空间",
                "light": "光线方向、反差与色温",
                "style": "风格、色调与影像质感",
            }.get(item.purpose)
            if use:
                lines.append(f"• 画面参考　图{item.position}只参考{use}，不套用原人物、服装或动作。")
    if plan.instruction.strip():
        lines.append(plan.instruction.strip())
    lines.append("肤色和光线统一，人物比例自然，手指结构准确。画面不含文字、标志或水印。")
    return "\n".join(lines)


def check_prompt(
    text: str, bindings: list[Binding], inputs: list[SourceInput], group: int, shot: int
) -> None:
    def reject(message: str, **info):
        invalid(message, group=group, shot=shot, field="prompt", **info)

    if len(text) > 12000:
        reject("本张提示词超过 12000 字")
    if re.search(r"(?:生成|展示|使用|要求|改成|换成)(?:一个|一位)?(?:无脸|无五官)", text):
        reject("写真需保留自然五官")
    names = {
        "衣服": "wear",
        "服装": "wear",
        "穿搭": "wear",
        "人物": "person",
        "人像": "person",
        "角色卡": "person",
        "动作": "pose",
        "姿势": "pose",
        "白模": "pose",
    }
    for prefix, term, number in re.findall(
        r"(左侧|右侧)?(人像|角色卡|衣服|服装|穿搭|动作|姿势|白模)\s*(?:[：:#]|编号)\s*([0-9]{1,18})",
        text,
    ):
        expected = [
            b
            for b in bindings
            if b.kind == names[term] and (not prefix or b.actor_slot == (1 if prefix == "左侧" else 2))
        ]
        if not any(b.number == int(number) for b in expected):
            reject(f"提示词中的{term}编号与选图不一致", kind=names[term], number=int(number))
    for number, description in re.findall(
        r"图\s*([0-9]{1,3})(?:中)?(?:的)?(人物|人像|穿搭|服装|衣服|动作|姿势|白模)", text
    ):
        index = int(number) - 1
        if 0 <= index < len(inputs) and inputs[index].purpose not in {names[description], "baseline"}:
            reject(f"图{number}的用途与选图不一致", position=index + 1)


class Compiler:
    def __init__(self, s: Scope, ident: UUID, draft: Draft):
        self.scope = s
        self.ident = ident
        self.draft = draft
        self.cache: dict[tuple[str, int, UUID | None, UUID | None], MaterialUse] = {}

    async def lookup(self, kind: str, choice: Library, g: int, i: int, side: Side = "A") -> MaterialUse:
        key = kind, choice.number, choice.revision_id, choice.view_id
        if key not in self.cache:
            try:
                self.cache[key] = await materials.resolve(self.scope, *key)
            except AppError as exc:
                exc.details.update(group=g, shot=i, side=side, kind=kind, number=choice.number)
                raise
        return self.cache[key]

    async def binding(
        self, side: Side, kind: Literal["person", "wear", "pose"], choice: Portrait, g: int, i: int
    ) -> Binding:
        key = _slot_key(self.ident, side, kind, g, i, choice)
        b = Binding(actor_slot=1 if side == "A" else 2, kind=kind, mode=choice.mode, continuity_key=key)
        if isinstance(choice, Library):
            match = await self.lookup(kind, choice, g, i, side)
            b.number = match.number
            b.name = match.name
            b.material_id = match.material_id
            b.revision_id = match.revision_id
            b.view_id = match.selected.id
            b.asset_id = match.selected.asset_id
            b.channel = match.selected.channel
            b.angle = match.selected.angle
            b.traits = match.profile.traits
            b.ignore_outfit = match.profile.ignore_outfit
            b.crop = list(match.selected.crop) if match.selected.crop else None
        if isinstance(choice, Temporary):
            data = await assets.get(self.scope, choice.asset_id, task_id=self.ident)
            if not data.temporary:
                invalid("请选择本次临时上传的人像", side=side)
            b.asset_id = choice.asset_id
            b.name = "人物"
        return b

    async def photos(self, plan: PhotoPlan) -> list[Preview]:
        from app.modules.gallery import service as gallery

        await gallery.verify(self.scope, plan)
        extras = []
        unique: set[tuple[str, str]] = set()
        for item in plan.references:
            data = await assets.get(self.scope, item.asset_id)
            if data.origin == "mock":
                invalid("样片不可用作正式参考")
            signature = (data.sha256, item.purpose)
            if signature not in unique:
                extras.append((item, data.name))
                unique.add(signature)
        template = await self.lookup("template", plan.template, 1, 1) if plan.template else None
        results = []
        sides: list[Side] = ["A", "B"] if plan.people == 2 else ["A"]
        for g, group in enumerate(plan.groups, 1):
            for i, shot in enumerate(group.shots, 1):
                bindings: list[Binding] = []
                inputs: list[SourceInput] = []
                for kind in ("person", "wear", "pose"):
                    for side in sides:
                        choice = (
                            plan.portraits.get(side)
                            if kind == "person"
                            else shot.outfit_overrides.get(side, group.outfits.get(side))
                            if kind == "wear"
                            else shot.poses.get(side)
                        ) or Random(mode="random")
                        b = await self.binding(side, kind, choice, g, i)
                        bindings.append(b)
                        if b.asset_id:
                            inputs.append(
                                SourceInput(
                                    position=len(inputs) + 1,
                                    actor_slot=b.actor_slot,
                                    purpose=kind,
                                    asset_id=b.asset_id,
                                    view_id=b.view_id,
                                    label=b.name,
                                    crop=b.crop,
                                )
                            )
                if template:
                    img = template.selected
                    crop = list(img.crop) if img.crop else None
                    bindings.append(
                        Binding(
                            actor_slot=0,
                            kind="template",
                            mode="library",
                            number=template.number,
                            name=template.name,
                            revision_id=template.revision_id,
                            material_id=template.material_id,
                            view_id=img.id,
                            asset_id=img.asset_id,
                            crop=crop,
                            continuity_key=template.revision_id,
                        )
                    )
                    inputs.append(
                        SourceInput(
                            position=len(inputs) + 1,
                            actor_slot=0,
                            purpose="style",
                            asset_id=img.asset_id,
                            view_id=img.id,
                            label=template.name,
                            crop=crop,
                        )
                    )
                for extra, name in extras:
                    inputs.append(
                        SourceInput(
                            position=len(inputs) + 1,
                            actor_slot=0,
                            purpose=extra.purpose,
                            asset_id=extra.asset_id,
                            label=name,
                        )
                    )
                auto = portrait_prompt(plan, g, i, bindings, inputs)
                final = shot.prompt_override or (auto + (shot.prompt_append or ""))
                basis = fingerprint(
                    [auto, [x.model_dump(mode="json", exclude={"label"}) for x in inputs]]
                )
                check_edits = bool(shot.prompt_basis and basis != shot.prompt_basis)
                if not check_edits:
                    check_prompt(final, bindings, inputs, g, i)
                    if any(not 1 <= int(n) <= len(inputs) for n in re.findall(r"图\s*(\d+)", final)):
                        invalid("提示词中的图片编号与参考图不一致", group=g, shot=i)
                results.append(
                    self.frame(
                        g,
                        i,
                        auto,
                        final,
                        inputs,
                        bindings,
                        source_item=shot.source_item_id,
                        prompt_append=shot.prompt_append or "",
                    )
                )
                results[-1].prompt_basis = basis
                results[-1].check_edits = check_edits
        return results

    def frame(
        self,
        g: int,
        i: int,
        auto: str,
        final: str,
        inputs: list[SourceInput],
        bindings: list[Binding],
        *,
        source_item: UUID | None = None,
        slot: int | None = None,
        prompt_revision: str = "portrait-2",
        prompt_append: str = "",
    ) -> Preview:
        signature = fingerprint(
            {
                "model": self.draft.model,
                "aspectRatio": self.draft.aspect_ratio,
                "inputs": [x.model_dump(mode="json", exclude={"label"}) for x in inputs],
                "bindings": [x.model_dump(mode="json", exclude={"name"}) for x in bindings],
                "prompt": final,
                "promptRevision": prompt_revision,
            }
        )
        return Preview(
            group=g,
            shot=i,
            prompt_append=prompt_append,
            bindings=bindings,
            inputs=inputs,
            auto_prompt=auto,
            final_prompt=final,
            changed=True,
            input_hash=signature,
            source_item_id=source_item,
            slot=slot,
            prompt_revision=prompt_revision,
        )

    async def material_frames(self, plan: MaterialPlan) -> list[Preview]:
        selected: list[SourceInput] = []
        traits = ""
        data = None
        if plan.material_id:
            data = await materials.get(self.scope, plan.material_id, plan.revision_id)
            if data.kind != plan.kind or not data.current:
                invalid("素材修订已变化，请重新选择")
            traits = data.profile.traits
            for v in sorted(data.views, key=lambda x: not x.primary):
                if v.primary or v.auxiliary:
                    selected.append(
                        SourceInput(
                            position=len(selected) + 1,
                            actor_slot=0,
                            purpose="source",
                            asset_id=v.asset_id,
                            label=v.label,
                            view_id=v.id,
                            crop=list(v.crop) if v.crop else None,
                        )
                    )
        elif plan.revision_id:
            invalid("请指定素材编号")
        if (
            plan.kind == "person"
            and len(plan.slots) > 1
            and any(x not in (1, 6, 7, 8) for x in plan.slots)
        ):
            if not data or not data.profile.base_confirmed:
                invalid("请先确认角色卡的四个基础格")
        for asset_id in plan.source_asset_ids:
            if any(row.asset_id == asset_id for row in selected):
                continue
            image = await assets.get(self.scope, asset_id)
            if image.origin == "mock":
                invalid("样片不可用作正式参考")
            selected.append(
                SourceInput(
                    position=len(selected) + 1,
                    actor_slot=0,
                    purpose="source",
                    asset_id=image.id,
                    label=image.name,
                )
            )
        await assets.permanent(self.scope, {v.asset_id for v in selected})
        frames = []
        for idx, slot in enumerate(plan.slots):
            auto = materials.slot_prompt(plan.kind, slot, plan.instruction, len(selected), traits)
            final = plan.overrides.get(str(slot), auto)
            frames.append(
                self.frame(
                    idx // 12 + 1,
                    idx % 12 + 1,
                    auto,
                    final,
                    selected,
                    [],
                    slot=slot,
                    prompt_revision=materials.prompt_revision,
                )
            )
        return frames

    async def build(self) -> list[Preview]:
        if self.draft.material:
            return await self.material_frames(self.draft.material)
        if self.draft.plan:
            return await self.photos(self.draft.plan)
        invalid("还没有可执行的创作计划")
