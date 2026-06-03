import uuid
import json
from typing import List
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import func as sa_func
from database import get_db, SessionLocal
from models import User, ChatSession, ChatRecord, ApiLog, ChatFile, ModelConfig
from schemas import (
    ChatRequest, ChatResponse, RecordInfo, SessionInfo,
    SessionDetail, FileInfo, TokenLogInfo, TokenLogPage,
)
from auth import get_current_user
from config import DASHSCOPE_API_KEY, DEFAULT_MODEL
from oss_utils import upload_to_oss, validate_file

import dashscope
from dashscope import Generation, MultiModalConversation

router = APIRouter(prefix="/api/chat", tags=["对话"])

ROLE_USER = 1
ROLE_ASSISTANT = 2

# qwen3.6 系列需要多模态接口
_MULTIMODAL_MODEL_PREFIXES = ("qwen3.6",)

# 可直接作为多模态内容传入的文件类型
_VIDEO_EXTS = {"mp4", "avi", "mov", "mkv", "wmv", "flv", "webm", "3gp"}
_IMAGE_EXTS = {"jpg", "jpeg", "png", "gif", "bmp", "webp", "svg"}


def _needs_multimodal(model_name: str) -> bool:
    return model_name.startswith(_MULTIMODAL_MODEL_PREFIXES)


def generate_session_id() -> str:
    return uuid.uuid4().hex[:16]


def _check_token_quota(user: User) -> bool:
    """检查用户 Token 额度是否已用完。返回 True 表示额度充足可继续使用。"""
    return user.remaining_tokens == -1 or user.remaining_tokens > 0


def _build_messages(
    history_records: List,
    prompt: str,
    files: list,
    is_multimodal: bool,
) -> list:
    """构建消息列表，适配 Generation 或 MultiModalConversation 格式。
    多模态模型会将视频/图片 URL 直接作为内容块传入，让模型真正"看到"文件。
    """
    messages = []
    if history_records:
        for rec in history_records:
            role_name = "user" if rec.role == ROLE_USER else "assistant"
            content = rec.content
            if is_multimodal:
                content = [{"text": content}]
            messages.append({"role": role_name, "content": content})

    # 构建当前消息
    if is_multimodal:
        content = [{"text": prompt}]
        if files:
            for f in files:
                ext = f.original_name.rsplit('.', 1)[-1].lower() if '.' in f.original_name else ''
                url = f.oss_url
                if ext in _VIDEO_EXTS:
                    content.append({"video": url})
                elif ext in _IMAGE_EXTS:
                    content.append({"image": url})
                else:
                    content.append({"text": f"\n[文件: {f.original_name}] {url}"})
    else:
        content = prompt
        if files:
            lines = [f"[文件: {f.original_name}] {f.oss_url}" for f in files]
            content = f"{prompt}\n\n用户上传了以下文件：\n" + "\n".join(lines)

    messages.append({"role": "user", "content": content})
    return messages


def _extract_content(response, is_multimodal: bool) -> str:
    """从响应中提取文本内容。"""
    msg = response.output.choices[0].message
    if is_multimodal:
        content_list = msg.content
        if isinstance(content_list, list) and len(content_list) > 0:
            return content_list[0].get("text", "") or ""
        return ""
    return msg.content or ""


def call_qwen(prompt: str, api_key: str, model_name: str, history_records: List = None, files: list = None) -> dict:
    """调用通义千问 API，返回回答文本和 token 用量。"""
    is_multimodal = _needs_multimodal(model_name)
    messages = _build_messages(history_records, prompt, files or [], is_multimodal)

    try:
        if is_multimodal:
            response = MultiModalConversation.call(
                api_key=api_key,
                model=model_name,
                messages=messages,
                enable_thinking=False,
            )
        else:
            response = Generation.call(
                api_key=api_key,
                model=model_name,
                messages=messages,
                result_format="message",
            )
        if response.status_code == 200:
            content = _extract_content(response, is_multimodal)
            usage = response.usage
            return {
                "content": content,
                "prompt_tokens": usage.input_tokens if usage else 0,
                "completion_tokens": usage.output_tokens if usage else 0,
                "success": True,
            }
        else:
            return {
                "content": f"调用模型失败: {response.message}",
                "prompt_tokens": 0,
                "completion_tokens": 0,
                "success": False,
                "error": response.message,
            }
    except Exception as e:
        return {
            "content": f"调用模型异常: {str(e)}",
            "prompt_tokens": 0,
            "completion_tokens": 0,
            "success": False,
            "error": str(e),
        }


