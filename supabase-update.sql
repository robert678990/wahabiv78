-- زيد firebase_config لجدول tenants
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS firebase_config JSONB;

-- جدول المستخدمين ديال كل كليان (منفصل عن users القديم)
CREATE TABLE IF NOT EXISTS tenant_users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  username VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  name VARCHAR(255) NOT NULL,
  role VARCHAR(50) NOT NULL DEFAULT 'employee',
  phone VARCHAR(50),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(tenant_id, username)
);

-- RLS للـ tenant_users
ALTER TABLE tenant_users ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_users_policy ON tenant_users FOR ALL USING (false);

-- السماح بالقراءة من tenants بدون auth (للتحقق من الكود)
CREATE POLICY tenants_read_policy ON tenants FOR SELECT USING (true);
