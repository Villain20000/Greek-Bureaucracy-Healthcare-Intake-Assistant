CREATE TABLE organizations (
    id UUID PRIMARY KEY,
    code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    name_el VARCHAR(255) NOT NULL,
    type VARCHAR(40) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE users
    ADD COLUMN organization_id UUID REFERENCES organizations(id);

ALTER TABLE form_templates
    ADD COLUMN organization_id UUID REFERENCES organizations(id);

ALTER TABLE applications
    ADD COLUMN organization_id UUID REFERENCES organizations(id);

ALTER TABLE audit_logs
    ADD COLUMN organization_id UUID;

CREATE INDEX idx_users_organization_id ON users(organization_id);
CREATE INDEX idx_applications_organization_id ON applications(organization_id);
CREATE INDEX idx_audit_logs_organization_id ON audit_logs(organization_id);
