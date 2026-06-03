@echo off
chcp 65001 >nul
REM =============================================================
REM LLM 问答系统 - 本地构建 & 打包脚本 (Windows)
REM 运行: 双击运行或在终端执行 local_build.bat
REM 生成: llm-qa-deploy.tar.gz (上传到服务器 /www/wwwroot/)
REM ============================================================

setlocal enabledelayedexpansion

set PROJECT_DIR=%~dp0..
set PACK_NAME=llm-qa
set OUTPUT_TAR=%PROJECT_DIR%\%PACK_NAME%-deploy.tar.gz
set STAGING=%PROJECT_DIR%\%PACK_NAME%

echo ============================================
echo   LLM 问答系统 - 本地构建 ^& 打包
echo ============================================

REM ---- 1. 构建前端 ----
echo.
echo [1/4] 构建前端...

cd /d "%PROJECT_DIR%\frontend"
if not exist "node_modules" (
    echo   安装前端依赖...
    call npm install
)
echo   构建中...
call npm run build
if %errorlevel% neq 0 (
    echo   错误: 前端构建失败！
    pause
    exit /b 1
)
echo   前端构建完成

REM ---- 2. 构建管理后台 ----
echo.
echo [2/4] 构建管理后台...

cd /d "%PROJECT_DIR%\admin"
if not exist "node_modules" (
    echo   安装管理后台依赖...
    call npm install
)
echo   构建中...
call npm run build
if %errorlevel% neq 0 (
    echo   错误: 管理后台构建失败！
    pause
    exit /b 1
)
echo   管理后台构建完成

REM ---- 3. 整理文件 ----
echo.
echo [3/4] 整理部署文件...

if exist "%STAGING%" rmdir /s /q "%STAGING%"

mkdir "%STAGING%"

echo   复制后端代码...
xcopy /E /I /Q "%PROJECT_DIR%\backend" "%STAGING%\backend" >nul
REM 清理 __pycache__
for /d /r "%STAGING%\backend" %%d in (__pycache__) do @if exist "%%d" rmdir /s /q "%%d" 2>nul

echo   复制前端构建产物...
xcopy /E /I /Q "%PROJECT_DIR%\frontend\dist" "%STAGING%\frontend\dist" >nul

echo   复制管理后台构建产物...
xcopy /E /I /Q "%PROJECT_DIR%\admin\dist" "%STAGING%\admin\dist" >nul

echo   复制部署脚本...
xcopy /E /I /Q "%PROJECT_DIR%\deploy" "%STAGING%\deploy" >nul
REM 避免递归复制
if exist "%STAGING%\deploy\%PACK_NAME%" rmdir /s /q "%STAGING%\deploy\%PACK_NAME%" 2>nul

REM ---- 4. 打包 ----
echo.
echo [4/4] 打包...

where tar >nul 2>&1
if %errorlevel% equ 0 (
    cd /d "%PROJECT_DIR%"
    if exist "%OUTPUT_TAR%" del /f /q "%OUTPUT_TAR%"
    tar -czf "%OUTPUT_TAR%" "%PACK_NAME%"
    if exist "%OUTPUT_TAR%" (
        echo   打包完成: %OUTPUT_TAR%
        rmdir /s /q "%STAGING%" 2>nul
    ) else (
        echo   警告: 打包失败，文件保留在 %STAGING%
    )
) else (
    echo   未找到 tar 命令，请手动压缩 %STAGING% 目录
    echo   （Windows 10 1803+ 内置 tar，或安装 7-Zip/WinRAR）
)

echo.
echo ============================================
echo   构建完成！
echo ============================================
echo.
echo   上传到服务器:
echo     scp %PACK_NAME%-deploy.tar.gz root@你的IP:/www/wwwroot/
echo.
echo   服务器上执行:
echo     cd /www/wwwroot
echo     tar -xzf %PACK_NAME%-deploy.tar.gz
echo     cd %PACK_NAME%
echo     sudo bash deploy/server_setup.sh
echo.

endlocal
pause
