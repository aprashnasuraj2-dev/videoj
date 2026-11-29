-- Candidate migration: trusted provisioning role; no PUBLIC access.
-- Separate from the legacy dispatch ledger. A host must select exactly one authority.
CREATE SCHEMA IF NOT EXISTS sutra_operations;
CREATE TABLE IF NOT EXISTS sutra_operations.scopes (
 namespace text NOT NULL CHECK(namespace ~ '^[A-Za-z0-9][A-Za-z0-9_.:@-]{0,127}$'),
 kind text NOT NULL CHECK(kind IN ('global','provider','principal','investigation','operation')),
 scope_key text NOT NULL CHECK(length(scope_key) BETWEEN 1 AND 128),
 max_calls integer NOT NULL CHECK(max_calls BETWEEN 1 AND 1000000),
 max_units bigint NOT NULL CHECK(max_units BETWEEN 1 AND 1000000000000),
 max_active integer NOT NULL CHECK(max_active BETWEEN 1 AND 10000 AND max_active<=max_calls),
 used_calls integer NOT NULL DEFAULT 0 CHECK(used_calls BETWEEN 0 AND max_calls),
 used_units bigint NOT NULL DEFAULT 0 CHECK(used_units BETWEEN 0 AND max_units),
 active integer NOT NULL DEFAULT 0 CHECK(active BETWEEN 0 AND max_active AND active<=used_calls),
 PRIMARY KEY(namespace,kind,scope_key),
 CHECK ((kind='global' AND scope_key='global') OR
 (kind IN ('principal','investigation') AND scope_key ~ '^sha256:[a-f0-9]{64}$') OR
 (kind IN ('provider','operation') AND scope_key ~ '^[a-z][a-z0-9-]{0,63}$'))
);
CREATE TABLE IF NOT EXISTS sutra_operations.operations (
 namespace text NOT NULL, operation_id text NOT NULL CHECK(operation_id ~ '^sha256:[a-f0-9]{64}$'),
 principal text NOT NULL CHECK(principal ~ '^sha256:[a-f0-9]{64}$'),
 investigation text NOT NULL CHECK(investigation ~ '^sha256:[a-f0-9]{64}$'),
 provider text NOT NULL CHECK(provider ~ '^[a-z][a-z0-9-]{0,63}$'),
 operation_kind text NOT NULL CHECK(operation_kind ~ '^[a-z][a-z0-9-]{0,63}$'),
 request_pin text NOT NULL CHECK(request_pin ~ '^sha256:[a-f0-9]{64}$'),
 units integer NOT NULL CHECK(units BETWEEN 1 AND 100000000),
 lease_token uuid NOT NULL,
 expires_at timestamptz NOT NULL,
 state text NOT NULL CHECK(state IN ('reserved','dispatching','unknown','settled','not_contacted')),
 outcome_pin text CHECK(outcome_pin ~ '^sha256:[a-f0-9]{64}$'),
 PRIMARY KEY(namespace,operation_id),
 CHECK((state='settled')=(outcome_pin IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS operations_expiry ON sutra_operations.operations(namespace,expires_at)
 WHERE state IN ('reserved','dispatching');
REVOKE ALL ON SCHEMA sutra_operations FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA sutra_operations FROM PUBLIC;
