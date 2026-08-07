# Security and Audit

> **Purpose** — Authentication, authorisation, the audit trail, and data-handling rules.
> **Read this if** — you are implementing auth, guarding an endpoint, or writing anything that mutates data.
> **Depends on** — [`03-data-model.md`](./03-data-model.md) (`users`, `api_tokens`, `audit_events`), [`09-api-contract.md`](./09-api-contract.md).
> **Defines** — token model, RBAC matrix, audit event catalogue, retention, secrets handling.

---

## §1 Threat model

This is an **internal tool** behind Kideco's perimeter, not a public service. The realistic risks are therefore not anonymous attackers but:

| Risk                                                                | Mitigation                                                                            |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| A figure in a fuel claim dispute cannot be defended                 | Full provenance and an append-only audit trail (§4)                                   |
| Someone silently changes a reference value and old results shift    | Effect-dated reference data and versioned results `[03 §5.3]`, `[06 §10]`             |
| A contractor's FMS token is used to write another contractor's data | Contractor-scoped tokens with a single permitted endpoint (§2.2)                      |
| An operator accidentally overwrites a good batch                    | Explicit replace decision, `superseded` retention `[04 §5]`                           |
| The LLM leaks operational data                                      | Payload is engine-computed figures only, with no credentials or raw files `[08 §4.1]` |

## §2 Authentication

### §2.1 Human users — JWT

| Property         | Value                                                                                                                   |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Access token     | JWT, 15 minutes, `Authorization: Bearer`                                                                                |
| Refresh token    | Opaque random string, 7 days, **hashed at rest** in `refresh_tokens`                                                    |
| Claims           | `sub` (user id), `role`, `iat`, `exp`, `jti`                                                                            |
| Rotation         | Refresh rotates the token and revokes the previous one                                                                  |
| Password storage | Argon2id (or bcrypt cost ≥ 12)                                                                                          |
| Logout           | Revokes the submitted current-device refresh token; other device sessions remain active; access tokens expire naturally |

> **MUST NOT** put anything in the JWT that authorisation depends on beyond `sub` and `role`. Capabilities are resolved server-side per request, so a role change takes effect without waiting for token expiry.

### §2.2 Contractor FMS — API tokens

| Property           | Value                                                  |
| ------------------ | ------------------------------------------------------ |
| Format             | Long random secret, shown **exactly once** at creation |
| Storage            | SHA-256 hash only, in `api_tokens.token_hash`          |
| Scope              | Bound to one `contractor_id`                           |
| Permitted endpoint | `POST /ingest/fms` **only**                            |
| Revocation         | `revoked_at`; checked on every request                 |
| Tracking           | `last_used_at` updated per request                     |

> **MUST:** a token may only submit data for **its own contractor**. A payload naming a different `contractorCode` is rejected with `FORBIDDEN`, even if that contractor exists.

## §3 Authorisation

Two roles `[02 §1]`. `operator` is the stored value for **Operator/Analis**.

### §3.1 RBAC matrix

| Capability                                                 | Admin | Operator/Analis | API token |
| ---------------------------------------------------------- | :---: | :-------------: | :-------: |
| View dashboards, FR, breakdowns, deviations                |  ✅   |       ✅        |    ❌     |
| View forecasts, emission, cost, claim reports              |  ✅   |       ✅        |    ❌     |
| Run the what-if simulator and gap-solver                   |  ✅   |       ✅        |    ❌     |
| Generate insights                                          |  ✅   |       ✅        |    ❌     |
| Import Excel, submit manual rows                           |  ✅   |       ✅        |    ❌     |
| Submit FMS payload                                         |  ❌   |       ❌        |    ✅     |
| Replace/supersede a batch                                  |  ✅   |       ✅        |    ❌     |
| Acknowledge or dismiss exceptions                          |  ✅   |       ✅        |    ❌     |
| **Resolve review items (create aliases, types, profiles)** |  ✅   |       ❌        |    ❌     |
| **Manage unit master data**                                |  ✅   |       ❌        |    ❌     |
| **Manage SPO reference data**                              |  ✅   |       ❌        |    ❌     |
| **Manage monthly plans and production targets**            |  ✅   |       ❌        |    ❌     |
| **Manage fuel prices and settings**                        |  ✅   |       ❌        |    ❌     |
| **Manage users and API tokens**                            |  ✅   |       ❌        |    ❌     |
| View the audit trail                                       |  ✅   | ✅ (read-only)  |    ❌     |

### §3.2 Rules

- **AZ1** — Authorisation is enforced **server-side on every request**. Frontend gating is a usability affordance only `[10 §2.2]`.
- **AZ2** — Deny by default. A new endpoint without an explicit capability is inaccessible to non-admins.
- **AZ3** — Reference-data mutation is admin-only, because a single SPO change moves every downstream figure.
- **AZ4** — Operators can ingest and correct **data**, never **reference values**. This separation is what keeps a claim defensible: the person entering data cannot move the yardstick it is measured against.
- **AZ5** — There is no contractor-facing role `[01 §3.2]`.

## §4 Audit trail

### §4.1 Principles

| #   | Principle                                                                                                                    |
| --- | ---------------------------------------------------------------------------------------------------------------------------- |
| A1  | `audit_events` is **append-only**. The application database role holds `INSERT` and `SELECT` only — no `UPDATE`, no `DELETE` |
| A2  | Every mutation records actor, action, entity, before-state, after-state, timestamp                                           |
| A3  | Raw ingest payloads are retained **verbatim**, separate from parsed facts `[03 §6.1]`                                        |
| A4  | Calculation results are **versioned**, never overwritten `[06 §10]`                                                          |
| A5  | Automated actions (auto-mapped aliases, recomputations) are audited too, with `auto: true` in `context`                      |

