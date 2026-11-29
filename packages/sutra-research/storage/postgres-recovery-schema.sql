-- Dedicated server-only deterministic recovery store. Apply via trusted migration.
CREATE SCHEMA IF NOT EXISTS sutra_research;
CREATE TABLE IF NOT EXISTS sutra_research.recovery_artifacts (
 tenant_id text NOT NULL CHECK (length(tenant_id) BETWEEN 1 AND 128),
 owner_id text NOT NULL CHECK (length(owner_id) BETWEEN 1 AND 128),
 checkpoint_pin text NOT NULL CHECK (checkpoint_pin ~ '^sha256:[0-9a-f]{64}$'),
 version_pin text NOT NULL CHECK (version_pin ~ '^sha256:[0-9a-f]{64}$'),
 recovery_profile text NOT NULL CHECK (length(recovery_profile) BETWEEN 4 AND 85),
 state text NOT NULL CHECK (state IN ('available','consumed','discarded','expired')),
 expires_at timestamptz NOT NULL,
 nonce bytea CHECK (nonce IS NULL OR octet_length(nonce)=12),
 ciphertext bytea CHECK (ciphertext IS NULL OR octet_length(ciphertext) BETWEEN 17 AND 262160),
 PRIMARY KEY (tenant_id,owner_id,checkpoint_pin),
 CHECK ((state='available')=(nonce IS NOT NULL AND ciphertext IS NOT NULL)),
 CHECK ((nonce IS NULL)=(ciphertext IS NULL))
);
REVOKE ALL ON sutra_research.recovery_artifacts FROM PUBLIC;
