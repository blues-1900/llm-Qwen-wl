from sqlalchemy import Column, BigInteger, Integer, SmallInteger, String, Text, DateTime, ForeignKey, Index
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    username = Column(String(50), unique=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(20), nullable=False, default="user", comment="角色: admin/user")
    token_quota = Column(BigInteger, nullable=False, default=100000, comment="Token总额度，-1=不限")
    remaining_tokens = Column(BigInteger, nullable=False, default=100000, comment="剩余Token数，-1=不限")
    created_at = Column(DateTime, server_default=func.now())

    sessions = relationship("ChatSession", back_populates="user", cascade="all, delete-orphan")
    api_logs = relationship("ApiLog", back_populates="user", cascade="all, delete-orphan")


class ChatSession(Base):
    __tablename__ = "chat_session"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    user_id = Column(BigInteger, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    session_id = Column(String(64), unique=True, nullable=False, comment="会话唯一标识（关联所有问答）")
    title = Column(String(255), default="", comment="会话标题（自动提取首条问题）")
    create_time = Column(DateTime, server_default=func.now())
    update_time = Column(DateTime, server_default=func.now(), onupdate=func.now())
    status = Column(SmallInteger, default=1, comment="状态：1正常 0删除")

    user = relationship("User", back_populates="sessions")


class ChatRecord(Base):
    __tablename__ = "chat_record"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    session_id = Column(String(64), nullable=False, comment="关联会话ID", index=True)
    role = Column(SmallInteger, nullable=False, comment="1用户提问 2模型回答")
    content = Column(Text, nullable=False, comment="内容（问题/答案）")
    model_name = Column(String(64), comment="调用的大模型名称")
    prompt_tokens = Column(Integer, default=0, comment="输入token数（计费/统计用）")
    completion_tokens = Column(Integer, default=0, comment="输出token数")
    create_time = Column(DateTime, server_default=func.now())

    __table_args__ = (
        Index("idx_session", "session_id"),
    )


class ApiLog(Base):
    __tablename__ = "api_logs"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    user_id = Column(BigInteger, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    session_id = Column(String(64), nullable=False, comment="关联会话ID")
    model = Column(String(100), nullable=False, default="qwen-turbo")
    prompt_tokens = Column(Integer, default=0)
    completion_tokens = Column(Integer, default=0)
    status = Column(String(20), nullable=False, default="success")
    error_message = Column(Text)
    request_time = Column(DateTime, server_default=func.now())
    response_time = Column(DateTime)

    user = relationship("User", back_populates="api_logs")


class ModelConfig(Base):
    __tablename__ = "model_config"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    model_name = Column(String(100), nullable=False, comment="模型名称")
    api_key = Column(String(255), nullable=False, comment="API Key")
    is_default = Column(SmallInteger, default=0, comment="是否默认模型")
    status = Column(SmallInteger, default=1, comment="状态: 1正常 0禁用")
    create_time = Column(DateTime, server_default=func.now())
    update_time = Column(DateTime, server_default=func.now(), onupdate=func.now())


class ChatFile(Base):
    __tablename__ = "chat_file"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    session_id = Column(String(64), nullable=False, comment="关联会话ID")
    user_id = Column(BigInteger, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, comment="上传用户ID")
    record_id = Column(BigInteger, comment="关联的聊天记录ID（提问消息）")
    original_name = Column(String(255), nullable=False, comment="原始文件名")
    oss_url = Column(String(512), nullable=False, comment="OSS访问URL")
    file_size = Column(BigInteger, default=0, comment="文件大小(字节)")
    file_type = Column(String(50), comment="文件MIME类型")
    create_time = Column(DateTime, server_default=func.now())

    __table_args__ = (
        Index("idx_cf_session", "session_id"),
        Index("idx_cf_user", "user_id"),
        Index("idx_cf_record", "record_id"),
    )
