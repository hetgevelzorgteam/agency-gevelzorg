-- Apply via the host migration after review. No provider configuration or money moves.
CREATE TABLE IF NOT EXISTS pay_journal (
  entity text NOT NULL, department text NOT NULL, provider text NOT NULL,
  account text NOT NULL, mode text NOT NULL CHECK (mode IN ('test','live')),
  movement text NOT NULL, reference text NOT NULL, occurred_at timestamptz NOT NULL,
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  kind text NOT NULL CHECK (kind IN ('receipt','refund','payout','adjustment')),
  gross_minor bigint NOT NULL, fee_minor bigint NOT NULL, net_minor bigint NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CHECK (gross_minor - fee_minor = net_minor),
  PRIMARY KEY(provider,account,mode,movement)
);
CREATE OR REPLACE FUNCTION pay_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'append-only finance record'; END $$;
DROP TRIGGER IF EXISTS pay_journal_history ON pay_journal;
CREATE TRIGGER pay_journal_history BEFORE UPDATE OR DELETE ON pay_journal
FOR EACH ROW EXECUTE FUNCTION pay_immutable();
CREATE TABLE IF NOT EXISTS pay_ad_readings (
  seq bigserial PRIMARY KEY, period_id text NOT NULL REFERENCES finance_periods(id),
  provider text NOT NULL CHECK(provider IN ('google-ads','meta-ads')),
  entity text NOT NULL, account text NOT NULL, observed_at timestamptz NOT NULL,
  since_day date NOT NULL, until_day date NOT NULL, spend_cents bigint CHECK(spend_cents >= 0),
  received_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS pay_ad_holds (
  id text PRIMARY KEY, period_id text NOT NULL REFERENCES finance_periods(id),
  provider text NOT NULL CHECK(provider IN ('google-ads','meta-ads')),
  amount_cents integer NOT NULL CHECK(amount_cents > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
DROP TRIGGER IF EXISTS pay_ad_history ON pay_ad_readings;
CREATE TRIGGER pay_ad_history BEFORE UPDATE OR DELETE ON pay_ad_readings
FOR EACH ROW EXECUTE FUNCTION pay_immutable();
DROP TRIGGER IF EXISTS pay_hold_history ON pay_ad_holds;
CREATE TRIGGER pay_hold_history BEFORE UPDATE OR DELETE ON pay_ad_holds
FOR EACH ROW EXECUTE FUNCTION pay_immutable();
CREATE TABLE IF NOT EXISTS pay_statement_checks (
  id text PRIMARY KEY, entity text NOT NULL, account text NOT NULL,
  period_from timestamptz NOT NULL, period_to timestamptz NOT NULL,
  as_of timestamptz NOT NULL, result jsonb NOT NULL, checked_at timestamptz NOT NULL DEFAULT now()
);
DROP TRIGGER IF EXISTS pay_statement_history ON pay_statement_checks;
CREATE TRIGGER pay_statement_history BEFORE UPDATE OR DELETE ON pay_statement_checks
FOR EACH ROW EXECUTE FUNCTION pay_immutable();
