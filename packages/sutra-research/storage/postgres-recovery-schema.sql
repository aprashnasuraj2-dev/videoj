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

-- Key migration is opt-in per tenant. Existing null key IDs use legacy AAD.
ALTER TABLE sutra_research.recovery_artifacts ADD COLUMN IF NOT EXISTS key_id text
 CHECK(key_id IS NULL OR key_id ~ '^[A-Za-z][A-Za-z0-9_-]{0,63}
CREATE TABLE IF NOT EXISTS sutra_research.recovery_key_policy (
 tenant_id text PRIMARY KEY CHECK(length(tenant_id) BETWEEN 1 AND 128),
 active_key_id text NOT NULL CHECK(active_key_id ~ '^[A-Za-z][A-Za-z0-9_-]{0,63}$')
);
REVOKE ALL ON sutra_research.recovery_key_policy FROM PUBLIC;
-- Fence old binaries that omit key_id. Trusted provisioning must take the
-- same tenant root lock before inserting/updating the active key policy.
CREATE OR REPLACE FUNCTION sutra_research.enforce_recovery_write_key()
 RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
DECLARE expected text;
BEGIN
 IF NEW.state <> 'available' THEN
  NEW.key_id := NULL;
  RETURN NEW;
 END IF;
 -- All available ciphertext writes, including legacy binaries, serialize
 -- with policy changes. Terminal scrubs do not acquire the tenant lock.
 PERFORM tenant_id FROM sutra_research.tenant_limits
  WHERE tenant_id=NEW.tenant_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'recovery tenant not provisioned'; END IF;
 SELECT active_key_id INTO expected FROM sutra_research.recovery_key_policy
  WHERE tenant_id=NEW.tenant_id FOR SHARE;
 IF NEW.key_id IS DISTINCT FROM expected THEN
  RAISE EXCEPTION 'recovery write key is not active' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION sutra_research.enforce_recovery_write_key() FROM PUBLIC;
DROP TRIGGER IF EXISTS recovery_active_key ON sutra_research.recovery_artifacts;
CREATE TRIGGER recovery_active_key BEFORE INSERT OR UPDATE OF nonce,ciphertext,key_id
 ON sutra_research.recovery_artifacts FOR EACH ROW
 EXECUTE FUNCTION sutra_research.enforce_recovery_write_key();
);
ALTER TABLE sutra_research.recovery_artifacts ADD COLUMN IF NOT EXISTS authority_generation integer
 CHECK(authority_generation IS NULL OR authority_generation BETWEEN 1 AND 2147483647);
CREATE TABLE IF NOT EXISTS sutra_research.recovery_key_policy (
 tenant_id text PRIMARY KEY CHECK(length(tenant_id) BETWEEN 1 AND 128),
 active_key_id text NOT NULL CHECK(active_key_id ~ '^[A-Za-z][A-Za-z0-9_-]{0,63}$')
);
REVOKE ALL ON sutra_research.recovery_key_policy FROM PUBLIC;
-- Fence old binaries that omit key_id. Trusted provisioning must take the
-- same tenant root lock before inserting/updating the active key policy.
CREATE OR REPLACE FUNCTION sutra_research.enforce_recovery_write_key()
 RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
DECLARE expected text;
BEGIN
 IF NEW.state <> 'available' THEN
  NEW.key_id := NULL;
  RETURN NEW;
 END IF;
 -- All available ciphertext writes, including legacy binaries, serialize
 -- with policy changes. Terminal scrubs do not acquire the tenant lock.
 PERFORM tenant_id FROM sutra_research.tenant_limits
  WHERE tenant_id=NEW.tenant_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'recovery tenant not provisioned'; END IF;
 SELECT active_key_id INTO expected FROM sutra_research.recovery_key_policy
  WHERE tenant_id=NEW.tenant_id FOR SHARE;
 IF NEW.key_id IS DISTINCT FROM expected THEN
  RAISE EXCEPTION 'recovery write key is not active' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION sutra_research.enforce_recovery_write_key() FROM PUBLIC;
DROP TRIGGER IF EXISTS recovery_active_key ON sutra_research.recovery_artifacts;
CREATE TRIGGER recovery_active_key BEFORE INSERT OR UPDATE OF nonce,ciphertext,key_id
 ON sutra_research.recovery_artifacts FOR EACH ROW
 EXECUTE FUNCTION sutra_research.enforce_recovery_write_key();
