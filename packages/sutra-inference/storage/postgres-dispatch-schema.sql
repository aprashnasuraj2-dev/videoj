-- Disposable candidate. Apply with a trusted migration/provisioning role.
-- No public grants, no provider credentials or prompt/response bodies.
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
 used_calls integer NOT NULL DEFAULT 0 CHECK (used_calls>=0 AND used_calls<=max_calls),
 used_input_bytes bigint NOT NULL DEFAULT 0 CHECK (used_input_bytes>=0 AND used_input_bytes<=max_input_bytes),
 used_output_tokens bigint NOT NULL DEFAULT 0 CHECK (used_output_tokens>=0 AND used_output_tokens<=max_output_tokens),
 active integer NOT NULL DEFAULT 0 CHECK (active>=0 AND active<=max_active AND active<=used_calls),
 PRIMARY KEY(namespace,kind,scope_key),
 CHECK ((kind='global' AND scope_key='global') OR (kind='provider' AND scope_key ~ '^[a-z][a-z0-9-]{0,31}$') OR (kind='profile' AND scope_key ~ '^[a-z][a-z0-9-]{0,31}:[A-Za-z0-9][A-Za-z0-9_-]{0,63}
);
CREATE TABLE IF NOT EXISTS sutra_inference.dispatch_claims (
 namespace text NOT NULL,
 principal_pin text NOT NULL CHECK(principal_pin ~ '^sha256:[a-f0-9]{64} CHECK (version ~ '^sha256:[0-9a-f]{64}$'),
 invocation_id text NOT NULL CHECK (invocation_id ~ '^call_[a-f0-9]{32}$'),
 provider_id text NOT NULL CHECK (provider_id ~ '^[a-z][a-z0-9-]{0,31}$'),
 profile_key text CHECK (profile_key IS NULL OR profile_key ~ '^[a-z][a-z0-9-]{0,31}:[A-Za-z0-9][A-Za-z0-9_-]{0,63}$'),
 claim_token uuid NOT NULL,
 input_bytes integer NOT NULL CHECK (input_bytes BETWEEN 1 AND 1048576),
 output_tokens integer NOT NULL CHECK (output_tokens BETWEEN 1 AND 8192),
 state text NOT NULL CHECK (state IN ('reserved','settled','not_contacted')),
 actual_input_bytes integer CHECK (actual_input_bytes BETWEEN 0 AND input_bytes),
 actual_output_tokens integer CHECK (actual_output_tokens BETWEEN 0 AND output_tokens),
 PRIMARY KEY(namespace,principal_pin,version,invocation_id),
 CHECK ((state='settled')=(actual_input_bytes IS NOT NULL AND actual_output_tokens IS NOT NULL)),
 CHECK ((actual_input_bytes IS NULL)=(actual_output_tokens IS NULL))
);
REVOKE ALL ON SCHEMA sutra_inference FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA sutra_inference FROM PUBLIC;
) OR (kind IN ('principal','investigation') AND scope_key ~ '^sha256:[a-f0-9]{64}
);
CREATE TABLE IF NOT EXISTS sutra_inference.dispatch_claims (
 namespace text NOT NULL,
 version text NOT NULL CHECK (version ~ '^sha256:[0-9a-f]{64}$'),
 invocation_id text NOT NULL CHECK (invocation_id ~ '^call_[a-f0-9]{32}$'),
 provider_id text NOT NULL CHECK (provider_id ~ '^[a-z][a-z0-9-]{0,31}$'),
 profile_key text CHECK (profile_key IS NULL OR profile_key ~ '^[a-z][a-z0-9-]{0,31}:[A-Za-z0-9][A-Za-z0-9_-]{0,63}$'),
 claim_token uuid NOT NULL,
 input_bytes integer NOT NULL CHECK (input_bytes BETWEEN 1 AND 1048576),
 output_tokens integer NOT NULL CHECK (output_tokens BETWEEN 1 AND 8192),
 state text NOT NULL CHECK (state IN ('reserved','settled','not_contacted')),
 actual_input_bytes integer CHECK (actual_input_bytes BETWEEN 0 AND input_bytes),
 actual_output_tokens integer CHECK (actual_output_tokens BETWEEN 0 AND output_tokens),
 PRIMARY KEY(namespace,version,invocation_id),
 CHECK ((state='settled')=(actual_input_bytes IS NOT NULL AND actual_output_tokens IS NOT NULL)),
 CHECK ((actual_input_bytes IS NULL)=(actual_output_tokens IS NULL))
);
REVOKE ALL ON SCHEMA sutra_inference FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA sutra_inference FROM PUBLIC;
))
);
CREATE TABLE IF NOT EXISTS sutra_inference.dispatch_claims (
 namespace text NOT NULL,
 version text NOT NULL CHECK (version ~ '^sha256:[0-9a-f]{64}$'),
 invocation_id text NOT NULL CHECK (invocation_id ~ '^call_[a-f0-9]{32}$'),
 provider_id text NOT NULL CHECK (provider_id ~ '^[a-z][a-z0-9-]{0,31}$'),
 profile_key text CHECK (profile_key IS NULL OR profile_key ~ '^[a-z][a-z0-9-]{0,31}:[A-Za-z0-9][A-Za-z0-9_-]{0,63}$'),
 claim_token uuid NOT NULL,
 input_bytes integer NOT NULL CHECK (input_bytes BETWEEN 1 AND 1048576),
 output_tokens integer NOT NULL CHECK (output_tokens BETWEEN 1 AND 8192),
 state text NOT NULL CHECK (state IN ('reserved','settled','not_contacted')),
 actual_input_bytes integer CHECK (actual_input_bytes BETWEEN 0 AND input_bytes),
 actual_output_tokens integer CHECK (actual_output_tokens BETWEEN 0 AND output_tokens),
 PRIMARY KEY(namespace,version,invocation_id),
 CHECK ((state='settled')=(actual_input_bytes IS NOT NULL AND actual_output_tokens IS NOT NULL)),
 CHECK ((actual_input_bytes IS NULL)=(actual_output_tokens IS NULL))
);
REVOKE ALL ON SCHEMA sutra_inference FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA sutra_inference FROM PUBLIC;
),
 version text NOT NULL CHECK (version ~ '^sha256:[0-9a-f]{64}$'),
 invocation_id text NOT NULL CHECK (invocation_id ~ '^call_[a-f0-9]{32}$'),
 provider_id text NOT NULL CHECK (provider_id ~ '^[a-z][a-z0-9-]{0,31}$'),
 profile_key text CHECK (profile_key IS NULL OR profile_key ~ '^[a-z][a-z0-9-]{0,31}:[A-Za-z0-9][A-Za-z0-9_-]{0,63}$'),
 claim_token uuid NOT NULL,
 input_bytes integer NOT NULL CHECK (input_bytes BETWEEN 1 AND 1048576),
 output_tokens integer NOT NULL CHECK (output_tokens BETWEEN 1 AND 8192),
 state text NOT NULL CHECK (state IN ('reserved','settled','not_contacted')),
 actual_input_bytes integer CHECK (actual_input_bytes BETWEEN 0 AND input_bytes),
 actual_output_tokens integer CHECK (actual_output_tokens BETWEEN 0 AND output_tokens),
 PRIMARY KEY(namespace,version,invocation_id),
 CHECK ((state='settled')=(actual_input_bytes IS NOT NULL AND actual_output_tokens IS NOT NULL)),
 CHECK ((actual_input_bytes IS NULL)=(actual_output_tokens IS NULL))
);
REVOKE ALL ON SCHEMA sutra_inference FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA sutra_inference FROM PUBLIC;
) OR (kind IN ('principal','investigation') AND scope_key ~ '^sha256:[a-f0-9]{64}
);
CREATE TABLE IF NOT EXISTS sutra_inference.dispatch_claims (
 namespace text NOT NULL,
 version text NOT NULL CHECK (version ~ '^sha256:[0-9a-f]{64}$'),
 invocation_id text NOT NULL CHECK (invocation_id ~ '^call_[a-f0-9]{32}$'),
 provider_id text NOT NULL CHECK (provider_id ~ '^[a-z][a-z0-9-]{0,31}$'),
 profile_key text CHECK (profile_key IS NULL OR profile_key ~ '^[a-z][a-z0-9-]{0,31}:[A-Za-z0-9][A-Za-z0-9_-]{0,63}$'),
 claim_token uuid NOT NULL,
 input_bytes integer NOT NULL CHECK (input_bytes BETWEEN 1 AND 1048576),
 output_tokens integer NOT NULL CHECK (output_tokens BETWEEN 1 AND 8192),
 state text NOT NULL CHECK (state IN ('reserved','settled','not_contacted')),
 actual_input_bytes integer CHECK (actual_input_bytes BETWEEN 0 AND input_bytes),
 actual_output_tokens integer CHECK (actual_output_tokens BETWEEN 0 AND output_tokens),
 PRIMARY KEY(namespace,version,invocation_id),
 CHECK ((state='settled')=(actual_input_bytes IS NOT NULL AND actual_output_tokens IS NOT NULL)),
 CHECK ((actual_input_bytes IS NULL)=(actual_output_tokens IS NULL))
);
REVOKE ALL ON SCHEMA sutra_inference FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA sutra_inference FROM PUBLIC;
))
);
CREATE TABLE IF NOT EXISTS sutra_inference.dispatch_claims (
 namespace text NOT NULL,
 version text NOT NULL CHECK (version ~ '^sha256:[0-9a-f]{64}$'),
 invocation_id text NOT NULL CHECK (invocation_id ~ '^call_[a-f0-9]{32}$'),
 provider_id text NOT NULL CHECK (provider_id ~ '^[a-z][a-z0-9-]{0,31}$'),
 profile_key text CHECK (profile_key IS NULL OR profile_key ~ '^[a-z][a-z0-9-]{0,31}:[A-Za-z0-9][A-Za-z0-9_-]{0,63}$'),
 claim_token uuid NOT NULL,
 input_bytes integer NOT NULL CHECK (input_bytes BETWEEN 1 AND 1048576),
 output_tokens integer NOT NULL CHECK (output_tokens BETWEEN 1 AND 8192),
 state text NOT NULL CHECK (state IN ('reserved','settled','not_contacted')),
 actual_input_bytes integer CHECK (actual_input_bytes BETWEEN 0 AND input_bytes),
 actual_output_tokens integer CHECK (actual_output_tokens BETWEEN 0 AND output_tokens),
 PRIMARY KEY(namespace,version,invocation_id),
 CHECK ((state='settled')=(actual_input_bytes IS NOT NULL AND actual_output_tokens IS NOT NULL)),
 CHECK ((actual_input_bytes IS NULL)=(actual_output_tokens IS NULL))
);
REVOKE ALL ON SCHEMA sutra_inference FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA sutra_inference FROM PUBLIC;
