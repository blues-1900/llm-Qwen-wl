@echo off
chcp 65001 >nul
echo ============================================
echo   LLM 问答系统 - 后端启动
echo ============================================

:: 设置通义千问 API Key（替换为你的真实 Key）
:: 获取 Key: https://dashscope.console.aliyun.com/apiKey
if "%DASHSCOPE_API_KEY%"=="" (
    echo [警告] 未设置 DASHSCOPE_API_KEY 环境变量
    echo 请编辑此文件或在终端中设置:
    echo   set DASHSCOPE_API_KEY=你的API_KEY
    echo.
    echo 现在将以占位符 Key 启动，聊天功能将不可用
)

cd /d "%~dp0backend"
python -m uvicorn main:app --host 0.0.0.0 --port 8000
pause
