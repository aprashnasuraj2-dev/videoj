-- Metadata-only durable lifecycle for externally effectful host operations.
-- Monetary/token budgets and disclosure ledgers intentionally use separate tables.
CREATE SCHEMA IF NOT EXISTS sutra_runtime;
CREATE TABLE IF NOT EXISTS sutra_runtime.operation_scopes (
 namespace text NOT NULL CHECK(namespace ~ '^[A-Za-z0-9][A-Za-z0-9_.:@-]{0,127}$'),
 tenant_id text NOT NULL CHECK(length(tenant_id) BETWEEN 1 AND 128),
 owner_id text NOT NULL CHECK(length(owner_id) BETWEEN 1 AND 128),
 kind text NOT NULL CHECK(kind IN ('principal','adapter','investigation')),
 scope_key text NOT NULL,
 max_attempts integer NOT NULL CHECK(max_attempts BETWEEN 1 AND 1000000),
 max_active integer NOT NULL CHECK(max_active BETWEEN 1 AND 1000 AND max_active<=max_attempts),
 used_attempts integer NOT NULL DEFAULT 0 CHECK(used_attempts>=0 AND used_attempts<=max_attempts),
 active integer NOT NULL DEFAULT 0 CHECK(active>=0 AND active<=max_active AND active<=used_attempts),
 PRIMARY KEY(namespace,tenant_id,owner_id,kind,scope_key),
 CHECK (
  (kind='principal' AND scope_key='principal') OR
  (kind='adapter' AND scope_key ~ '^[a-z][a-z0-9-]{0,47}$') OR
  (kind='investigation' AND scope_key ~ '^sha256:[a-f0-9]{64}$')
 )
);
CREATE TABLE IF NOT EXISTS sutra_runtime.operation_claims (
 namespace text NOT NULL,
 tenant_id text NOT NULL,
 owner_id text NOT NULL,
 principal_pin text NOT NULL CHECK(principal_pin ~ '^sha256:[a-f0-9]{64}$'),
 session_id text NOT NULL CHECK(session_id ~ '^[A-Za-z0-9][A-Za-z0-9_.:@-]{0,127}$'),
 generation integer NOT NULL CHECK(generation BETWEEN 1 AND 2147483647),
 investigation_id text NOT NULL CHECK(investigation_id ~ '^sha256:[a-f0-9]{64}$'),
 operation_id text NOT NULL CHECK(operation_id ~ '^op_[a-f0-9]{32}$'),
 adapter_id text NOT NULL CHECK(adapter_id ~ '^[a-z][a-z0-9-]{0,47}$'),
 claim_token uuid NOT NULL,
 state text NOT NULL CHECK(state IN ('reserved','contacting','completed','refused','unknown')),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(namespace,tenant_id,owner_id,investigation_id,operation_id)
);
CREATE INDEX IF NOT EXISTS operation_claims_principal_state
 ON sutra_runtime.operation_claims(namespace,tenant_id,owner_id,state);
REVOKE ALL ON SCHEMA sutra_runtime FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA sutra_runtime FROM PUBLIC;
