import os
from pathlib import Path

# 从项目根目录加载 .env 文件
try:
    from dotenv import load_dotenv
    env_path = Path(__file__).resolve().parent.parent / ".env"
    load_dotenv(env_path)
except ImportError:
    pass  # python-dotenv 未安装时忽略

# 数据库配置
DATABASE_URL = os.getenv("DATABASE_URL", "mysql+pymysql://root:root@localhost:3306/llm_qa")

# JWT 密钥 (必须在 .env 中配置)
SECRET_KEY = os.getenv("SECRET_KEY", "")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # 24小时

# 通义千问 API Key (DashScope) - 必须在 .env 中配置
DASHSCOPE_API_KEY = os.getenv("DASHSCOPE_API_KEY", "")

# 默认模型
DEFAULT_MODEL = "qwen-turbo"

# 阿里云 OSS 对象存储 (必须在 .env 中配置)
OSS_ACCESS_KEY_ID = os.getenv("OSS_ACCESS_KEY_ID", "")
OSS_ACCESS_KEY_SECRET = os.getenv("OSS_ACCESS_KEY_SECRET", "")
OSS_ENDPOINT = os.getenv("OSS_ENDPOINT", "oss-cn-hangzhou.aliyuncs.com")
OSS_BUCKET_NAME = os.getenv("OSS_BUCKET_NAME", "")
OSS_BASE_URL = os.getenv("OSS_BASE_URL", "")
