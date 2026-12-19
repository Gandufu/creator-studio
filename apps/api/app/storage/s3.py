"""Blocking boto3 calls are invoked only in the file thread pool."""

from pathlib import Path

from botocore.exceptions import BotoCoreError, ClientError

from app.core.config import Settings
from app.core.errors import AppError


class S3Mirror:
    def __init__(self, config: Settings):
        import boto3
        from boto3.s3.transfer import TransferConfig

        self.bucket = config.s3_bucket or ""
        self.client = boto3.client(
            "s3",
            endpoint_url=config.s3_endpoint,
            region_name=config.s3_region,
            aws_access_key_id=config.s3_access_key_id.get_secret_value()
            if config.s3_access_key_id
            else None,
            aws_secret_access_key=config.s3_secret_access_key.get_secret_value()
            if config.s3_secret_access_key
            else None,
        )
        self.transfer = TransferConfig(multipart_chunksize=8 * 1024**2, max_concurrency=2)

    def put(self, path: Path, key: str, sha: str, size: int) -> None:
        try:
            self.client.upload_file(
                str(path),
                self.bucket,
                key,
                ExtraArgs={"Metadata": {"sha256": sha}},
                Config=self.transfer,
            )
            meta = self.client.head_object(Bucket=self.bucket, Key=key)
            if meta.get("ContentLength") != size or meta.get("Metadata", {}).get("sha256") != sha:
                raise AppError("STORAGE_VERIFY", "对象存储校验失败", 503)
        except (BotoCoreError, ClientError) as exc:
            raise AppError("STORAGE_WRITE", "对象存储上传失败", 503) from exc

    def get(self, key: str, target: Path) -> bool:
        try:
            self.client.download_file(self.bucket, key, str(target), Config=self.transfer)
            return True
        except (BotoCoreError, ClientError):
            return False
