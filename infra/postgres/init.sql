-- =============================================================================
-- Claims Intake Bot - PostgreSQL Initialization
-- Runs once on first container startup via Docker entrypoint (/docker-entrypoint-initdb.d/)
-- =============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS policies (
    id              SERIAL PRIMARY KEY,
    policy_number   VARCHAR(20)   UNIQUE NOT NULL,
    holder_name     VARCHAR(200)  NOT NULL,
    holder_email    VARCHAR(200)  NOT NULL,
    policy_type     VARCHAR(30)   NOT NULL DEFAULT 'auto'
                        CHECK (policy_type IN ('auto', 'home', 'commercial')),
    effective_date  DATE          NOT NULL,
    expiration_date DATE          NOT NULL,
    premium_amount  DECIMAL(12,2) NOT NULL,
    is_active       BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at_utc  TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS claims (
    id               SERIAL PRIMARY KEY,
    claim_number     VARCHAR(20)   UNIQUE NOT NULL,
    policy_id        INTEGER       NOT NULL REFERENCES policies(id) ON DELETE RESTRICT,
    claim_type       VARCHAR(30)   NOT NULL
                        CHECK (claim_type IN (
                            'auto_collision', 'auto_theft',
                            'home_fire', 'home_water', 'home_theft',
                            'commercial_liability', 'commercial_property'
                        )),
    status           VARCHAR(30)   NOT NULL DEFAULT 'submitted'
                        CHECK (status IN (
                            'submitted', 'under_review', 'approved', 'denied', 'closed'
                        )),
    description      TEXT          NOT NULL,
    incident_date    DATE          NOT NULL,
    reported_date    TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    estimated_amount DECIMAL(12,2),
    created_at_utc   TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at_utc   TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS claim_events (
    id              SERIAL PRIMARY KEY,
    claim_id        INTEGER       NOT NULL REFERENCES claims(id) ON DELETE CASCADE,
    event_type      VARCHAR(50)   NOT NULL,
    description     TEXT          NOT NULL,
    actor           VARCHAR(128)  NOT NULL DEFAULT 'system',
    occurred_at_utc TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 2. Indexes
-- ---------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_policies_holder_name   ON policies    (holder_name);
CREATE INDEX IF NOT EXISTS idx_claims_policy_id       ON claims      (policy_id);
CREATE INDEX IF NOT EXISTS idx_claims_status          ON claims      (status);
CREATE INDEX IF NOT EXISTS idx_claims_reported_date   ON claims      (reported_date);
CREATE INDEX IF NOT EXISTS idx_claim_events_claim_id  ON claim_events (claim_id);

-- ---------------------------------------------------------------------------
-- 3. Trigger: auto-update updated_at_utc on claims
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION set_updated_at_utc()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at_utc = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- DROP + CREATE instead of IF NOT EXISTS (triggers lack that syntax)
DROP TRIGGER IF EXISTS trg_claims_updated_at ON claims;
CREATE TRIGGER trg_claims_updated_at
    BEFORE UPDATE ON claims
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at_utc();

-- ---------------------------------------------------------------------------
-- 4. Seed Data
-- ---------------------------------------------------------------------------

-- Policies ----------------------------------------------------------------

INSERT INTO policies (policy_number, holder_name, holder_email, policy_type, effective_date, expiration_date, premium_amount, is_active)
VALUES
    ('POL-2025-001', 'Alice Johnson',   'alice.johnson@example.com',   'auto',       '2025-01-01', '2026-01-01', 1200.00, TRUE),
    ('POL-2025-002', 'Bob Martinez',    'bob.martinez@example.com',    'home',       '2025-03-15', '2026-03-15', 2400.00, TRUE),
    ('POL-2025-003', 'Carol Chen',      'carol.chen@example.com',      'commercial', '2025-06-01', '2026-06-01', 5600.00, TRUE),
    ('POL-2025-004', 'David Kim',       'david.kim@example.com',       'auto',       '2024-11-01', '2025-11-01', 1450.00, TRUE),
    ('POL-2025-005', 'Elena Petrova',   'elena.petrova@example.com',   'home',       '2025-02-01', '2026-02-01', 1800.00, TRUE)
ON CONFLICT (policy_number) DO NOTHING;

-- Claims ------------------------------------------------------------------

INSERT INTO claims (claim_number, policy_id, claim_type, status, description, incident_date, estimated_amount)
VALUES
    ('CLM-2025-001', 1, 'auto_collision',       'under_review',
     'Rear-end collision at intersection of Main St and 5th Ave. Other driver ran red light. Damage to rear bumper and trunk.',
     '2025-07-10', 4500.00),
    ('CLM-2025-002', 2, 'home_water',            'submitted',
     'Burst pipe in upstairs bathroom caused water damage to ceiling and flooring in first-floor living room.',
     '2025-08-02', 12000.00),
    ('CLM-2025-003', 3, 'commercial_liability',  'approved',
     'Customer slip-and-fall in warehouse loading area. Medical expenses and legal fees incurred.',
     '2025-06-20', 25000.00)
ON CONFLICT (claim_number) DO NOTHING;

-- Claim Events ------------------------------------------------------------

INSERT INTO claim_events (claim_id, event_type, description, actor)
VALUES
    -- Events for CLM-2025-001
    (1, 'claim_submitted',   'Claim submitted via online portal.',                      'system'),
    (1, 'status_changed',    'Status changed from submitted to under_review.',          'adjuster:maria.garcia'),
    (1, 'document_requested','Photos of vehicle damage and police report requested.',   'adjuster:maria.garcia'),

    -- Events for CLM-2025-002
    (2, 'claim_submitted',   'Claim submitted via phone intake.',                       'agent:chatbot'),

    -- Events for CLM-2025-003
    (3, 'claim_submitted',   'Claim submitted by commercial account manager.',          'system'),
    (3, 'status_changed',    'Status changed from submitted to under_review.',          'adjuster:john.smith'),
    (3, 'status_changed',    'Status changed from under_review to approved.',           'manager:lisa.wong'),
    (3, 'payment_issued',    'Payment of $25,000.00 issued to policyholder.',           'system')
ON CONFLICT DO NOTHING;

COMMIT;
