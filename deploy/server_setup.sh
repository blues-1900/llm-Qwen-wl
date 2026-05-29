#!/bin/bash
# ============================================================
# LLM 问答系统 - 服务器一键部署脚本（宝塔面板适配版）
# 在云服务器上执行：chmod +x server_setup.sh && sudo bash server_setup.sh
# 支持：宝塔面板 (aaPanel/BT Panel)、标准 CentOS/Ubuntu
# ============================================================

set -e

# ---- 自动检测项目目录 ----
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

# ---- 配置变量 ----
APP_USER="www"
PYTHON_BIN="python3"
MYSQL_USER="root"
MYSQL_PASS=""
DB_NAME="llm_qa"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo "============================================"
echo "  LLM 问答系统 - 服务器部署"
echo "============================================"
echo "  项目目录: $PROJECT_DIR"

# ---- 1. 检查基础环境 ----
echo ""
echo "[1/6] 检查环境..."

# --- 自动查找最佳 Python 版本 ---
# 优先级: python3.12 > python3.11 > ... > python3.8 > 系统 python3 > 宝塔 pyenv
PYTHON_BIN=""
PIP_BIN=""

find_python() {
    # 1) 先从 PATH 搜索
    local candidate
    for candidate in python3.12 python3.11 python3.10 python3.9 python3.8 python3; do
        local found
        found=$(command -v "$candidate" 2>/dev/null)
        if [ -n "$found" ]; then
            local ver
            ver=$($found -c "import sys; print(f'{sys.version_info.major}.{sys.version_info.minor}')" 2>/dev/null || echo "0.0")
            local major minor
            major=$(echo "$ver" | cut -d. -f1)
            minor=$(echo "$ver" | cut -d. -f2)
            if [ "$major" -eq 3 ] && [ "$minor" -ge 8 ]; then
                echo "$found|$ver"
                return 0
            fi
        fi
    done

    # 2) 搜索宝塔 Python 项目管理器安装的版本
    for versions_dir in "/www/server/pyporject_evn/versions" "/www/server/panel/pyenv/versions"; do
        if [ -d "$versions_dir" ]; then
            # 按版本倒序（新版本优先）
            for ver_dir in $(ls -1 "$versions_dir" 2>/dev/null | sort -t. -k1,1nr -k2,2nr -k3,3nr); do
                local py_bin="$versions_dir/$ver_dir/bin/python3"
                if [ -f "$py_bin" ]; then
                    local ver
                    ver=$($py_bin -c "import sys; print(f'{sys.version_info.major}.{sys.version_info.minor}')" 2>/dev/null || echo "0.0")
                    local major minor
                    major=$(echo "$ver" | cut -d. -f1)
                    minor=$(echo "$ver" | cut -d. -f2)
                    if [ "$major" -eq 3 ] && [ "$minor" -ge 8 ]; then
                        echo "$py_bin|$ver"
                        return 0
                    fi
                fi
            done
        fi
    done
    return 1
}

# 尝试找到 Python 3.8+
FOUND=$(find_python)
if [ -n "$FOUND" ]; then
    PYTHON_BIN=$(echo "$FOUND" | cut -d'|' -f1)
    PYTHON_VERSION=$(echo "$FOUND" | cut -d'|' -f2)
    echo "  找到 Python: $PYTHON_BIN ($PYTHON_VERSION)"
else
    # 回退到宝塔面板 Python（可能是 3.7）
    BT_PYTHON="/www/server/panel/pyenv/bin/python3"
    if [ -f "$BT_PYTHON" ]; then
        BT_VER=$($BT_PYTHON --version 2>&1 | grep -oP '\d+\.\d+' | head -1)
        echo "  回退到宝塔面板 Python: $BT_PYTHON ($BT_VER)"
        PYTHON_BIN="$BT_PYTHON"
        PYTHON_VERSION="$BT_VER"
    else
        echo -e "${RED}错误: 未找到 Python 3.8+，请安装 Python 3.8 或更高版本${NC}"
        exit 1
    fi
fi

# 同步设置 pip
PIP_BIN="${PYTHON_BIN%python3*}pip3"
if [ ! -f "$PIP_BIN" ]; then
    PIP_BIN="${PYTHON_BIN%python*}pip3"
fi
if ! $PIP_BIN --version &>/dev/null 2>&1; then
    PIP_BIN=$(dirname "$PYTHON_BIN")/pip3
fi
if ! $PIP_BIN --version &>/dev/null 2>&1; then
    echo "  安装 pip..."
    $PYTHON_BIN -m ensurepip --upgrade 2>/dev/null || true
    PIP_BIN=$(dirname "$PYTHON_BIN")/pip3
fi

PYTHON_MAJOR=$(echo "$PYTHON_VERSION" | cut -d. -f1)
PYTHON_MINOR=$(echo "$PYTHON_VERSION" | cut -d. -f2)

echo "  使用: Python $PYTHON_VERSION (路径: $PYTHON_BIN)"