All application mutations use the shared server `AuditService`. It records the human actor or
scoped API-token actor, action, entity, before/after state, request context, and database timestamp
inside the mutation transaction where a transaction exists. Application privileges remain
`SELECT`/`INSERT` on `audit_events`; update and delete are denied at database level.

### §4.2 Event catalogue

| Action                                                                         | Recorded because                                              |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| `auth.login`, `auth.login_failed`, `auth.refresh`, `auth.logout`               | Access accountability and refresh-token rotation              |
| `batch.import`, `batch.replace`, `batch.reject`                                | Which data entered, from whom, when                           |
| `row.quarantine`, `row.replay`                                                 | Why a row was excluded and when it re-entered                 |
| `alias.create`, `alias.auto_map`, `alias.delete`                               | Naming decisions change fleet counts and therefore FR         |
| `review.resolve`, `review.dismiss`                                             | The human decision and its rationale                          |
| `unit_type.create/update`, `profile.create`                                    | Master data changes                                           |
| `spo.update`, `plan.update`, `target.update`, `price.update`, `setting.update` | Every yardstick change                                        |
| `fr.recomputed`                                                                | Result versioning, with `inputs_hash` before and after        |
| `user.create/update`, `token.issue/revoke`                                     | Account and credential lifecycle                              |
| `export.generate`                                                              | What left the system, with its scope                          |
| `insight.generate`                                                             | Which payload produced which narrative, with `prompt_version` |

### §4.3 Reconstructability requirement

> **MUST:** for any figure the system has ever shown, an auditor can reconstruct — the raw rows it came from, the reference values in effect, the plan and denominator used, every mapping decision applied, and who made them.

This is the design's answer to the business context: the system exists because fuel claims are disputed, and a number that cannot be reconstructed is worthless in a dispute.

## §5 Data handling

| Concern          | Rule                                                                                                           |
| ---------------- | -------------------------------------------------------------------------------------------------------------- |
| Personal data    | Only staff account data (name, email). No contractor personnel data is stored                                  |
| Operational data | Commercially sensitive; access requires authentication                                                         |
| LLM transmission | Only engine-computed figures and aggregate context `[08 §4.1]`. Never raw files, credentials, or personal data |
| Transport        | HTTPS in any non-local deployment                                                                              |
| Secrets          | Environment variables only. Never in the repository, the database, or client bundles `[12 §4]`                 |
| Client exposure  | `ANTHROPIC_API_KEY` and database credentials are server-side only; the browser never sees them                 |
| Backups          | Database dumps; treated as sensitive                                                                           |

## §6 Retention

| Data                    | Retention                                         | Rationale            |
| ----------------------- | ------------------------------------------------- | -------------------- |
| `audit_events`          | Indefinite                                        | Dispute evidence     |
| `raw_ingest_rows`       | ≥ 24 months                                       | Claim reconstruction |
| `hourly_facts`          | Indefinite, partitions archivable after 24 months | Historical analysis  |
| `fr_results`            | Indefinite, all versions                          | Reproducibility      |
| `insights`, `forecasts` | 12 months                                         | Regenerable          |
| `refresh_tokens`        | Deleted 30 days after expiry                      | Hygiene              |

## §7 Operational hardening

| Control          | Setting                                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------ |
| Rate limiting    | 100 req/min per user; 10/min for insight generation; 20/min per API token                        |
| Upload limits    | Max file size 25 MB; extensions `.xlsx`, `.xls`, `.csv` only; content-type verified, not trusted |
| Parser safety    | Spreadsheet parsing runs with formula evaluation disabled and external references blocked        |
| Input validation | Every request body validated at the boundary (NestJS pipes) before reaching a service            |
| SQL              | Parameterised queries or ORM only; string-built SQL is forbidden                                 |
| Errors           | Client responses carry a `requestId` and no stack traces or internal identifiers                 |
| CORS             | Explicit origin allowlist                                                                        |
| Dependencies     | Lockfiles committed; audit run before the demo                                                   |

```yaml
document: 11-security-and-audit
version: 1.0
auth:
  users:
    {
      type: jwt,
      access_ttl_min: 15,
      refresh_ttl_days: 7,
      refresh_hashed_at_rest: true,
      rotation: true,
    }
  password_hash: argon2id
  fms:
    {
      type: api_token,
      hash: sha256,
      scope: single_contractor,
      endpoints: ["POST /ingest/fms"],
      shown_once: true,
    }
roles: [admin, operator]
admin_only:
  - resolve_review_items
  - manage_unit_master_data
  - manage_spo
  - manage_plans_and_targets
  - manage_prices_and_settings
  - manage_users_and_tokens
shared:
  - view_all_analytics
  - import_and_correct_data
  - acknowledge_exceptions
authorization_enforced: server_side_every_request
default_policy: deny
audit:
  table: audit_events
  append_only: true
  app_role_grants: [INSERT, SELECT]
  includes_automated_actions: true
  reconstructability_required: true
retention:
  audit_events: indefinite
  raw_ingest_rows_months: 24
  fr_results: indefinite_all_versions
  insights_months: 12
llm_data_policy: engine_computed_figures_only_no_raw_files_no_credentials
secrets: environment_variables_server_side_only
upload_limits:
  { max_mb: 25, extensions: [xlsx, xls, csv], formula_evaluation: disabled }
```
