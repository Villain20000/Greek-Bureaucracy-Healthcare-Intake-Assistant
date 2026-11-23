CREATE TABLE users (
    id UUID PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    role VARCHAR(40) NOT NULL,
    afm VARCHAR(9),
    amka VARCHAR(11),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_role ON users(role);

CREATE TABLE form_templates (
    id UUID PRIMARY KEY,
    slug VARCHAR(120) NOT NULL UNIQUE,
    title VARCHAR(255) NOT NULL,
    title_el VARCHAR(255) NOT NULL,
    category VARCHAR(40) NOT NULL,
    description TEXT NOT NULL,
    version INT NOT NULL DEFAULT 1,
    schema JSONB NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE applications (
    id UUID PRIMARY KEY,
    protocol_number VARCHAR(32) UNIQUE,
    template_id UUID NOT NULL REFERENCES form_templates(id),
    user_id UUID REFERENCES users(id),
    status VARCHAR(40) NOT NULL,
    triage_priority VARCHAR(20),
    applicant_name VARCHAR(255),
    afm VARCHAR(9),
    amka VARCHAR(11),
    form_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    required_docs JSONB NOT NULL DEFAULT '[]'::jsonb,
    verified_docs JSONB NOT NULL DEFAULT '{}'::jsonb,
    reviewer_notes TEXT,
    reviewed_by UUID REFERENCES users(id),
    submitted_at TIMESTAMPTZ,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_applications_user_id ON applications(user_id);
CREATE INDEX idx_applications_status ON applications(status);
CREATE INDEX idx_applications_afm ON applications(afm);
CREATE INDEX idx_applications_amka ON applications(amka);
CREATE INDEX idx_applications_template_id ON applications(template_id);

CREATE TABLE protocol_sequences (
    seq_year INT PRIMARY KEY,
    last_number INT NOT NULL DEFAULT 0
);

CREATE TABLE audit_logs (
    id UUID PRIMARY KEY,
    actor_id UUID,
    actor_email VARCHAR(255) NOT NULL,
    actor_role VARCHAR(40) NOT NULL,
    action VARCHAR(80) NOT NULL,
    target_type VARCHAR(80) NOT NULL,
    target_id VARCHAR(120),
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at DESC);
CREATE INDEX idx_audit_logs_action ON audit_logs(action);