if [ "$PYTHON_MAJOR" -lt 3 ] || ([ "$PYTHON_MAJOR" -eq 3 ] && [ "$PYTHON_MINOR" -lt 7 ]); then
    echo -e "${RED}错误: Python 版本过低，需要 3.7+${NC}"
    exit 1
fi
echo -e "  ${GREEN}Python 版本检查通过${NC}"

# --- MySQL ---
if ! command -v mysql &>/dev/null; then
    echo -e "${RED}错误: 未找到 mysql 客户端${NC}"
    exit 1
fi

MYSQL_VERSION=$(mysql --version 2>/dev/null | grep -oP '\d+\.\d+\.\d+' | head -1 || echo "0.0.0")
echo "  MySQL 版本: $MYSQL_VERSION"

MYSQL_MAJOR=$(echo "$MYSQL_VERSION" | cut -d. -f1)
MYSQL_MINOR=$(echo "$MYSQL_VERSION" | cut -d. -f2)

if [ "$MYSQL_MAJOR" -eq 5 ] && [ "$MYSQL_MINOR" -lt 7 ]; then
    echo -e "  ${YELLOW}警告: MySQL $MYSQL_VERSION 版本较老${NC}"
    echo "  建议通过宝塔面板「软件商店」升级 MySQL 到 8.0"
    echo "  5.6 基本功能可用，但可能遇到字符集兼容问题"
fi

# --- 宝塔面板环境：跳过 Nginx 安装（已由面板管理） ---
if [ -f "/www/server/nginx/sbin/nginx" ]; then
    echo "  检测到宝塔 Nginx，将直接使用面板配置"
    USE_BT_NGINX=true
else
    USE_BT_NGINX=false
    if ! command -v nginx &>/dev/null; then
        echo "提示: 未安装 Nginx，正在安装..."
        if command -v apt-get &>/dev/null; then
            apt-get update && apt-get install -y nginx
        elif command -v yum &>/dev/null; then
            yum install -y nginx
        fi
    fi
    echo "  Nginx: $(nginx -v 2>&1)"
fi

# --- 检查项目结构 ---
if [ ! -d "$PROJECT_DIR/backend" ]; then
    echo -e "${RED}错误: 找不到 backend 目录${NC}"
    echo "  当前目录结构:"
    ls -la "$PROJECT_DIR/"
    exit 1
fi
echo -e "  ${GREEN}项目结构检查通过${NC}"

# ---- 2. 安装 Python 依赖 ----
echo ""
echo "[2/6] 安装 Python 依赖..."

cd "$PROJECT_DIR/backend"

# 先升级 pip（旧版本无法解析新依赖）
echo "  升级 pip..."
$PYTHON_BIN -m pip install --upgrade pip -i https://mirrors.aliyun.com/pypi/simple/ --quiet 2>/dev/null || \
$PYTHON_BIN -m pip install --upgrade pip --quiet

echo "  安装项目依赖..."
$PIP_BIN install -r requirements.txt -i https://mirrors.aliyun.com/pypi/simple/ 2>/dev/null || \
$PIP_BIN install -r requirements.txt

echo -e "  ${GREEN}Python 依赖安装完成${NC}"

# ---- 3. 初始化 MySQL 数据库 ----
echo ""
echo "[3/6] 初始化数据库..."

if [ -z "$MYSQL_PASS" ]; then
    read -rsp "请输入 MySQL root 密码: " MYSQL_PASS
    echo ""
fi

# 尝试创建数据库（MySQL 5.6 可能不支持 IF NOT EXISTS 配合 utf8mb4_unicode_ci）
mysql -u"$MYSQL_USER" -p"$MYSQL_PASS" << SQL 2>/dev/null
CREATE DATABASE IF NOT EXISTS $DB_NAME CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
SQL
echo "  数据库 $DB_NAME 已就绪"

# 导入表结构
if [ -f "$PROJECT_DIR/backend/init_db.sql" ]; then
    mysql -u"$MYSQL_USER" -p"$MYSQL_PASS" "$DB_NAME" < "$PROJECT_DIR/backend/init_db.sql" 2>/dev/null
    echo "  表结构已初始化"
else
    echo "  init_db.sql 不存在，将依赖 SQLAlchemy 自动建表"
fi

# ---- 4. 配置环境变量 ----
echo ""
echo "[4/6] 配置环境变量..."

ENV_FILE="$PROJECT_DIR/.env"

if [ ! -f "$ENV_FILE" ]; then
    SECRET_KEY=$($PYTHON_BIN -c "import secrets; print(secrets.token_hex(32))")
    echo "  已生成随机 SECRET_KEY"

    read -rp "请输入 DashScope API Key (通义千问): " DASHSCOPE_KEY

    cat > "$ENV_FILE" << EOF
DATABASE_URL=mysql+pymysql://${MYSQL_USER}:${MYSQL_PASS}@localhost:3306/${DB_NAME}
SECRET_KEY=${SECRET_KEY}
DASHSCOPE_API_KEY=${DASHSCOPE_KEY}
EOF
    echo -e "  ${GREEN}配置文件已创建: $ENV_FILE${NC}"
