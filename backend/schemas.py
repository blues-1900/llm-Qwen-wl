from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


# ---- 用户相关 ----
class UserRegister(BaseModel):
    username: str
    password: str


class UserLogin(BaseModel):
    username: str
    password: str


class UserInfo(BaseModel):
    id: int
    username: str
    role: str = "user"
    token_quota: int = 100000
    remaining_tokens: int = 100000
    created_at: datetime

    class Config:
        from_attributes = True


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserInfo


# ---- 会话相关 ----
class SessionCreate(BaseModel):
    title: Optional[str] = ""


class SessionInfo(BaseModel):
    id: int
    session_id: str
    title: str
    create_time: datetime
    update_time: datetime
    status: int

    class Config:
        from_attributes = True


# ---- 消息/记录相关 ----
class RecordInfo(BaseModel):
    model_config = {"protected_namespaces": (), "from_attributes": True}

    id: int
    session_id: str
    role: int        # 1=用户提问, 2=模型回答
    content: str
    model_name: Optional[str] = None
    prompt_tokens: Optional[int] = 0
    completion_tokens: Optional[int] = 0
    create_time: datetime


class SessionDetail(SessionInfo):
    records: List[RecordInfo] = []


class ChatRequest(BaseModel):
    session_id: Optional[str] = None
    message: str
    file_ids: Optional[List[int]] = None     # 关联的上传文件 ID 列表


class ChatResponse(BaseModel):
    session_id: str                    # 改用 session_id
    assistant: RecordInfo              # 模型回复
    user_message: RecordInfo           # 用户消息


# ---- 文件上传相关 ----
class FileInfo(BaseModel):
    model_config = {"protected_namespaces": (), "from_attributes": True}
    id: int
    original_name: str
    oss_url: str
    file_size: int = 0
    file_type: str = ""
    create_time: datetime


# ==================== Admin Schemas ====================

class AdminLogin(BaseModel):
    username: str
    password: str


class AdminUserCreate(BaseModel):
    username: str
    password: str
    role: str = "user"
    token_quota: int = 100000


class AdminUserUpdate(BaseModel):
    username: Optional[str] = None
    password: Optional[str] = None
    role: Optional[str] = None
    token_quota: Optional[int] = None


class ModelConfigInfo(BaseModel):
    model_config = {"protected_namespaces": (), "from_attributes": True}
    id: int
    model_name: str
    api_key: str
    is_default: int
    status: int
    create_time: datetime
    update_time: datetime


class ModelConfigUpdate(BaseModel):
    model_config = {"protected_namespaces": ()}
    model_name: Optional[str] = None
    api_key: Optional[str] = None
    is_default: Optional[int] = None
    status: Optional[int] = None


class AdminRecordInfo(BaseModel):
    model_config = {"protected_namespaces": (), "from_attributes": True}
    id: int
    username: str = ""
    session_id: str
    role: int
    content: str
    model_name: Optional[str] = None
    prompt_tokens: Optional[int] = 0
    completion_tokens: Optional[int] = 0
    create_time: datetime


class AdminLogInfo(BaseModel):
    model_config = {"protected_namespaces": (), "from_attributes": True}
    id: int
    username: str = ""
    session_id: str
    model: str
    prompt_tokens: int
    completion_tokens: int
    status: str
    error_message: Optional[str] = None
    request_time: datetime
    response_time: Optional[datetime] = None


class PaginatedResponse(BaseModel):
    total: int
    page: int
    page_size: int
    items: list


class StatsInfo(BaseModel):
    total_users: int
    total_sessions: int
    total_records: int
    total_prompt_tokens: int
    total_completion_tokens: int
    total_api_calls: int
    success_calls: int
    error_calls: int


class TokenLogInfo(BaseModel):
    model_config = {"protected_namespaces": (), "from_attributes": True}
    id: int
    session_id: str
    model: str = ""
    prompt_tokens: int = 0
    completion_tokens: int = 0
    status: str = "success"
    request_time: datetime


class TokenLogPage(BaseModel):
    total: int
    page: int
    page_size: int
    total_pages: int
    items: list
