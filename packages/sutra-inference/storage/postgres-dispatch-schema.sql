-- Trusted PostgreSQL dispatch authority. No credentials or prompt/response bodies.
-- Principal ownership and monetary/resource ceilings are independent dimensions.
CREATE SCHEMA IF NOT EXISTS sutra_inference;

CREATE TABLE IF NOT EXISTS sutra_inference.dispatch_scopes (
 namespace text NOT NULL CHECK (namespace ~ '^[A-Za-z0-9][A-Za-z0-9_.:@-]{0,127}$'),
 kind text NOT NULL CHECK (kind IN ('global','provider','profile','principal','investigation')),
 scope_key text NOT NULL,
 require_profile_scope boolean NOT NULL DEFAULT false CHECK (kind='global' OR NOT require_profile_scope),
 max_calls integer NOT NULL CHECK (max_calls BETWEEN 1 AND 10000),
 max_input_bytes bigint NOT NULL CHECK (max_input_bytes BETWEEN 1 AND 1000000000),
 max_output_tokens bigint NOT NULL CHECK (max_output_tokens BETWEEN 1 AND 100000000),
 max_active integer NOT NULL CHECK (max_active BETWEEN 1 AND 100 AND max_active<=max_calls),
 max_cost_micros bigint NOT NULL DEFAULT 1000000000000000 CHECK (max_cost_micros BETWEEN 0 AND 9000000000000000000),
 used_calls integer NOT NULL DEFAULT 0 CHECK (used_calls>=0 AND used_calls<=max_calls),
 used_input_bytes bigint NOT NULL DEFAULT 0 CHECK (used_input_bytes>=0 AND used_input_bytes<=max_input_bytes),
 used_output_tokens bigint NOT NULL DEFAULT 0 CHECK (used_output_tokens>=0 AND used_output_tokens<=max_output_tokens),
 reserved_cost_micros bigint NOT NULL DEFAULT 0 CHECK (reserved_cost_micros>=0),
 overrun_cost_micros bigint NOT NULL DEFAULT 0 CHECK (overrun_cost_micros>=0),
 actual_cost_micros bigint NOT NULL DEFAULT 0 CHECK (actual_cost_micros>=0),
 active integer NOT NULL DEFAULT 0 CHECK (active>=0 AND active<=max_active AND active<=used_calls),
 PRIMARY KEY(namespace,kind,scope_key),
 CHECK (
  (kind='global' AND scope_key='global') OR
  (kind='provider' AND scope_key ~ '^[a-z][a-z0-9-]{0,31}$') OR
  (kind='profile' AND scope_key ~ '^[a-z][a-z0-9-]{0,31}:[A-Za-z0-9][A-Za-z0-9_-]{0,63}$') OR
  (kind IN ('principal','investigation') AND scope_key ~ '^sha256:[a-f0-9]{64}$')
 )
);

CREATE TABLE IF NOT EXISTS sutra_inference.dispatch_claims (
 namespace text NOT NULL,
 principal_pin text NOT NULL CHECK(principal_pin ~ '^sha256:[a-f0-9]{64}$'),
 version text NOT NULL CHECK (version ~ '^sha256:[0-9a-f]{64}$'),
 invocation_id text NOT NULL CHECK (invocation_id ~ '^call_[a-f0-9]{32}$'),
 provider_id text NOT NULL CHECK (provider_id ~ '^[a-z][a-z0-9-]{0,31}$'),
 profile_key text CHECK (profile_key IS NULL OR profile_key ~ '^[a-z][a-z0-9-]{0,31}:[A-Za-z0-9][A-Za-z0-9_-]{0,63}$'),
 claim_token uuid NOT NULL,
 input_bytes integer NOT NULL CHECK (input_bytes BETWEEN 1 AND 1048576),
 output_tokens integer NOT NULL CHECK (output_tokens BETWEEN 1 AND 8192),
 estimated_cost_micros bigint NOT NULL DEFAULT 0 CHECK (estimated_cost_micros BETWEEN 0 AND 1000000000000),
 state text NOT NULL CHECK (state IN ('reserved','settled','not_contacted')),
 actual_input_bytes integer CHECK (actual_input_bytes BETWEEN 0 AND input_bytes),
 actual_output_tokens integer CHECK (actual_output_tokens BETWEEN 0 AND output_tokens),
 actual_cost_micros bigint CHECK (actual_cost_micros BETWEEN 0 AND 1000000000000),
 PRIMARY KEY(namespace,principal_pin,version,invocation_id),
 CHECK ((state='settled')=(actual_input_bytes IS NOT NULL AND actual_output_tokens IS NOT NULL)),
 CHECK ((actual_input_bytes IS NULL)=(actual_output_tokens IS NULL))
);

