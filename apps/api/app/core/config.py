from functools import lru_cache
from pathlib import Path
from typing import Literal
from urllib.parse import urlsplit

from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import URL, make_url

ROOT = Path(__file__).resolve().parents[4]
CONTRACTS = ROOT / "specs" / "contracts"


class DatabaseSettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
        env_ignore_empty=True,
        hide_input_in_errors=True,
    )
    database_url: SecretStr


def database_dsn(config: DatabaseSettings | None = None) -> URL:
    dsn = make_url((config or DatabaseSettings.model_validate({})).database_url.get_secret_value())
    if dsn.get_backend_name() != "postgresql" or not dsn.database:
        raise ValueError("DATABASE_URL 必须指定 PostgreSQL 数据库")
    return dsn.set(drivername="postgresql+asyncpg")


class Settings(DatabaseSettings):
    app_mode: Literal["local", "server"] = "local"
    app_role: Literal["api", "worker"] = "api"
    host: str = "127.0.0.1"
    port: int = Field(default=4390, ge=1, le=65535)
    public_base_url: str = "http://127.0.0.1:4390"
    app_encryption_key: SecretStr
    app_signing_secret: SecretStr
    cas_root: Path
    storage_driver: Literal["local-cas", "s3"] = "local-cas"
    max_upload_bytes: int = Field(default=4 * 1024**3, ge=1, le=4 * 1024**3)
    enable_mock_providers: bool = False
    s3_endpoint: str | None = None
    s3_region: str | None = None
    s3_bucket: str | None = None
    s3_access_key_id: SecretStr | None = None
    s3_secret_access_key: SecretStr | None = None

    @model_validator(mode="after")
    def check_environment(self) -> "Settings":
        base = urlsplit(self.public_base_url)
        if (
            not base.hostname
            or base.scheme not in {"http", "https"}
            or base.path not in ("", "/")
            or base.username is not None
            or base.password is not None
            or base.query
            or base.fragment
        ):
            raise ValueError("PUBLIC_BASE_URL 仅允许服务的公开源地址")
        if self.app_mode == "local":
            if self.host != "127.0.0.1" or base.hostname not in {"127.0.0.1", "localhost"}:
                raise ValueError("本机模式必须绑定回环地址")
        elif base.scheme != "https":
            raise ValueError("服务器模式必须使用 HTTPS")
        self.public_base_url = self.public_base_url.rstrip("/")
        keys = [
            bytes.fromhex(key.get_secret_value())
            for key in (self.app_encryption_key, self.app_signing_secret)
        ]
        if any(len(key) != 32 for key in keys) or keys[0] == keys[1]:
            raise ValueError("加密密钥和签名密钥应为两个独立的 32 字节十六进制随机值")
        if not self.cas_root.is_absolute() or self.cas_root == Path("/"):
            raise ValueError("CAS_ROOT 必须为独立绝对目录")
        if {"library", ".studio-local"}.intersection(self.cas_root.parts):
            raise ValueError("禁止将受保护目录用作 CAS")
        self.cas_root = self.cas_root.resolve()
        if (
            {"library", ".studio-local"}.intersection(self.cas_root.parts)
            or self.cas_root.is_relative_to(ROOT)
            or ROOT.is_relative_to(self.cas_root)
        ):
            raise ValueError("CAS_ROOT 必须与仓库隔离")
        if self.storage_driver == "s3" and not self.s3_bucket:
            raise ValueError("缺少 S3_BUCKET")
        return self

    @property
    def local(self) -> bool:
        return self.app_mode == "local"


@lru_cache
def settings() -> Settings:
    return Settings.model_validate({})