def call_qwen_stream(prompt: str, api_key: str, model_name: str, history_records: List = None, files: list = None):
    """流式调用通义千问 API，逐 token 生成文本。
    通过 usage_out[0] 返回 token 用量信息 {prompt_tokens, completion_tokens}。
    """
    usage_out = [None]
    is_multimodal = _needs_multimodal(model_name)
    messages = _build_messages(history_records, prompt, files or [], is_multimodal)

    def _generate():
        try:
            if is_multimodal:
                responses = MultiModalConversation.call(
                    api_key=api_key,
                    model=model_name,
                    messages=messages,
                    stream=True,
                    incremental_output=True,
                    enable_thinking=False,
                )
            else:
                responses = Generation.call(
                    api_key=api_key,
                    model=model_name,
                    messages=messages,
                    result_format="message",
                    stream=True,
                    incremental_output=True,
                )
            for resp in responses:
                if resp.status_code == 200:
                    text = _extract_content(resp, is_multimodal)
                    if text:
                        yield text
                    if resp.usage:
                        usage_out[0] = {
                            "prompt_tokens": resp.usage.input_tokens or 0,
                            "completion_tokens": resp.usage.output_tokens or 0,
                        }
                else:
                    yield f"\n[错误: {resp.message}]"
                    break
        except Exception as e:
            yield f"\n[异常: {str(e)}]"

    return _generate(), usage_out


def _sse(data: dict) -> str:
    return f"data: {json.dumps(data, ensure_ascii=False)}\n\n"


def _get_active_model(db: Session) -> tuple:
    """从数据库获取当前启用的模型名称和 API Key，fallback 到 config.py 默认值。"""
    cfg = (
        db.query(ModelConfig)
        .filter(ModelConfig.is_default == 1, ModelConfig.status == 1)
        .first()
    )
    if cfg:
        return cfg.model_name, cfg.api_key
    return DEFAULT_MODEL, DASHSCOPE_API_KEY


def _get_files_for_context(db: Session, user_id: int, file_ids: List[int]) -> list:
    """根据文件 ID 列表查询文件记录（按 user_id 校验权限）。"""
    if not file_ids:
        return []
    return (
        db.query(ChatFile)
        .filter(ChatFile.id.in_(file_ids), ChatFile.user_id == user_id)
        .all()
    )


def _link_files_to_record(db: Session, file_ids: List[int], record_id: int):
    """将文件关联到指定聊天记录。"""
    if not file_ids:
        return
    db.query(ChatFile).filter(ChatFile.id.in_(file_ids)).update(
        {"record_id": record_id}, synchronize_session=False
    )


# ---- 文件上传 ----
@router.post("/upload", response_model=FileInfo)
async def upload_file(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # 校验文件
    content = await file.read()
    error = validate_file(file.filename or "unknown", len(content))
    if error:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=error)

    # 上传到 OSS
    result = upload_to_oss(content, file.filename or "unknown")

    # 保存到数据库（暂时不关联具体 record）
    file_record = ChatFile(
        session_id="",       # 发送消息时再关联
        user_id=current_user.id,
        original_name=file.filename or "unknown",
        oss_url=result["oss_url"],
        file_size=len(content),
        file_type=file.content_type or "",
    )
    db.add(file_record)
    db.commit()
    db.refresh(file_record)

    return FileInfo(
        id=file_record.id,
        original_name=file_record.original_name,
        oss_url=file_record.oss_url,
        file_size=file_record.file_size,
        file_type=file_record.file_type or "",
        create_time=file_record.create_time,
    )