else
    echo "  配置文件已存在，跳过"
fi

# ---- 5. 安装 systemd 服务 ----
echo ""
echo "[5/6] 安装 systemd 服务..."

PYTHON_PATH=$PYTHON_BIN

# 确保运行用户存在
if ! id "$APP_USER" &>/dev/null; then
    echo "  创建用户 $APP_USER..."
    useradd -r -s /sbin/nologin "$APP_USER" 2>/dev/null || true
fi

cat > /etc/systemd/system/llm-qa.service << SERVICE_EOF
[Unit]
Description=LLM Q&A System (FastAPI)
After=network.target mysqld.service
Wants=mysqld.service

[Service]
Type=simple
User=$APP_USER
Group=$APP_USER
WorkingDirectory=$PROJECT_DIR/backend
EnvironmentFile=$PROJECT_DIR/.env
ExecStart=$PYTHON_PATH -m uvicorn main:app --host 127.0.0.1 --port 8000 --workers 1
Restart=always
RestartSec=5
StandardOutput=journal
StandardError=journal
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
SERVICE_EOF

systemctl daemon-reload
systemctl enable llm-qa
echo -e "  ${GREEN}systemd 服务已注册${NC}"

# ---- 6. 配置 Nginx ----
echo ""
echo "[6/6] 配置 Nginx..."

if [ "$USE_BT_NGINX" = true ]; then
    echo ""
    echo "  ============ 宝塔面板 Nginx 配置 ============"
    echo ""
    echo "  请按以下步骤在宝塔面板中完成配置："
    echo ""
    echo "  1. 打开宝塔面板 → 网站 → 添加站点"
    echo "     (如果没有域名，随便填一个，之后用IP访问)"
    echo ""
    echo "  2. 站点设置 → 配置文件，替换为以下内容："
    echo ""
    echo "  ============================================"
    
    cat "$PROJECT_DIR/deploy/nginx.conf" | sed "s|/opt/llm-qa|$PROJECT_DIR|g"
    
    echo "  ============================================"
    echo ""
    echo "  3. 保存后，在宝塔面板中重启 Nginx"
    echo ""
    echo "  或者直接运行以下命令（跳过面板）："
    echo "    cp $PROJECT_DIR/deploy/nginx.conf /www/server/panel/vhost/nginx/llm-qa.conf"
    echo "    sed -i 's|/opt/llm-qa|$PROJECT_DIR|g' /www/server/panel/vhost/nginx/llm-qa.conf"
    echo "    /etc/init.d/nginx reload"
    echo ""
else
    if [ -d "/etc/nginx/sites-available" ]; then
        NGINX_CONF="/etc/nginx/sites-available/llm-qa"
        NGINX_ENABLED="/etc/nginx/sites-enabled/llm-qa"
    elif [ -d "/etc/nginx/conf.d" ]; then
        NGINX_CONF="/etc/nginx/conf.d/llm-qa.conf"
        NGINX_ENABLED=""
    fi

    sed "s|/opt/llm-qa|$PROJECT_DIR|g" "$PROJECT_DIR/deploy/nginx.conf" > "$NGINX_CONF"
    echo "  Nginx 配置已写入: $NGINX_CONF"

    if [ -n "$NGINX_ENABLED" ] && [ ! -e "$NGINX_ENABLED" ]; then
        ln -sf "$NGINX_CONF" "$NGINX_ENABLED"
    fi

    if nginx -t 2>&1; then
        systemctl reload nginx
        echo -e "  ${GREEN}Nginx 配置已生效${NC}"
    else
        echo -e "  ${RED}Nginx 配置有误，请检查${NC}"
    fi
fi

# 赋予权限
chown -R "$APP_USER":"$APP_USER" "$PROJECT_DIR" 2>/dev/null || true
chmod -R 755 "$PROJECT_DIR" 2>/dev/null || true

# ---- 启动服务 ----
echo ""
echo "============================================"
echo "  部署完成！正在启动服务..."
echo "============================================"

systemctl restart llm-qa 2>/dev/null || echo "  (请手动启动: systemctl start llm-qa)"

sleep 2
if systemctl is-active --quiet llm-qa 2>/dev/null; then
    echo ""
    echo -e "  ${GREEN}服务状态: 运行中 ✓${NC}"
    echo "  查看日志: journalctl -u llm-qa -f"
else
    echo ""
    echo -e "  ${YELLOW}服务状态检查:$(systemctl status llm-qa 2>&1 | head -5)${NC}"
    echo "  如果启动失败，查看日志: journalctl -u llm-qa -n 30"
fi

echo ""
echo "  ============ 常用管理命令 ============"
echo "  查看服务:  systemctl status llm-qa"
echo "  实时日志:  journalctl -u llm-qa -f"
echo "  重启服务:  systemctl restart llm-qa"
echo ""
echo "  默认管理员: admin / admin123"
echo "  （通过 /admin/ 路径访问管理后台）"
echo ""
