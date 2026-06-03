import math
from typing import List
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, desc
from database import get_db
from models import User, ChatSession, ChatRecord, ApiLog, ModelConfig
from schemas import (
    AdminLogin, TokenResponse, UserInfo,
    AdminUserCreate, AdminUserUpdate,
    ModelConfigInfo, ModelConfigUpdate,
    AdminRecordInfo, AdminLogInfo,
    StatsInfo,
)
from auth import hash_password, verify_password, create_access_token, get_current_user
from config import DASHSCOPE_API_KEY, DEFAULT_MODEL

router = APIRouter(prefix="/api/admin", tags=["管理后台"])


# ---- Admin Auth Helper ----
def require_admin(current_user: User = Depends(get_current_user)):
    if current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="需要管理员权限")
    return current_user


# ---- Auth ----
@router.post("/login", response_model=TokenResponse)
def admin_login(req: AdminLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == req.username).first()
    if not user or not verify_password(req.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="用户名或密码错误")
    if user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="非管理员账号")
    token = create_access_token(user.id)
    return TokenResponse(
        access_token=token,
        user=UserInfo(id=user.id, username=user.username, role=user.role, created_at=user.created_at),
    )


# ---- Dashboard Stats ----
@router.get("/stats", response_model=StatsInfo)
def get_stats(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    return StatsInfo(
        total_users=db.query(func.count(User.id)).scalar() or 0,
        total_sessions=db.query(func.count(ChatSession.id)).filter(ChatSession.status == 1).scalar() or 0,
        total_records=db.query(func.count(ChatRecord.id)).scalar() or 0,
        total_prompt_tokens=db.query(func.sum(ApiLog.prompt_tokens)).scalar() or 0,
        total_completion_tokens=db.query(func.sum(ApiLog.completion_tokens)).scalar() or 0,
        total_api_calls=db.query(func.count(ApiLog.id)).scalar() or 0,
        success_calls=db.query(func.count(ApiLog.id)).filter(ApiLog.status == "success").scalar() or 0,
        error_calls=db.query(func.count(ApiLog.id)).filter(ApiLog.status == "error").scalar() or 0,
    )


# ---- User Management ----
@router.get("/users")
def list_users(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    search: str = Query("", max_length=50),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    q = db.query(User)
    if search:
        q = q.filter(User.username.contains(search))
    total = q.count()
    users = q.order_by(User.id.desc()).offset((page - 1) * page_size).limit(page_size).all()
    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "items": [
            UserInfo(id=u.id, username=u.username, role=u.role, token_quota=u.token_quota, remaining_tokens=u.remaining_tokens, created_at=u.created_at)
            for u in users
        ],
    }


@router.post("/users", response_model=UserInfo)
def create_user(
    req: AdminUserCreate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if db.query(User).filter(User.username == req.username).first():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="用户名已存在")
    if req.role not in ("user", "admin"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="角色无效")
    user = User(username=req.username, password_hash=hash_password(req.password), role=req.role, token_quota=req.token_quota, remaining_tokens=req.token_quota)
    db.add(user)
    db.commit()
    db.refresh(user)
    return UserInfo(id=user.id, username=user.username, role=user.role, token_quota=user.token_quota, created_at=user.created_at)


@router.put("/users/{user_id}", response_model=UserInfo)
def update_user(
    user_id: int,
    req: AdminUserUpdate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="用户不存在")
    if req.username is not None:
        existing = db.query(User).filter(User.username == req.username, User.id != user_id).first()
        if existing:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="用户名已存在")
        user.username = req.username
    if req.password is not None:
        user.password_hash = hash_password(req.password)
    if req.role is not None:
        if req.role not in ("user", "admin"):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="角色无效")
        user.role = req.role
    if req.token_quota is not None:
        if req.token_quota == -1:
            user.token_quota = -1
            user.remaining_tokens = -1
        else:
            old_quota = user.token_quota if user.token_quota != -1 else 0
            delta = req.token_quota - old_quota
            user.token_quota = req.token_quota
            if user.remaining_tokens == -1:
                user.remaining_tokens = req.token_quota
            else:
                user.remaining_tokens = max(0, user.remaining_tokens + delta)
    db.commit()
    db.refresh(user)
    return UserInfo(id=user.id, username=user.username, role=user.role, token_quota=user.token_quota, created_at=user.created_at)


@router.delete("/users/{user_id}")
def delete_user(
    user_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if user_id == admin.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="不能删除自己")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="用户不存在")
    db.delete(user)
    db.commit()
    return {"message": "用户已删除"}


