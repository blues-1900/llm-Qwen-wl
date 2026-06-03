import os
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from database import engine, Base
from routers import auth_router, chat_router, admin_router

# 创建数据库表
Base.metadata.create_all(bind=engine)

app = FastAPI(title="LLM 问答系统", version="1.0.0")

# CORS 配置 (允许前端跨域访问)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 注册路由
app.include_router(auth_router.router)
app.include_router(chat_router.router)
app.include_router(admin_router.router)

# 前端构建产物目录
FRONTEND_DIST = os.path.join(os.path.dirname(os.path.dirname(__file__)), "frontend", "dist")
ADMIN_DIST = os.path.join(os.path.dirname(os.path.dirname(__file__)), "admin", "dist")

# 挂载前端静态资源
if os.path.isdir(os.path.join(FRONTEND_DIST, "assets")):
    app.mount("/assets", StaticFiles(directory=os.path.join(FRONTEND_DIST, "assets")), name="assets")

# 挂载 admin 静态资源 (注意: 必须在 /admin/{path} 路由之前挂载)
if os.path.isdir(os.path.join(ADMIN_DIST, "assets")):
    app.mount("/admin/assets", StaticFiles(directory=os.path.join(ADMIN_DIST, "assets")), name="admin_assets")


@app.get("/favicon.svg", include_in_schema=False)
def favicon():
    favicon_path = os.path.join(FRONTEND_DIST, "favicon.svg")
    if os.path.isfile(favicon_path):
        return FileResponse(favicon_path)
    return FileResponse(os.path.join(os.path.dirname(FRONTEND_DIST), "public", "favicon.svg"))


@app.get("/logo.png", include_in_schema=False)
def logo():
    logo_path = os.path.join(FRONTEND_DIST, "logo.png")
    if os.path.isfile(logo_path):
        return FileResponse(logo_path, media_type="image/png")
    # Fallback to public directory
    public_logo = os.path.join(os.path.dirname(FRONTEND_DIST), "public", "logo.png")
    if os.path.isfile(public_logo):
        return FileResponse(public_logo, media_type="image/png")
    return FileResponse(os.path.join(FRONTEND_DIST, "favicon.svg"))


@app.get("/admin/logo.png", include_in_schema=False)
def admin_logo():
    logo_path = os.path.join(ADMIN_DIST, "logo.png")
    if os.path.isfile(logo_path):
        return FileResponse(logo_path, media_type="image/png")
    public_logo = os.path.join(os.path.dirname(ADMIN_DIST), "public", "logo.png")
    if os.path.isfile(public_logo):
        return FileResponse(public_logo, media_type="image/png")
    # Fallback to frontend logo
    frontend_logo = os.path.join(FRONTEND_DIST, "logo.png")
    if os.path.isfile(frontend_logo):
        return FileResponse(frontend_logo, media_type="image/png")
    return {"message": "Logo not found"}


# Admin SPA — 必须注册在 catch-all 之前
@app.get("/admin", include_in_schema=False)
@app.get("/admin/{full_path:path}", include_in_schema=False)
async def serve_admin_spa(full_path: str = ""):
    """Admin SPA fallback: /admin/** 返回 admin/index.html"""
    index_path = os.path.join(ADMIN_DIST, "index.html")
    if os.path.isfile(index_path):
        return FileResponse(index_path)
    return {"message": "Admin 前端未构建，请先运行 npm run build 构建 admin 项目"}


@app.get("/{full_path:path}", include_in_schema=False)
async def serve_spa(full_path: str):
    """SPA fallback: 所有非 API、非 /admin 路由返回前端 index.html"""
    index_path = os.path.join(FRONTEND_DIST, "index.html")
    if os.path.isfile(index_path):
        return FileResponse(index_path)
    return {"message": "LLM 问答系统 API 运行中"}
