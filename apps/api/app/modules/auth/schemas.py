from typing import Literal
from uuid import UUID

from pydantic import Field, SecretStr

from app.core.schemas import Schema


class Login(Schema):
    email: str = Field(min_length=3, max_length=254)
    password: SecretStr = Field(min_length=1, max_length=1024)
    workspace_id: UUID | None = None


class Identity(Schema):
    user_id: UUID
    email: str
    workspace_id: UUID
    workspace: str
    role: str
    mode: Literal["local", "server"]
    csrf_token: str
    demo: bool
