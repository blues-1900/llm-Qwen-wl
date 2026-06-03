"""
阿里云 OSS 对象存储工具
"""
import uuid
from datetime import datetime
from typing import Optional
import oss2
from config import (
    OSS_ACCESS_KEY_ID,
    OSS_ACCESS_KEY_SECRET,
    OSS_ENDPOINT,
    OSS_BUCKET_NAME,
    OSS_BASE_URL,
)

_bucket = None


def _get_bucket():
    """延迟初始化 OSS bucket，避免未配置 OSS 时导入失败。"""
    global _bucket
    if _bucket is None:
        if not all([OSS_ACCESS_KEY_ID, OSS_ACCESS_KEY_SECRET, OSS_BUCKET_NAME]):
            raise RuntimeError("OSS 未配置，请在 .env 中设置 OSS 相关环境变量")
        _auth = oss2.Auth(OSS_ACCESS_KEY_ID, OSS_ACCESS_KEY_SECRET)
        _bucket = oss2.Bucket(_auth, OSS_ENDPOINT, OSS_BUCKET_NAME)
    return _bucket


def is_oss_available() -> bool:
    """检查 OSS 是否已配置。"""
    return bool(OSS_ACCESS_KEY_ID and OSS_ACCESS_KEY_SECRET and OSS_BUCKET_NAME)

# 允许上传的文件类型
ALLOWED_EXTENSIONS = {
    # 图片
    'jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg',
    # 文档
    'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
    'txt', 'csv', 'md', 'json', 'xml', 'yaml', 'yml',
    # 代码
    'py', 'js', 'ts', 'java', 'c', 'cpp', 'h', 'go', 'rs',
    'html', 'css', 'sql', 'sh',
    # 压缩包
    'zip', 'rar', '7z', 'tar', 'gz',
    # 视频
    'mp4', 'avi', 'mov', 'mkv', 'wmv', 'flv', 'webm', '3gp',
}
MAX_FILE_SIZE = 50 * 1024 * 1024  # 50MB


def upload_to_oss(file_data: bytes, original_name: str) -> dict:
    """
    上传文件到 OSS，返回文件信息字典。
    """
    # 生成唯一文件名，按日期分目录
    ext = original_name.rsplit('.', -1)[-1].lower() if '.' in original_name else ''
    date_prefix = datetime.now().strftime("%Y/%m/%d")
    object_name = f"uploads/{date_prefix}/{uuid.uuid4().hex}{'.' + ext if ext else ''}"

    # 上传到 OSS
    _get_bucket().put_object(object_name, file_data)

    # 拼接公开访问 URL
    oss_url = f"{OSS_BASE_URL}/{object_name}"

    return {
        "object_name": object_name,
        "oss_url": oss_url,
    }


def delete_from_oss(object_name: str):
    """从 OSS 删除文件。"""
    _get_bucket().delete_object(object_name)


def validate_file(filename: str, file_size: int) -> Optional[str]:
    """
    校验文件合法性，返回错误信息（None 表示合法）。
    """
    ext = filename.rsplit('.', -1)[-1].lower() if '.' in filename else ''
    if ext not in ALLOWED_EXTENSIONS:
        return f"不支持的文件类型: .{ext}"
    if file_size > MAX_FILE_SIZE:
        return f"文件过大，最大支持 50MB"
    if file_size == 0:
        return "文件为空"
    return None