@router.post("/stream")
def stream_message(
    req: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # 1. 获取或创建会话
    session = None
    if req.session_id:
        session = (
            db.query(ChatSession)
            .filter(ChatSession.session_id == req.session_id,
                    ChatSession.user_id == current_user.id,
                    ChatSession.status == 1)
            .first()
        )
        if not session:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="会话不存在")

    if not session:
        title = req.message[:30] + ("..." if len(req.message) > 30 else "")
        session = ChatSession(
            user_id=current_user.id,
            session_id=generate_session_id(),
            title=title,
        )
        db.add(session)
        db.commit()
        db.refresh(session)

    # 检查 Token 配额
    if not _check_token_quota(current_user):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Token 配额已用完，请联系管理员")

    # 2. 获取启用的模型配置
    model_name, api_key = _get_active_model(db)

    # 3. 保存用户提问
    # 查询关联文件（用于传给 LLM）
    context_files = _get_files_for_context(db, current_user.id, req.file_ids or [])

    user_record = ChatRecord(
        session_id=session.session_id,
        role=ROLE_USER,
        content=req.message,
        model_name=model_name,
    )
    db.add(user_record)
    db.commit()
    db.refresh(user_record)

    # 关联文件到会话和记录
    if req.file_ids:
        db.query(ChatFile).filter(ChatFile.id.in_(req.file_ids)).update(
            {"session_id": session.session_id, "record_id": user_record.id},
            synchronize_session=False,
        )
        db.commit()

    # 3. 获取历史记录
    history = (
        db.query(ChatRecord)
        .filter(ChatRecord.session_id == session.session_id)
        .order_by(ChatRecord.create_time.asc())
        .all()
    )

    user_info = {
        "id": user_record.id,
        "session_id": user_record.session_id,
        "role": user_record.role,
        "content": user_record.content,
        "model_name": user_record.model_name,
        "prompt_tokens": 0,
        "completion_tokens": 0,
        "create_time": user_record.create_time.isoformat(),
    }

    def generate():
        yield _sse({"type": "meta", "session_id": session.session_id, "user_record": user_info})

        full_content = ""
        request_time = datetime.utcnow()
        stream_error = None

        gen, usage_out = call_qwen_stream(req.message, api_key, model_name, history_records=history[:-1], files=context_files)
        for token in gen:
            if token.startswith("\n[错误") or token.startswith("\n[异常"):
                stream_error = token.strip()
                yield _sse({"type": "error", "message": stream_error})
            else:
                full_content += token
                yield _sse({"type": "token", "content": token})

        response_time = datetime.utcnow()
        usage_info = usage_out[0] or {"prompt_tokens": 0, "completion_tokens": 0}

        # 保存到数据库
        save_db = SessionLocal()
        try:
            assistant_record = ChatRecord(
                session_id=session.session_id,
                role=ROLE_ASSISTANT,
                content=full_content,
                model_name=model_name,
                prompt_tokens=usage_info["prompt_tokens"],
                completion_tokens=usage_info["completion_tokens"],
            )
            save_db.add(assistant_record)
            save_db.commit()
            save_db.refresh(assistant_record)

            api_log = ApiLog(
                user_id=current_user.id,
                session_id=session.session_id,
                model=model_name,
                prompt_tokens=usage_info["prompt_tokens"],
                completion_tokens=usage_info["completion_tokens"],
                status="error" if stream_error else "success",
                error_message=stream_error,
                request_time=request_time,
                response_time=response_time,
            )
            save_db.add(api_log)
            save_db.query(ChatSession).filter(
                ChatSession.session_id == session.session_id
            ).update({"update_time": datetime.utcnow()})

            # 扣减 Token 额度
            tokens_used = usage_info["prompt_tokens"] + usage_info["completion_tokens"]
            if tokens_used > 0 and current_user.remaining_tokens != -1:
                save_db.query(User).filter(User.id == current_user.id).update(
                    {"remaining_tokens": User.remaining_tokens - tokens_used},
                    synchronize_session=False,
                )
                current_user.remaining_tokens -= tokens_used

            save_db.commit()

            record_info = {
                "id": assistant_record.id,
                "session_id": assistant_record.session_id,
                "role": assistant_record.role,
                "content": assistant_record.content,
                "model_name": assistant_record.model_name,
                "prompt_tokens": assistant_record.prompt_tokens or 0,
                "completion_tokens": assistant_record.completion_tokens or 0,
                "create_time": assistant_record.create_time.isoformat(),
            }
        except Exception as e:
            record_info = None
        finally:
            save_db.close()

        yield _sse({"type": "done", "session_id": session.session_id, "record": record_info})

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.post("/send", response_model=ChatResponse)
def send_message(
    req: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # 1. 获取或创建会话
    session = None
    if req.session_id:
        session = (
            db.query(ChatSession)
            .filter(ChatSession.session_id == req.session_id,
                    ChatSession.user_id == current_user.id,
                    ChatSession.status == 1)
            .first()
        )
        if not session:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="会话不存在")

    if not session:
        # 用用户问题的前30个字符作为会话标题
        title = req.message[:30] + ("..." if len(req.message) > 30 else "")
        session = ChatSession(
            user_id=current_user.id,
            session_id=generate_session_id(),
            title=title,
        )
        db.add(session)
        db.commit()
        db.refresh(session)

    # 检查 Token 配额
    if not _check_token_quota(current_user):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Token 配额已用完，请联系管理员")

    # 2. 获取启用的模型配置
    model_name, api_key = _get_active_model(db)

    # 3. 保存用户提问记录
    # 查询关联文件（用于传给 LLM）
    context_files = _get_files_for_context(db, current_user.id, req.file_ids or [])

    user_record = ChatRecord(
        session_id=session.session_id,
        role=ROLE_USER,
        content=req.message,
        model_name=model_name,
    )
    db.add(user_record)
    db.commit()
    db.refresh(user_record)

    # 关联文件
    if req.file_ids:
        db.query(ChatFile).filter(ChatFile.id.in_(req.file_ids)).update(
            {"session_id": session.session_id, "record_id": user_record.id},
            synchronize_session=False,
        )
        db.commit()

    # 3. 获取历史记录作为上下文
    history = (
        db.query(ChatRecord)
        .filter(ChatRecord.session_id == session.session_id)
        .order_by(ChatRecord.create_time.asc())
        .all()
    )

    # 4. 调用大模型
    request_time = datetime.utcnow()
    result = call_qwen(req.message, api_key, model_name, history_records=history[:-1], files=context_files)
    response_time = datetime.utcnow()

    # 5. 保存助手回复记录
    assistant_record = ChatRecord(
        session_id=session.session_id,
        role=ROLE_ASSISTANT,
        content=result["content"],
        model_name=model_name,
        prompt_tokens=result.get("prompt_tokens", 0),
        completion_tokens=result.get("completion_tokens", 0),
    )
    db.add(assistant_record)
    db.commit()
    db.refresh(assistant_record)

    # 6. 记录 API 日志
    api_log = ApiLog(
        user_id=current_user.id,
        session_id=session.session_id,
        model=model_name,
        prompt_tokens=result.get("prompt_tokens", 0),
        completion_tokens=result.get("completion_tokens", 0),
        status="success" if result["success"] else "error",
        error_message=result.get("error"),
        request_time=request_time,
        response_time=response_time,
    )
    db.add(api_log)
    db.commit()

    # 扣减 Token 额度
    tokens_used = result.get("prompt_tokens", 0) + result.get("completion_tokens", 0)
    if tokens_used > 0 and current_user.remaining_tokens != -1:
        current_user.remaining_tokens -= tokens_used
        db.commit()

    # 7. 更新会话的 update_time
    session.update_time = datetime.utcnow()
    db.commit()

    return ChatResponse(
        session_id=session.session_id,
        assistant=RecordInfo(
            id=assistant_record.id,
            session_id=assistant_record.session_id,
            role=assistant_record.role,
            content=assistant_record.content,
            model_name=assistant_record.model_name,
            prompt_tokens=assistant_record.prompt_tokens,
            completion_tokens=assistant_record.completion_tokens,
            create_time=assistant_record.create_time,
        ),
        user_message=RecordInfo(
            id=user_record.id,
            session_id=user_record.session_id,
            role=user_record.role,
            content=user_record.content,
            model_name=user_record.model_name,
            prompt_tokens=user_record.prompt_tokens,
            completion_tokens=user_record.completion_tokens,
            create_time=user_record.create_time,
        ),
    )


