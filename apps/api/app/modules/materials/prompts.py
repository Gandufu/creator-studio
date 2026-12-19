from .schemas import SlotDefinition

PERSON_SLOTS = (
    "全身正面",
    "全身侧面",
    "全身背面",
    "斜前",
    "斜后",
    "脸部正面",
    "脸部侧面",
    "脸部 45°",
    "俯视",
    "仰视",
    "通常",
    "微笑",
    "认真",
    "惊讶",
    "害羞",
    "困扰",
    "思考",
    "悲伤",
    "温柔",
    "眼",
    "眉",
    "鼻",
    "口",
    "耳",
    "轮廓",
    "肌理",
    "手部",
    "刘海",
    "侧发",
    "后发",
    "发尾",
    "发流",
)
BASIS = (6, 8, 7, 1)
IMPORT_ORDER = (*BASIS, *(i for i in range(1, 33) if i not in BASIS))
WEAR = ("正面", "侧面", "背面", "细节", "配饰", "斜侧")
POSE = ("正面", "斜侧", "侧面", "背面", "俯视", "仰视", "原机位")
REVISION = "material-1"


def default_label(kind: str, slot: int) -> str:
    labels = {"person": PERSON_SLOTS, "wear": WEAR, "pose": POSE}.get(kind, ())
    return labels[slot - 1] if 1 <= slot <= len(labels) else f"视图 {slot:02}"


def prompt(kind: str, slot: int, instruction: str = "", references: int = 1, traits: str = "") -> str:
    label = default_label(kind, slot)
    if kind == "person":
        shot = (
            "全身入镜，保留完整头顶、四肢与鞋底。"
            if slot <= 5
            else "完整头部特写，肩颈自然，眼鼻唇的位置和骨相保持一致。"
            if slot <= 10
            else "平视胸像，只改变表情，皮肤纹理与面部比例不变。"
            if slot <= 19
            else "近距离拍摄该局部，保留自然纹理、色调和结构。"
        )
        role = "你是一位专业角色设定师，擅长人物一致性与服装结构设计。"
        subject = (
            "以图1的主肖像为身份依据，保持脸型、五官比例、肤色、年龄感和发型一致。忽略原图背景和机位。"
            + ("其余图仅补充该角色的不同角度。" if references > 1 else "")
            if references
            else "依描述设计一个人物，保留自然五官与真实皮肤细节。"
        )
        task = f"仅生成角色卡「{label}」这一格。{shot}保持身体比例，服装的剪裁、面料与配饰在动作中自然延续。"
        light = "使用均匀柔和的棚光与浅灰背景，不编造姓名或身体数据。"
    elif kind == "wear":
        role = "你是服装设计师与商业静物摄影师，负责拍摄可用于换装的成套服装参考。"
        subject = (
            "从图1提取整套穿搭，其余图补充遮挡区域。忽略原人物的脸、发型和姿势。"
            if references
            else "根据设计要求制作一套完整的服装与配件。"
        )
        task = f"只展示{label}视图。衣物以隐形人台支撑，呈现领口、袖口、腰线、接缝和下摆的结构，保留配色、材质、长度、叠穿层次和配饰关系，禁止擅加开衩。"
        light = "中性背景与柔光，面料褶皱遵循重力，无人体、道具或文字。"
    else:
        role = "你是人体动作设计师，制作无身份的三维动作白模。"
        subject = (
            "以图1为动作依据，保留关节位置、受力点、左右方向与道具接触。去除衣物纹理、五官与原人物特征。"
            if references
            else "依据动作描述安排关节与重心，保持支撑关系可信。"
        )
        task = (
            f"只输出{label}单个完整哑光白色人偶。保留全身轮廓与手足，左右不可翻转，关节弯曲和透视自然。"
        )
        light = "中灰无缝背景，统一柔和光照，接触阴影清楚，不含文字或其他人物。"
    return "\n".join(x for x in (role, subject, traits.strip(), task, instruction.strip(), light) if x)


def definitions(kind: str) -> list[SlotDefinition]:
    count = {"person": 32, "pose": len(POSE), "wear": len(WEAR)}[kind]
    return [
        SlotDefinition(
            slot=i,
            label=default_label(kind, i),
            basis=kind == "person" and i in BASIS,
            prompt=prompt(kind, i),
        )
        for i in range(1, count + 1)
    ]
