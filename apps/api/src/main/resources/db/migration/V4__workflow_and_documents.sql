ALTER TABLE applications
    ADD COLUMN opt_lock_version BIGINT NOT NULL DEFAULT 0,
    ADD COLUMN assigned_to UUID REFERENCES users(id),
    ADD COLUMN sla_due_at TIMESTAMPTZ,
    ADD COLUMN escalated BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE form_templates
    ADD COLUMN opt_lock_version BIGINT NOT NULL DEFAULT 0;

CREATE INDEX idx_applications_assigned_to ON applications(assigned_to);
CREATE INDEX idx_applications_sla_due_at ON applications(sla_due_at);

CREATE TABLE application_comments (
    id UUID PRIMARY KEY,
    application_id UUID NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    author_id UUID NOT NULL,
    author_name VARCHAR(255) NOT NULL,
    author_role VARCHAR(40) NOT NULL,
    internal_only BOOLEAN NOT NULL DEFAULT FALSE,
    body TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_app_comments_app_id ON application_comments(application_id, created_at ASC);

CREATE TABLE application_documents (
    id UUID PRIMARY KEY,
    application_id UUID NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    doc_key VARCHAR(120) NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    content_type VARCHAR(120) NOT NULL,
    size_bytes BIGINT NOT NULL,
    sha256_checksum VARCHAR(128) NOT NULL,
    storage_key VARCHAR(512) NOT NULL,
    uploaded_by UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_app_documents_app_id ON application_documents(application_id, created_at DESC);