# ---- 文件查询 ----
@router.get("/sessions/{session_id}/files", response_model=List[FileInfo])
def get_session_files(
    session_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    files = (
        db.query(ChatFile)
        .filter(ChatFile.session_id == session_id,
                ChatFile.user_id == current_user.id)
        .order_by(ChatFile.create_time.desc())
        .all()
    )
    return [
        FileInfo(
            id=f.id,
            original_name=f.original_name,
            oss_url=f.oss_url,
            file_size=f.file_size,
            file_type=f.file_type or "",
            create_time=f.create_time,
        )
        for f in files
    ]


@router.get("/sessions", response_model=List[SessionInfo])
def list_sessions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sessions = (
        db.query(ChatSession)
        .filter(ChatSession.user_id == current_user.id, ChatSession.status == 1)
        .order_by(ChatSession.update_time.desc())
        .all()
    )
    return [
        SessionInfo(
            id=s.id,
            session_id=s.session_id,
            title=s.title,
            create_time=s.create_time,
            update_time=s.update_time,
            status=s.status,
        )
        for s in sessions
    ]


@router.get("/sessions/{session_id}", response_model=SessionDetail)
def get_session(
    session_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session = (
        db.query(ChatSession)
        .filter(ChatSession.session_id == session_id,
                ChatSession.user_id == current_user.id,
                ChatSession.status == 1)
        .first()
    )
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="会话不存在")

    records = (
        db.query(ChatRecord)
        .filter(ChatRecord.session_id == session.session_id)
        .order_by(ChatRecord.create_time.asc())
        .all()
    )
    return SessionDetail(
        id=session.id,
        session_id=session.session_id,
        title=session.title,
        create_time=session.create_time,
        update_time=session.update_time,
        status=session.status,
        records=[
            RecordInfo(
                id=r.id,
                session_id=r.session_id,
                role=r.role,
                content=r.content,
                model_name=r.model_name,
                prompt_tokens=r.prompt_tokens,
                completion_tokens=r.completion_tokens,
                create_time=r.create_time,
            )
            for r in records
        ],
    )


# ---- Token 消耗记录 ----
@router.get("/token-logs", response_model=TokenLogPage)
def get_token_logs(
    page: int = 1,
    page_size: int = 20,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    total = (
        db.query(sa_func.count(ApiLog.id))
        .filter(ApiLog.user_id == current_user.id)
        .scalar()
    )
    logs = (
        db.query(ApiLog)
        .filter(ApiLog.user_id == current_user.id)
        .order_by(ApiLog.request_time.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    import math
    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": max(1, math.ceil(total / page_size)),
        "items": [TokenLogInfo(
            id=log.id,
            session_id=log.session_id,
            model=log.model or "",
            prompt_tokens=log.prompt_tokens or 0,
            completion_tokens=log.completion_tokens or 0,
            status=log.status or "success",
            request_time=log.request_time,
        ) for log in logs],
    }
