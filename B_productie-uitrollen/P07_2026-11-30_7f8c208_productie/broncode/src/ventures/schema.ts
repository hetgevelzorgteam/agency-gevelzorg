// Included only by the Ventures installation command. Review before applying to a shared DB.
import { attributionSchema } from "./ledger";
import { rehearsalSchema } from "./order-rehearsal";
import { memorySchema } from "./memory";
import { operationsSchema } from "./operations/schema";
export const statements = [
  "CREATE SCHEMA IF NOT EXISTS ventures",
  `CREATE TABLE IF NOT EXISTS ventures.departments (
    id text PRIMARY KEY, division text NOT NULL, brand text NOT NULL, revenue text NOT NULL,
    monthly_limit_cents integer NOT NULL DEFAULT 0 CHECK(monthly_limit_cents = 0),
    transaction_limit_cents integer NOT NULL DEFAULT 0 CHECK(transaction_limit_cents = 0)
  )`,
  `CREATE TABLE IF NOT EXISTS ventures.people (
    id text PRIMARY KEY, name text NOT NULL, title text NOT NULL, manager text NOT NULL,
    department text REFERENCES ventures.departments, instructions text NOT NULL, version integer NOT NULL DEFAULT 1
  )`,
  `CREATE TABLE IF NOT EXISTS ventures.opportunities (
    id text PRIMARY KEY, title text NOT NULL, source text NOT NULL, facts text NOT NULL, checked date NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS ventures.tasks (
    id text PRIMARY KEY, department text NOT NULL REFERENCES ventures.departments, title text NOT NULL,
    created_by text NOT NULL, from_department text REFERENCES ventures.departments, reason text NOT NULL,
    due date NOT NULL, opportunity text NOT NULL REFERENCES ventures.opportunities,
    status text NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','running','paused','cancelled','review','completed','failed')),
    next_step integer NOT NULL DEFAULT 0 CHECK(next_step BETWEEN 0 AND 4),
    cost_cents integer NOT NULL DEFAULT 0 CHECK(cost_cents = 0), created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(), result jsonb, review text,
    UNIQUE(opportunity, department)
  )`,
  `CREATE TABLE IF NOT EXISTS ventures.events (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, task text NOT NULL REFERENCES ventures.tasks,
    actor text NOT NULL, kind text NOT NULL, detail text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS ventures.notes (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, person text NOT NULL REFERENCES ventures.people,
    author text NOT NULL, body text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS ventures.prospects (
    domain text PRIMARY KEY, name text NOT NULL, department text NOT NULL REFERENCES ventures.departments,
    source text NOT NULL, qualification text NOT NULL, contact_state text NOT NULL DEFAULT 'research_only'
    CHECK(contact_state IN ('research_only','objected')), checked date NOT NULL
  )`,
  ...memorySchema,
  ...rehearsalSchema,
  attributionSchema,
  ...operationsSchema,
  "CREATE INDEX IF NOT EXISTS ventures_ready ON ventures.tasks(status, created_at)",
];
