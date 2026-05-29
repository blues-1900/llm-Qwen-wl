from .auth_router import router as auth_router_router
from .chat_router import router as chat_router_router

# 为了兼容 main.py 中的 import
from . import auth_router
from . import chat_router
