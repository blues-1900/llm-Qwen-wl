-- LLM问答系统数据库初始化脚本
-- 使用方法: mysql -u root -proot < init_db.sql

CREATE DATABASE IF NOT EXISTS llm_qa DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE llm_qa;

-- 用户表
CREATE TABLE IF NOT EXISTS users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 会话表
CREATE TABLE IF NOT EXISTS chat_session (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    session_id VARCHAR(64) NOT NULL COMMENT '会话唯一标识（关联所有问答）',
    title VARCHAR(255) DEFAULT '' COMMENT '会话标题（自动提取首条问题）',
    create_time DATETIME DEFAULT NOW(),
    update_time DATETIME DEFAULT NOW(),
    status TINYINT DEFAULT 1 COMMENT '状态：1正常 0删除',
    UNIQUE KEY uk_session_id (session_id),
    INDEX idx_user (user_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 问答记录表
CREATE TABLE IF NOT EXISTS chat_record (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    session_id VARCHAR(64) NOT NULL COMMENT '关联会话ID',
    role TINYINT NOT NULL COMMENT '1用户提问 2模型回答',
    content LONGTEXT NOT NULL COMMENT '内容（问题/答案）',
    model_name VARCHAR(64) COMMENT '调用的大模型名称',
    prompt_tokens INT DEFAULT 0 COMMENT '输入token数（计费/统计用）',
    completion_tokens INT DEFAULT 0 COMMENT '输出token数',
    create_time DATETIME DEFAULT NOW(),
    INDEX idx_session (session_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- API调用日志表
CREATE TABLE IF NOT EXISTS api_logs (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    session_id VARCHAR(64) NOT NULL COMMENT '关联会话ID',
    model VARCHAR(100) NOT NULL DEFAULT 'qwen-turbo',
    prompt_tokens INT DEFAULT 0,
    completion_tokens INT DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'success',
    error_message TEXT,
    request_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    response_time DATETIME,
    INDEX idx_api_session (session_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 文件上传记录表
CREATE TABLE IF NOT EXISTS chat_file (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    session_id VARCHAR(64) NOT NULL COMMENT '关联会话ID',
    user_id BIGINT NOT NULL COMMENT '上传用户ID',
    record_id BIGINT COMMENT '关联的聊天记录ID',
    original_name VARCHAR(255) NOT NULL COMMENT '原始文件名',
    oss_url VARCHAR(512) NOT NULL COMMENT 'OSS访问URL',
    file_size BIGINT DEFAULT 0 COMMENT '文件大小(字节)',
    file_type VARCHAR(50) COMMENT '文件MIME类型',
    create_time DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_cf_session (session_id),
    INDEX idx_cf_user (user_id),
    INDEX idx_cf_record (record_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