# ---- Model Configuration ----
@router.get("/model-configs", response_model=List[ModelConfigInfo])
def list_model_configs(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    configs = db.query(ModelConfig).order_by(ModelConfig.id.asc()).all()
    return [
        ModelConfigInfo(
            id=c.id, model_name=c.model_name, api_key=c.api_key,
            is_default=c.is_default, status=c.status,
            create_time=c.create_time, update_time=c.update_time,
        )
        for c in configs
    ]


@router.post("/model-configs", response_model=ModelConfigInfo)
def create_model_config(
    req: ModelConfigUpdate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if not req.model_name or not req.api_key:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="模型名称和API Key不能为空")
    if req.is_default:
        db.query(ModelConfig).filter(ModelConfig.is_default == 1).update({"is_default": 0})
    cfg = ModelConfig(
        model_name=req.model_name,
        api_key=req.api_key,
        is_default=req.is_default or 0,
        status=req.status if req.status is not None else 1,
    )
    db.add(cfg)
    db.commit()
    db.refresh(cfg)
    return ModelConfigInfo(
        id=cfg.id, model_name=cfg.model_name, api_key=cfg.api_key,
        is_default=cfg.is_default, status=cfg.status,
        create_time=cfg.create_time, update_time=cfg.update_time,
    )


@router.put("/model-configs/{config_id}", response_model=ModelConfigInfo)
def update_model_config(
    config_id: int,
    req: ModelConfigUpdate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    cfg = db.query(ModelConfig).filter(ModelConfig.id == config_id).first()
    if not cfg:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="配置不存在")
    if req.model_name is not None:
        cfg.model_name = req.model_name
    if req.api_key is not None:
        cfg.api_key = req.api_key
    if req.is_default is not None:
        if req.is_default:
            db.query(ModelConfig).filter(ModelConfig.is_default == 1, ModelConfig.id != config_id).update({"is_default": 0})
        cfg.is_default = req.is_default
    if req.status is not None:
        cfg.status = req.status
    cfg.update_time = datetime.utcnow()
    db.commit()
    db.refresh(cfg)
    return ModelConfigInfo(
        id=cfg.id, model_name=cfg.model_name, api_key=cfg.api_key,
        is_default=cfg.is_default, status=cfg.status,
        create_time=cfg.create_time, update_time=cfg.update_time,
    )


@router.delete("/model-configs/{config_id}")
def delete_model_config(
    config_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    cfg = db.query(ModelConfig).filter(ModelConfig.id == config_id).first()
    if not cfg:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="配置不存在")
    db.delete(cfg)
    db.commit()
    return {"message": "配置已删除"}


# ---- Chat Records ----
@router.get("/records")
def list_records(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    username: str = Query("", max_length=50),
    session_id: str = Query("", max_length=64),
    role: int = Query(None, ge=1, le=2),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    q = db.query(ChatRecord, User.username).outerjoin(
        ChatSession, ChatRecord.session_id == ChatSession.session_id
    ).outerjoin(User, ChatSession.user_id == User.id)

    if username:
        q = q.filter(User.username.contains(username))
    if session_id:
        q = q.filter(ChatRecord.session_id.contains(session_id))
    if role is not None:
        q = q.filter(ChatRecord.role == role)

    total = q.count()
    rows = q.order_by(ChatRecord.id.desc()).offset((page - 1) * page_size).limit(page_size).all()

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "items": [
            AdminRecordInfo(
                id=rec.id,
                username=uname or "",
                session_id=rec.session_id,
                role=rec.role,
                content=rec.content[:200] if rec.content else "",
                model_name=rec.model_name,
                prompt_tokens=rec.prompt_tokens or 0,
                completion_tokens=rec.completion_tokens or 0,
                create_time=rec.create_time,
            )
            for rec, uname in rows
        ],
    }


# ---- API Logs ----
@router.get("/logs")
def list_logs(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    username: str = Query("", max_length=50),
    status: str = Query("", max_length=20),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    q = db.query(ApiLog, User.username).outerjoin(User, ApiLog.user_id == User.id)

    if username:
        q = q.filter(User.username.contains(username))
    if status:
        q = q.filter(ApiLog.status == status)

    total = q.count()
    rows = q.order_by(ApiLog.id.desc()).offset((page - 1) * page_size).limit(page_size).all()

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "items": [
            AdminLogInfo(
                id=log.id,
                username=uname or "",
                session_id=log.session_id,
                model=log.model,
                prompt_tokens=log.prompt_tokens or 0,
                completion_tokens=log.completion_tokens or 0,
                status=log.status,
                error_message=log.error_message,
                request_time=log.request_time,
                response_time=log.response_time,
            )
            for log, uname in rows
        ],
    }


# ---- Token Usage Summary ----
@router.get("/token-summary")
def token_summary(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    # Per-user token stats
    rows = (
        db.query(
            User.username,
            func.count(ApiLog.id).label("calls"),
            func.sum(ApiLog.prompt_tokens).label("prompt"),
            func.sum(ApiLog.completion_tokens).label("completion"),
        )
        .outerjoin(ApiLog, User.id == ApiLog.user_id)
        .group_by(User.id)
        .order_by(desc("prompt"))
        .all()
    )
    return {
        "by_user": [
            {"username": r.username, "calls": r.calls or 0,
             "prompt_tokens": r.prompt or 0, "completion_tokens": r.completion or 0}
            for r in rows
        ],
        "total": {
            "prompt_tokens": db.query(func.sum(ApiLog.prompt_tokens)).scalar() or 0,
            "completion_tokens": db.query(func.sum(ApiLog.completion_tokens)).scalar() or 0,
            "total_calls": db.query(func.count(ApiLog.id)).scalar() or 0,
        },
    }
