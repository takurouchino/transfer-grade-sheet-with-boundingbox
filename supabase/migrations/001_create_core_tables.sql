-- =====================================================
-- OCR検査記録照合アプリケーション v2.0
-- コアテーブル作成スクリプト
-- =====================================================
-- 作成日: 2025-10-05
-- 説明: 認証・ユーザー管理、ファイル管理の基本テーブルを作成
-- =====================================================

-- =====================================================
-- 1. ユーザー管理系
-- =====================================================

-- 1.1 companies（会社・組織）
CREATE TABLE IF NOT EXISTS companies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

COMMENT ON TABLE companies IS '会社・組織マスタ';
COMMENT ON COLUMN companies.slug IS 'URL用の識別子';

-- 1.2 user_profiles（ユーザープロファイル）
CREATE TABLE IF NOT EXISTS user_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL UNIQUE,
    display_name VARCHAR(100),
    role VARCHAR(20) NOT NULL DEFAULT 'viewer' 
        CHECK (role IN ('admin', 'inspector', 'operator', 'viewer')),
    department VARCHAR(100),
    is_active BOOLEAN DEFAULT true,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    company_id UUID REFERENCES companies(id)
);

COMMENT ON TABLE user_profiles IS 'ユーザープロファイル';
COMMENT ON COLUMN user_profiles.role IS 'admin: 管理者, inspector: 検査員, operator: オペレーター, viewer: 閲覧者';

-- =====================================================
-- 2. ファイル管理系
-- =====================================================

-- 2.1 uploaded_files（アップロードファイル）
CREATE TABLE IF NOT EXISTS uploaded_files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    filename VARCHAR(255) NOT NULL,
    storage_path VARCHAR(500) NOT NULL,
    file_type VARCHAR(50) NOT NULL DEFAULT 'unassigned'
        CHECK (file_type IN ('inspection_report', 'mill_sheet_list', 
                             'material_inspection_report', 'unassigned')),
    uploaded_at TIMESTAMPTZ DEFAULT now(),
    uploaded_by UUID REFERENCES auth.users(id),
    related_record_id UUID,
    file_size BIGINT,
    mime_type VARCHAR(100),
    
    -- LLM検証関連
    llm_validation_status TEXT 
        CHECK (llm_validation_status IN ('pass', 'fail', 'conditional_pass', 'requires_review')),
    llm_validation_score NUMERIC(3,2) 
        CHECK (llm_validation_score >= 0 AND llm_validation_score <= 1),
    llm_validation_details JSONB,
    
    -- OCR処理関連
    extracted_date DATE,
    ocr_extracted_data JSONB,
    ocr_confidence_score NUMERIC(3,2) 
        CHECK (ocr_confidence_score >= 0 AND ocr_confidence_score <= 1),
    ocr_processing_status TEXT DEFAULT 'pending'
        CHECK (ocr_processing_status IN ('pending', 'processing', 'success', 
                                        'partial', 'failed', 'completed')),
    
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

COMMENT ON TABLE uploaded_files IS 'アップロードファイル管理';
COMMENT ON COLUMN uploaded_files.file_type IS 'inspection_report: 検査成績表, mill_sheet_list: ミルシート, material_inspection_report: 材料検査成績表';

-- =====================================================
-- 3. システム管理系
-- =====================================================

-- 3.1 system_config（システム設定）
CREATE TABLE IF NOT EXISTS system_config (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category VARCHAR(100) NOT NULL,
    key VARCHAR(255) NOT NULL,
    value TEXT NOT NULL,
    data_type VARCHAR(20) DEFAULT 'string'
        CHECK (data_type IN ('string', 'number', 'boolean', 'json')),
    description TEXT,
    is_sensitive BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(category, key)
);

COMMENT ON TABLE system_config IS 'システム設定';

-- 3.2 audit_logs（監査ログ）
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id),
    action VARCHAR(100) NOT NULL,
    table_name VARCHAR(100),
    record_id UUID,
    old_values JSONB,
    new_values JSONB,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

COMMENT ON TABLE audit_logs IS '監査ログ';

-- =====================================================
-- 4. インデックス作成
-- =====================================================

-- companies
CREATE UNIQUE INDEX IF NOT EXISTS idx_companies_slug ON companies(slug);

-- user_profiles
CREATE INDEX IF NOT EXISTS idx_user_profiles_email ON user_profiles(email);
CREATE INDEX IF NOT EXISTS idx_user_profiles_role ON user_profiles(role);
CREATE INDEX IF NOT EXISTS idx_user_profiles_company ON user_profiles(company_id);
CREATE INDEX IF NOT EXISTS idx_user_profiles_active ON user_profiles(is_active);

-- uploaded_files
CREATE INDEX IF NOT EXISTS idx_uploaded_files_type ON uploaded_files(file_type);
CREATE INDEX IF NOT EXISTS idx_uploaded_files_user ON uploaded_files(uploaded_by);
CREATE INDEX IF NOT EXISTS idx_uploaded_files_date ON uploaded_files(uploaded_at);
CREATE INDEX IF NOT EXISTS idx_uploaded_files_status ON uploaded_files(ocr_processing_status);
CREATE INDEX IF NOT EXISTS idx_uploaded_files_llm_status ON uploaded_files(llm_validation_status);
CREATE INDEX IF NOT EXISTS idx_uploaded_files_ocr_data ON uploaded_files USING GIN (ocr_extracted_data);

-- system_config
CREATE INDEX IF NOT EXISTS idx_system_config_category ON system_config(category);
CREATE INDEX IF NOT EXISTS idx_system_config_sensitive ON system_config(is_sensitive);

-- audit_logs
CREATE INDEX IF NOT EXISTS idx_audit_logs_user ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_table ON audit_logs(table_name);
CREATE INDEX IF NOT EXISTS idx_audit_logs_date ON audit_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_record ON audit_logs(record_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_old_values ON audit_logs USING GIN (old_values);
CREATE INDEX IF NOT EXISTS idx_audit_logs_new_values ON audit_logs USING GIN (new_values);

-- =====================================================
-- 5. トリガー作成
-- =====================================================

-- 更新日時自動設定関数
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- トリガー適用
CREATE TRIGGER update_companies_updated_at 
BEFORE UPDATE ON companies 
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_profiles_updated_at 
BEFORE UPDATE ON user_profiles 
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_uploaded_files_updated_at 
BEFORE UPDATE ON uploaded_files 
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_system_config_updated_at 
BEFORE UPDATE ON system_config 
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