REVOKE ALL ON SCHEMA sutra_inference FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA sutra_inference FROM PUBLIC;

-- Idempotent upgrade path for pre-principal/pre-cost candidate databases.
ALTER TABLE sutra_inference.dispatch_scopes ADD COLUMN IF NOT EXISTS max_cost_micros bigint NOT NULL DEFAULT 1000000000000000;
ALTER TABLE sutra_inference.dispatch_scopes ADD COLUMN IF NOT EXISTS reserved_cost_micros bigint NOT NULL DEFAULT 0;
ALTER TABLE sutra_inference.dispatch_scopes ADD COLUMN IF NOT EXISTS overrun_cost_micros bigint NOT NULL DEFAULT 0;
ALTER TABLE sutra_inference.dispatch_scopes ADD COLUMN IF NOT EXISTS actual_cost_micros bigint NOT NULL DEFAULT 0;
ALTER TABLE sutra_inference.dispatch_claims ADD COLUMN IF NOT EXISTS estimated_cost_micros bigint NOT NULL DEFAULT 0;
ALTER TABLE sutra_inference.dispatch_claims ADD COLUMN IF NOT EXISTS actual_cost_micros bigint;
ALTER TABLE sutra_inference.dispatch_claims ADD COLUMN IF NOT EXISTS principal_pin text;

-- Existing unowned claims cannot be assigned to a principal safely. Refuse that
-- migration instead of inventing ownership; an operator must retire/migrate them.
DO $$
BEGIN
 IF EXISTS (SELECT 1 FROM sutra_inference.dispatch_claims WHERE principal_pin IS NULL) THEN
  RAISE EXCEPTION 'SUTRA dispatch migration refused: legacy claims lack authenticated principal ownership';
 END IF;
END $$;

ALTER TABLE sutra_inference.dispatch_claims ALTER COLUMN principal_pin SET NOT NULL;

-- Replace legacy checks/primary key with the principal-aware contract.
ALTER TABLE sutra_inference.dispatch_scopes DROP CONSTRAINT IF EXISTS dispatch_scopes_kind_check;
ALTER TABLE sutra_inference.dispatch_scopes DROP CONSTRAINT IF EXISTS dispatch_scopes_check;
ALTER TABLE sutra_inference.dispatch_scopes DROP CONSTRAINT IF EXISTS dispatch_scopes_scope_key_check;
ALTER TABLE sutra_inference.dispatch_scopes
 ADD CONSTRAINT dispatch_scopes_kind_check CHECK (kind IN ('global','provider','profile','principal','investigation'));
ALTER TABLE sutra_inference.dispatch_scopes
 ADD CONSTRAINT dispatch_scopes_scope_key_check CHECK (
  (kind='global' AND scope_key='global') OR
  (kind='provider' AND scope_key ~ '^[a-z][a-z0-9-]{0,31}$') OR
  (kind='profile' AND scope_key ~ '^[a-z][a-z0-9-]{0,31}:[A-Za-z0-9][A-Za-z0-9_-]{0,63}$') OR
  (kind IN ('principal','investigation') AND scope_key ~ '^sha256:[a-f0-9]{64}$')
 );

ALTER TABLE sutra_inference.dispatch_claims DROP CONSTRAINT IF EXISTS dispatch_claims_principal_pin_check;
ALTER TABLE sutra_inference.dispatch_claims
 ADD CONSTRAINT dispatch_claims_principal_pin_check CHECK(principal_pin ~ '^sha256:[a-f0-9]{64}$');
ALTER TABLE sutra_inference.dispatch_claims DROP CONSTRAINT IF EXISTS dispatch_claims_pkey;
ALTER TABLE sutra_inference.dispatch_claims
 ADD CONSTRAINT dispatch_claims_pkey PRIMARY KEY(namespace,principal_pin,version,invocation_id);

REVOKE ALL ON ALL TABLES IN SCHEMA sutra_inference FROM PUBLIC;
