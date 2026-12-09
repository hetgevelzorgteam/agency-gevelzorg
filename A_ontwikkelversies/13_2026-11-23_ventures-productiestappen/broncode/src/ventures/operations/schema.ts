import {offerSchema} from "./offers";
import {commercialSchema} from "./commercial";
export const operationsSchema = [
  offerSchema,
  commercialSchema,
  `CREATE TABLE IF NOT EXISTS ventures.ops_clock (
    singleton boolean PRIMARY KEY CHECK(singleton), started_at timestamptz NOT NULL DEFAULT now(),
    report_cursor timestamptz NOT NULL DEFAULT now(), last_tick timestamptz)`,
  "INSERT INTO ventures.ops_clock(singleton) VALUES(true) ON CONFLICT DO NOTHING",
  `CREATE TABLE IF NOT EXISTS ventures.ops_jobs (
    id text PRIMARY KEY, kind text NOT NULL CHECK(kind IN ('discover','analyse')), department text NOT NULL REFERENCES ventures.departments,
    worker text NOT NULL REFERENCES ventures.people, input jsonb NOT NULL, due timestamptz NOT NULL,
    status text NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','running','done','failed')),
    attempts int NOT NULL DEFAULT 0, lease text, expires timestamptz, detail text, done_at timestamptz, result jsonb)`,
  "CREATE INDEX IF NOT EXISTS ops_ready ON ventures.ops_jobs(status,due)",
  `CREATE TABLE IF NOT EXISTS ventures.ops_observations (
    id text PRIMARY KEY, opportunity text NOT NULL REFERENCES ventures.opportunities, body jsonb NOT NULL,
    observed_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS ventures.ops_reports (
    cutoff timestamptz PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT now(), body jsonb NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS ventures.ops_alerts (
    id text PRIMARY KEY, body text NOT NULL, raised_at timestamptz NOT NULL DEFAULT now(), resolved_at timestamptz)`,
  `CREATE TABLE IF NOT EXISTS ventures.ops_samples (
    minute timestamptz PRIMARY KEY, observed_at timestamptz NOT NULL, processed integer NOT NULL CHECK(processed>=0))`,
  `CREATE TABLE IF NOT EXISTS ventures.ops_limits (
    scope text PRIMARY KEY, cents integer NOT NULL DEFAULT 0 CHECK(cents>=0), updated_by text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())`,
  "INSERT INTO ventures.ops_limits(scope,updated_by) VALUES('company','install') ON CONFLICT DO NOTHING",
  `CREATE TABLE IF NOT EXISTS ventures.ops_limit_history(
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,scope text NOT NULL,cents integer NOT NULL,
    owner_id text NOT NULL,recorded_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS ventures.ops_usage (
    id text PRIMARY KEY, department text NOT NULL REFERENCES ventures.departments, category text NOT NULL,
    period date NOT NULL, reserved integer NOT NULL CHECK(reserved>=0), actual integer CHECK(actual>=0),
    evidence text, created_at timestamptz NOT NULL DEFAULT now())`,
];
