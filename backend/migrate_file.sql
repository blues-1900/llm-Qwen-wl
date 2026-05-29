-- ========================================
-- LLM 问答系统 - 文件上传功能增量迁移
-- 在服务器上执行：
--   mysql -h 121.89.94.140 -P 3307 -u root -p'tFXZjaCLwkXF8XdA' llm_qa < migrate_file.sql
-- ========================================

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
