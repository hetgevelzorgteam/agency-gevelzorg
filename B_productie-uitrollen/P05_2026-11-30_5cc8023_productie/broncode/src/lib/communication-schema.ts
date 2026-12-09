export const communicationSchema=`
CREATE TABLE IF NOT EXISTS agency_mailboxes(
 id text PRIMARY KEY,company_id text NOT NULL REFERENCES companies(id),agent_id text REFERENCES employees(id),
 email text NOT NULL UNIQUE,department_id text NOT NULL REFERENCES departments(id),display_name text NOT NULL,
 credentials text,status text NOT NULL DEFAULT 'planned',uid_validity text,last_uid bigint NOT NULL DEFAULT 0,
 connected_at timestamptz,last_checked_at timestamptz,last_error text,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS communication_cases(
 id text PRIMARY KEY,company_id text NOT NULL REFERENCES companies(id),department_id text NOT NULL REFERENCES departments(id),
 mailbox_id text REFERENCES agency_mailboxes(id),channel text NOT NULL CHECK(channel IN ('email','whatsapp')),
 external_id text NOT NULL,sender text NOT NULL,subject text NOT NULL,body text NOT NULL,
 message_id text,in_reply_to text,received_at timestamptz NOT NULL,service_until timestamptz,
 lead_id text REFERENCES leads(id),agent_id text REFERENCES employees(id),
 classification text NOT NULL DEFAULT 'pending',classification_reason text NOT NULL DEFAULT '',
 task_id text REFERENCES assignments(id),status text NOT NULL DEFAULT 'new',human_owned boolean NOT NULL DEFAULT false,
 handoff_at timestamptz,created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(channel,external_id));
CREATE TABLE IF NOT EXISTS communication_outbox(
 id text PRIMARY KEY,company_id text NOT NULL REFERENCES companies(id),case_id text REFERENCES communication_cases(id),
 mailbox_id text REFERENCES agency_mailboxes(id),channel text NOT NULL CHECK(channel IN ('email','whatsapp')),
 purpose text NOT NULL CHECK(purpose IN ('owner_handoff','handoff_notice','reply','outreach','follow_up','test')),
 recipient text NOT NULL,subject text NOT NULL,body text NOT NULL,
 idempotency_key text NOT NULL UNIQUE,status text NOT NULL DEFAULT 'draft',
 approved_by text,approved_at timestamptz,provider_id text,provider_response text,
 sending_at timestamptz,sent_at timestamptz,last_error text,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS communication_case_work ON communication_cases(department_id,status,received_at);
CREATE INDEX IF NOT EXISTS communication_outbox_work ON communication_outbox(status,created_at);
INSERT INTO settings(key,value) VALUES('communication_policy',
 '{"enabled":false,"b2bContinuous":false,"privateLeadOnly":true,"autoHandoff":false,"outreachDailyLimit":25,"ownerEmail":"info@gevelzorg.be","whatsappNumber":"+32470987076"}') ON CONFLICT DO NOTHING;
INSERT INTO agency_migrations(version) VALUES(8) ON CONFLICT DO NOTHING;
-- Owner decision 23 Nov 2026: raise the B2B first-contact cap from 10 to 25 per working day, once.
-- Guarded by migration 12 so a later, lower owner choice is never raised again.
UPDATE settings SET value=jsonb_set(value,'{outreachDailyLimit}','25') WHERE key='communication_policy' AND NOT EXISTS(SELECT 1 FROM agency_migrations WHERE version=12);
UPDATE settings SET value=jsonb_set(value,'{dailyLimit}','25') WHERE key='auto_outreach_policy' AND (value->>'dailyLimit')::int=10 AND NOT EXISTS(SELECT 1 FROM agency_migrations WHERE version=12);
INSERT INTO agency_migrations(version) VALUES(12) ON CONFLICT DO NOTHING;
-- Owner request 28 Nov 2026: a mailbox per company. Existing rows keep the current provider (JouwWeb, gevelzorg.be);
-- brand mailboxes use Zoho. The provider decides the transport; credentials stay sealed in the credentials column.
ALTER TABLE agency_mailboxes ADD COLUMN IF NOT EXISTS provider text NOT NULL DEFAULT 'jouwweb';
CREATE INDEX IF NOT EXISTS communication_outbox_company ON communication_outbox(company_id,purpose,status);
`;
