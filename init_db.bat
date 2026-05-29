@echo off
chcp 65001 >nul
echo ============================================
echo   LLM 问答系统 - 数据库初始化
echo ============================================

cd /d "%~dp0backend"
python -c "import pymysql; conn = pymysql.connect(host='localhost', user='root', password='root', port=3306); cursor = conn.cursor(); f = open('init_db.sql', 'r', encoding='utf-8'); sql = f.read(); f.close(); [cursor.execute(s.strip()) for s in sql.split(';') if s.strip()]; conn.commit(); cursor.close(); conn.close(); print('数据库初始化完成!')"
pause
