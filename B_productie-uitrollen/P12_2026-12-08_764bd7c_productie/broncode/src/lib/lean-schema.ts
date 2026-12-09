// Slank GevelZorg-team en KBO-bedrijvenregister (migratie 14). Geen imports: wordt door schema.ts ingelezen.
// Het register bevat uitsluitend rechtspersonen uit KBO Open Data. Persoonsgegevens en KBO-mailadressen
// worden niet opgeslagen: de licentie verbiedt hergebruik van persoonsgegevens voor direct marketing.
export const leanSchema = `
ALTER TABLE employees ADD COLUMN IF NOT EXISTS previous_role text;
CREATE TABLE IF NOT EXISTS kbo_companies(
 enterprise_number text PRIMARY KEY, name text NOT NULL, legal_form text NOT NULL DEFAULT '', juridical_form_code text NOT NULL DEFAULT '',
 start_date text NOT NULL DEFAULT '', zipcode text NOT NULL DEFAULT '', municipality text NOT NULL DEFAULT '', street text NOT NULL DEFAULT '',
 region text NOT NULL, nace_codes jsonb NOT NULL DEFAULT '[]', categories jsonb NOT NULL DEFAULT '[]',
 website text NOT NULL DEFAULT '', canonical_domain text, snapshot_date text NOT NULL,
 status text NOT NULL DEFAULT 'new' CHECK(status IN ('new','no_website','no_generic_email','site_unavailable','lead','excluded')),
 lead_id text REFERENCES leads(id), checked_at timestamptz, note text NOT NULL DEFAULT '',
 imported_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS kbo_companies_queue ON kbo_companies(status,region);
CREATE INDEX IF NOT EXISTS kbo_companies_domain ON kbo_companies(canonical_domain);
CREATE TABLE IF NOT EXISTS kbo_imports(id text PRIMARY KEY, snapshot_date text NOT NULL DEFAULT '', extract_number text NOT NULL DEFAULT '',
 status text NOT NULL CHECK(status IN ('running','completed','failed')), counts jsonb NOT NULL DEFAULT '{}', error text NOT NULL DEFAULT '',
 started_by text NOT NULL, started_at timestamptz NOT NULL DEFAULT now(), finished_at timestamptz);
INSERT INTO agency_migrations(version) VALUES(14) ON CONFLICT DO NOTHING;
`;
