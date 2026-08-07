# API Contract

> **Purpose** — The complete HTTP interface: conventions, authentication, key flows, the OpenAPI 3.1 specification, and the error catalogue.
> **Read this if** — you are implementing or consuming any endpoint.
> **Depends on** — [`03-data-model.md`](./03-data-model.md) (entities), [`04`](./04-ingest-pipeline.md)–[`08`](./08-llm-insight.md) (behaviour), [`11-security-and-audit.md`](./11-security-and-audit.md) (authorisation).
> **Defines** — REST conventions, response envelope, pagination, idempotency, the full endpoint surface, error codes.

---

## §1 Conventions

| Aspect     | Rule                                                                                                   |
| ---------- | ------------------------------------------------------------------------------------------------------ |
| Base path  | `/api/v1`                                                                                              |
| Format     | JSON, `application/json; charset=utf-8`; file upload uses `multipart/form-data`                        |
| Casing     | `camelCase` in JSON bodies; `kebab-case` in paths; `camelCase` in query parameters                     |
| Dates      | ISO 8601. Instants are UTC with `Z`; business dates are `YYYY-MM-DD`                                   |
| Numbers    | JSON numbers; monetary and physical values carry an explicit unit in the enclosing object              |
| Nulls      | A value that could not be computed is `null` with an accompanying warning — **never** `0` `[02 §6 I4]` |
| Versioning | Breaking changes bump the path version                                                                 |

### §1.1 Response envelope

Every response uses one shape:

```json
{
  "data": {},
  "meta": { "requestId": "…", "generatedAt": "2026-08-05T09:12:00Z" },
  "error": null
}
```

On failure `data` is `null` and `error` is populated (§7). List endpoints add pagination to `meta`:

```json
{
  "data": [],
  "meta": {
    "requestId": "…",
    "page": { "number": 1, "size": 50, "totalItems": 1284, "totalPages": 26 }
  },
  "error": null
}
```

The canonical list contract is always `data: []`; pagination metadata never appears inside
`data`. Clients must treat a missing mandatory list as a contract error. The maximum `pageSize`
is 200. Batch detail additionally exposes `postProcess` with only `status`, `attempts`,
`nextRunAt`, and `completedAt`; internal stack traces are never serialized.

### §1.2 Common parameters

| Parameter          | Applies to           | Values                                           |
| ------------------ | -------------------- | ------------------------------------------------ |
| `page`, `pageSize` | List endpoints       | default 1, 50; max size 200                      |
| `sort`             | List endpoints       | `field:asc` / `field:desc`                       |
| `contractorId`     | Analytical endpoints | UUID; omit for all contractors                   |
| `activity`         | Analytical endpoints | `loading`, `hauling`, `supporting`, `dewatering` |
| `periodType`       | Analytical endpoints | `hour`, `shift`, `day`, `month`, `year`          |
| `from`, `to`       | Analytical endpoints | business dates, inclusive                        |

Read-model list handlers accept `sort` only from their endpoint-specific allowlist; an unknown
field or direction falls back to the documented stable default rather than reaching SQL.

### §1.3 Provenance metadata

> **MUST:** analytical responses include a `provenance` object naming the SPO version, monthly plan, denominator, engine version, and data coverage used. A figure without provenance cannot be defended in a claim dispute `[07 §7.1]`.

## §2 Authentication and authorisation

| Mechanism                                                                                 | Used by                              |
| ----------------------------------------------------------------------------------------- | ------------------------------------ |
| **JWT bearer** — 15-minute access token, 7-day refresh token                              | Human users (Admin, Operator/Analis) |
| **API token** — `Authorization: Bearer <token>`, hashed at rest, scoped to one contractor | Contractor FMS ingest only           |

An API token may call **only** `POST /ingest/fms`. Full RBAC matrix in [`11 §3`](./11-security-and-audit.md).

## §3 Key flows

### §3.1 Excel import

```mermaid
sequenceDiagram
    participant OP as Operator
    participant API as API
    participant ING as Ingest pipeline
    participant AL as Alias service
    participant CALC as Calculation engine

    OP->>API: POST /ingest/excel (file, contractorId, date, shift)
    API->>ING: create batch, hash file
    ING-->>API: 202 Accepted {batchId, status: parsing}
    API-->>OP: batchId

    ING->>ING: parse rows verbatim
    ING->>AL: resolve distinct unit names
    AL-->>ING: resolved / ambiguous / unknown
    ING->>ING: validate rows
    ING->>ING: persist accepted facts (one transaction)
    ING->>CALC: recompute roll-ups and FR

    OP->>API: GET /batches/{batchId}
    API-->>OP: {status, accepted, rejected, exceptions[]}
```

### §3.2 Alias review

```mermaid
sequenceDiagram
    participant AD as Admin
    participant API as API
    participant AL as Alias service
    participant RP as Replay service

    AD->>API: GET /review-items?status=pending
    API-->>AD: items with ranked candidates and occurrence counts
    AD->>API: POST /review-items/{id}/resolve {decision:"merge", unitTypeId}
    API->>AL: create alias, write audit event
    API->>RP: replay quarantined rows for that name
    RP-->>API: {rowsReplayed, batchesTouched, factsCreated}
    API-->>AD: 200 with concrete impact summary
```

### §3.3 On-demand insight

```mermaid
sequenceDiagram
    participant U as User
    participant API as API
    participant CALC as Calculation engine
    participant INS as Insight service
    participant LLM as Claude API

    U->>API: POST /insights/generate {layer:"period", scope}
    API->>CALC: fetch computed figures and lever attribution
    CALC-->>API: engine facts
    API->>INS: build payload, hash
    INS->>INS: cache lookup
    alt cache hit
        INS-->>API: cached insight
    else miss
        INS->>LLM: system prompt + payload
        LLM-->>INS: structured output
        INS->>INS: validate every number against payload
        alt validation fails
            INS-->>API: deterministic layer-1 fallback
        else passes
            INS->>INS: store
            INS-->>API: insight
        end
    end
    API-->>U: insight + {cached, source}
```

## §4 Endpoint surface

| Group                 | Endpoints                                                                                                                                                                                          |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Auth                  | `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`                                                                                                                      |
| Contractors           | `GET`/`POST` `/contractors`, `GET`/`PATCH` `/contractors/{id}`                                                                                                                                     |
| Unit master           | `GET`/`POST` `/unit-types`, `GET`/`PATCH` `/unit-types/{id}`, `GET`/`POST` `/unit-types/{id}/aliases`, `DELETE /aliases/{id}`, `GET`/`POST` `/unit-types/{id}/profiles`                            |
| SPO                   | `GET`/`PUT` `/spo/fuel-ranges`, `GET`/`PUT` `/spo/availability`, `GET`/`PUT` `/spo/productivity`                                                                                                   |
| Plans and targets     | `GET`/`POST` `/plans/monthly`, `GET`/`PUT` `/plans/monthly/{id}`, `GET`/`PUT` `/plans/monthly/{id}/units`, `GET`/`PUT` `/production-targets`, `GET`/`POST` `/fuel-prices`, `GET`/`PUT` `/settings` |
| Ingest                | `POST /ingest/excel`, `POST /ingest/manual`, `POST /ingest/fms`, `GET /batches`, `GET /batches/{id}`, `POST /batches/{id}/replace`, `GET /batches/{id}/rows`                                       |
| Exceptions and review | `GET /exceptions`, `PATCH /exceptions/{id}`, `GET /review-items`, `POST /review-items/{id}/resolve`, `POST /review-items/bulk-resolve`                                                             |
| Analytics — core      | `GET /fuel-ratio`, `GET /fuel-ratio/breakdown`, `GET /fuel-ratio/deviation`, `GET /dashboard/summary`                                                                                              |
| Analytics — derived   | `GET /forecast`, `GET /emission`, `GET /cost`, `POST /simulate`, `GET /gap-solver`, `GET /reports/fuel-claim`                                                                                      |
| Insight               | `GET /insights`, `POST /insights/generate`                                                                                                                                                         |
| Notifications         | `GET /notifications`, `POST /notifications/{id}/read`                                                                                                                                              |
| Admin                 | `GET`/`POST` `/users`, `PATCH /users/{id}`, `GET`/`POST` `/api-tokens`, `DELETE /api-tokens/{id}`, `GET /audit-events`                                                                             |

## §5 OpenAPI 3.1 specification

```yaml
openapi: 3.1.0
info:
  title: Kideco Fuel Ratio Monitoring API
  version: 1.0.0
  description: >-
    Internal API for monitoring activity-based Fuel Ratio across mining
    contractors. All numeric figures originate from the calculation engine.
servers:
  - url: /api/v1
security:
  - bearerAuth: []

tags:
  - name: Auth
  - name: Master Data
  - name: SPO
  - name: Plans
  - name: Ingest
  - name: Review
  - name: Analytics
  - name: Insight
  - name: Admin

paths:
  /auth/login:
    post:
      tags: [Auth]
      summary: Authenticate a Kideco user
      security: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [email, password]
              properties:
                email: { type: string, format: email }
                password: { type: string, format: password }
      responses:
        "200":
          description: Tokens issued
          content:
            application/json:
              schema:
                allOf:
                  - $ref: "#/components/schemas/Envelope"
                  - type: object
                    properties:
                      data: { $ref: "#/components/schemas/AuthTokens" }
        "401": { $ref: "#/components/responses/Unauthorized" }

  /auth/refresh:
    post:
      tags: [Auth]
      summary: Exchange a refresh token for a new access token
      security: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [refreshToken]
              properties:
                refreshToken: { type: string }
      responses:
        "200":
          description: Previous refresh token revoked and new tokens issued
          content:
            application/json:
              schema:
                allOf:
                  - $ref: "#/components/schemas/Envelope"
                  - type: object
                    properties:
                      data: { $ref: "#/components/schemas/AuthTokens" }
        "401": { $ref: "#/components/responses/Unauthorized" }

  /auth/logout:
    post:
      tags: [Auth]
      summary: Revoke one current-device refresh token
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [refreshToken]
              properties:
                refreshToken: { type: string }
      responses:
        "200":
          description: Session is revoked; repeated calls remain successful
          content:
            application/json:
              schema:
                allOf:
                  - $ref: "#/components/schemas/Envelope"
                  - type: object
                    properties:
                      data:
                        type: object
                        required: [revoked]
                        properties:
                          revoked: { type: boolean, const: true }
        "401": { $ref: "#/components/responses/Unauthorized" }

  /auth/me:
    get:
      tags: [Auth]
      summary: Current user profile and role
      responses:
        "200":
          description: Active profile with the current database role
          content:
            application/json:
              schema:
                allOf:
                  - $ref: "#/components/schemas/Envelope"
                  - type: object
                    properties:
                      data: { $ref: "#/components/schemas/UserProfile" }
        "401": { $ref: "#/components/responses/Unauthorized" }

  /contractors:
    get:
      tags: [Master Data]
      summary: List contractors
      parameters:
        - $ref: "#/components/parameters/Page"
        - $ref: "#/components/parameters/PageSize"
      responses:
        "200": { description: Contractor list }
    post:
      tags: [Master Data]
      summary: Create a contractor
      description: Requires the admin role.
      requestBody:
        required: true
        content:
          application/json:
            schema: { $ref: "#/components/schemas/ContractorInput" }
      responses:
        "201": { description: Created }
        "403": { $ref: "#/components/responses/Forbidden" }

  /contractors/{id}:
    parameters: [{ $ref: "#/components/parameters/IdPath" }]
    get:
      tags: [Master Data]
      summary: Get a contractor
      responses:
        "200": { description: Contractor }
        "404": { $ref: "#/components/responses/NotFound" }
    patch:
      tags: [Master Data]
      summary: Update a contractor
      responses:
        "200": { description: Updated }

  /unit-types:
    get:
      tags: [Master Data]
      summary: List canonical unit types
      parameters:
        - name: activity
          in: query
          schema: { $ref: "#/components/schemas/Activity" }
        - name: search
          in: query
          schema: { type: string }
        - $ref: "#/components/parameters/Page"
        - $ref: "#/components/parameters/PageSize"
      responses:
        "200": { description: Unit type list }
    post:
      tags: [Master Data]
      summary: Create a canonical unit type
      requestBody:
        required: true
        content:
          application/json:
            schema: { $ref: "#/components/schemas/UnitTypeInput" }
      responses:
        "201": { description: Created }

  /unit-types/{id}:
    parameters: [{ $ref: "#/components/parameters/IdPath" }]
    get:
      tags: [Master Data]
      summary: Get a unit type with its aliases and profiles
      responses:
        "200": { description: Unit type }
    patch:
      tags: [Master Data]
      summary: Update a unit type
      responses:
        "200": { description: Updated }

  /unit-types/{id}/aliases:
    parameters: [{ $ref: "#/components/parameters/IdPath" }]
    get:
      tags: [Master Data]
      summary: List aliases of a unit type
      responses:
        "200": { description: Alias list }
    post:
      tags: [Master Data]
      summary: Add an alias
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [rawName]
              properties:
                rawName:
                  {
                    type: string,
                    description: Stored verbatim; normalized server-side,
                  }
      responses:
        "201": { description: Created }
        "409":
          { description: Normalized name already maps to another unit type }

  /aliases/{id}:
    parameters: [{ $ref: "#/components/parameters/IdPath" }]
    delete:
      tags: [Master Data]
      summary: Remove an alias
      responses:
        "204": { description: Removed }

  /unit-types/{id}/profiles:
    parameters: [{ $ref: "#/components/parameters/IdPath" }]
    get:
      tags: [Master Data]
      summary: List parameter profiles of a unit type
      responses:
        "200": { description: Profile list }
    post:
      tags: [Master Data]
      summary: Create a parameter profile
      description: >-
        Used when one unit type name carries different PA/UA/flow values,
        for example KSB-1 and KSB-2.
      requestBody:
        required: true
        content:
          application/json:
            schema: { $ref: "#/components/schemas/UnitProfileInput" }
      responses:
        "201": { description: Created }

  /spo/fuel-ranges:
    get:
      tags: [SPO]
      summary: Effective fuel consumption ranges
      parameters:
        - name: unitTypeId
          in: query
          schema: { type: string, format: uuid }
        - name: asOf
          in: query
          schema: { type: string, format: date }
        - name: conflictedOnly
          in: query
          description: Return only types whose seed data carried conflicting values.
          schema: { type: boolean }
      responses:
        "200": { description: Fuel range list }
    put:
      tags: [SPO]
      summary: Set a fuel range, creating a new effect-dated record
      requestBody:
        required: true
        content:
          application/json:
            schema: { $ref: "#/components/schemas/FuelRangeInput" }
      responses:
        "200": { description: Stored }

  /spo/availability:
    get:
      tags: [SPO]
      summary: Effective PA and UA per activity
      responses:
        "200": { description: Availability list }
    put:
      tags: [SPO]
      summary: Set PA and UA for an activity
      responses:
        "200": { description: Stored }

  /spo/productivity:
    get:
      tags: [SPO]
      summary: Effective loader productivity values
      responses:
        "200": { description: Productivity list }
    put:
      tags: [SPO]
      summary: Set loader productivity
      responses:
        "200": { description: Stored }

  /plans/monthly:
    get:
      tags: [Plans]
      summary: List monthly plans
      parameters:
        - name: contractorId
          in: query
          schema: { type: string, format: uuid }
        - name: year
          in: query
          schema: { type: integer }
      responses:
        "200": { description: Plan list }
    post:
      tags: [Plans]
      summary: Create a monthly plan
      requestBody:
        required: true
        content:
          application/json:
            schema: { $ref: "#/components/schemas/MonthlyPlanInput" }
      responses:
        "201": { description: Created }

  /plans/monthly/{id}:
    parameters: [{ $ref: "#/components/parameters/IdPath" }]
    get:
      tags: [Plans]
      summary: Get a monthly plan with its planned populations
      responses:
        "200": { description: Plan }
    put:
      tags: [Plans]
      summary: Update a monthly plan
      responses:
        "200": { description: Updated }

  /plans/monthly/{id}/units:
    parameters: [{ $ref: "#/components/parameters/IdPath" }]
    get:
      tags: [Plans]
      summary: Planned unit population for the month
      responses:
        "200": { description: Planned population list }
    put:
      tags: [Plans]
      summary: Replace the planned unit population
      responses:
        "200": { description: Updated }

  /production-targets:
    get:
      tags: [Plans]
      summary: Annual production targets
      description: >-
        The Family B denominator. No multiplier is applied to this value.
      responses:
        "200": { description: Target list }
    put:
      tags: [Plans]
      summary: Set the annual production target
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [year, targetBcm]
              properties:
                year: { type: integer, example: 2026 }
                targetBcm: { type: number, example: 86930000 }
      responses:
        "200": { description: Stored }

  /fuel-prices:
    get:
      tags: [Plans]
      summary: List effective fuel prices
      responses:
        "200": { description: Price list }
    post:
      tags: [Plans]
      summary: Add an effect-dated fuel price
      requestBody:
        required: true
        content:
          application/json:
            schema: { $ref: "#/components/schemas/FuelPriceInput" }
      responses:
        "201": { description: Created }

  /settings:
    get:
      tags: [Admin]
      summary: Read application settings
      responses:
        "200": { description: Settings }
    put:
      tags: [Admin]
      summary: Update a setting, creating a new effect-dated record
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [key, value]
              properties:
                key:
                  { type: string, example: emission_factor_kg_co2e_per_liter }
                value: {}
                sourceNote:
                  {
                    type: string,
                    description: Required for factors that need a citation,
                  }
      responses:
        "200": { description: Stored }

  /ingest/excel:
    post:
      tags: [Ingest]
      summary: Import a contractor shift file
      description: Primary ingest door, used twice a day by an operator.
      requestBody:
        required: true
        content:
          multipart/form-data:
            schema:
              type: object
              required: [file, contractorId, businessDate, shift]
              properties:
                file: { type: string, format: binary }
                contractorId: { type: string, format: uuid }
                businessDate: { type: string, format: date }
                shift: { $ref: "#/components/schemas/Shift" }
                replaceExisting:
                  type: boolean
                  default: false
                  description: Required when a batch already exists for this key with different content.
      responses:
        "202":
          description: Batch accepted for processing
          content:
            application/json:
              schema:
                allOf:
                  - $ref: "#/components/schemas/Envelope"
                  - type: object
                    properties:
                      data: { $ref: "#/components/schemas/Batch" }
        "409": { description: Duplicate batch; identical file already imported }
        "422": { $ref: "#/components/responses/ValidationError" }

  /ingest/manual:
    post:
      tags: [Ingest]
      summary: Submit rows entered by hand
      description: >-
        Fallback door for correcting rejected rows, contractors without an FMS,
        and patching gaps. Runs the identical pipeline and validation.
      requestBody:
        required: true
        content:
          application/json:
            schema: { $ref: "#/components/schemas/IngestPayload" }
      responses:
        "202": { description: Batch accepted }
        "422": { $ref: "#/components/responses/ValidationError" }

  /ingest/fms:
    post:
      tags: [Ingest]
      summary: Contractor FMS push
      description: Authenticated with a contractor-scoped API token.
      security:
        - apiTokenAuth: []
      parameters:
        - name: Idempotency-Key
          in: header
          required: true
          schema: { type: string }
      requestBody:
        required: true
        content:
          application/json:
            schema: { $ref: "#/components/schemas/IngestPayload" }
      responses:
        "202": { description: Batch accepted }
        "200": { description: Idempotent replay of a previous request }

  /batches:
    get:
      tags: [Ingest]
      summary: List ingest batches
      parameters:
        - name: contractorId
          in: query
          schema: { type: string, format: uuid }
        - name: status
          in: query
          schema: { $ref: "#/components/schemas/BatchStatus" }
        - name: from
          in: query
          schema: { type: string, format: date }
        - name: to
          in: query
          schema: { type: string, format: date }
        - name: missingOnly
          in: query
          description: Return expected-but-absent contractor shifts instead of existing batches.
          schema: { type: boolean }
        - $ref: "#/components/parameters/Page"
        - $ref: "#/components/parameters/PageSize"
      responses:
        "200": { description: Batch list }

  /batches/{id}:
    parameters: [{ $ref: "#/components/parameters/IdPath" }]
    get:
      tags: [Ingest]
      summary: Batch detail with counts and exceptions
      responses:
        "200": { description: Batch }

  /batches/{id}/replace:
    parameters: [{ $ref: "#/components/parameters/IdPath" }]
    post:
      tags: [Ingest]
      summary: Supersede this batch with a corrected import
      responses:
        "202":
          { description: Replacement batch created; original marked superseded }

  /batches/{id}/rows:
    parameters: [{ $ref: "#/components/parameters/IdPath" }]
    get:
      tags: [Ingest]
      summary: Raw rows as submitted, with per-row outcome
      responses:
        "200": { description: Raw row list }

  /exceptions:
    get:
      tags: [Review]
      summary: Exception centre
      parameters:
        - name: severity
          in: query
          schema: { $ref: "#/components/schemas/Severity" }
        - name: code
          in: query
          schema: { type: string }
        - name: status
          in: query
          schema: { type: string, enum: [pending, resolved, dismissed] }
        - name: contractorId
          in: query
          schema: { type: string, format: uuid }
        - $ref: "#/components/parameters/Page"
        - $ref: "#/components/parameters/PageSize"
      responses:
        "200": { description: Exception list }

  /exceptions/{id}:
    parameters: [{ $ref: "#/components/parameters/IdPath" }]
    patch:
      tags: [Review]
      summary: Acknowledge or dismiss an exception
      responses:
        "200": { description: Updated }

  /review-items:
    get:
      tags: [Review]
      summary: Unit names awaiting an admin decision
      parameters:
        - name: status
          in: query
          schema: { type: string, enum: [pending, resolved, dismissed] }
        - $ref: "#/components/parameters/Page"
        - $ref: "#/components/parameters/PageSize"
      responses:
        "200":
          description: Review item list with ranked candidates
          content:
            application/json:
              schema:
                allOf:
                  - $ref: "#/components/schemas/Envelope"
                  - type: object
                    properties:
                      data:
                        $ref: "#/components/schemas/ReviewItemList"

  /review-items/{id}/resolve:
    parameters: [{ $ref: "#/components/parameters/IdPath" }]
    post:
      tags: [Review]
      summary: Decide a review item and replay affected rows
      requestBody:
        required: true
        content:
          application/json:
            schema: { $ref: "#/components/schemas/ReviewDecision" }
      responses:
        "200":
          description: Decision applied, with the concrete replay impact
          content:
            application/json:
              schema:
                allOf:
                  - $ref: "#/components/schemas/Envelope"
                  - type: object
                    properties:
                      data: { $ref: "#/components/schemas/ReplayResult" }

  /review-items/bulk-resolve:
    post:
      tags: [Review]
      summary: Apply one decision to several review items
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [itemIds, decision]
              properties:
                itemIds:
                  type: array
                  items: { type: string, format: uuid }
                decision: { $ref: "#/components/schemas/ReviewDecision" }
      responses:
        "200": { description: Decisions applied }

  /fuel-ratio:
    get:
      tags: [Analytics]
      summary: Fuel Ratio actual versus baseline for a scope and period
      parameters:
        - $ref: "#/components/parameters/ContractorId"
        - $ref: "#/components/parameters/ActivityQuery"
        - $ref: "#/components/parameters/PeriodType"
        - $ref: "#/components/parameters/From"
        - $ref: "#/components/parameters/To"
      responses:
        "200":
          description: Fuel Ratio result
          content:
            application/json:
              schema:
                allOf:
                  - $ref: "#/components/schemas/Envelope"
                  - type: object
                    properties:
                      data: { $ref: "#/components/schemas/FuelRatioResult" }

  /fuel-ratio/breakdown:
    get:
      tags: [Analytics]
      summary: Fuel Ratio decomposed by activity, then by unit type
      parameters:
        - $ref: "#/components/parameters/ContractorId"
        - $ref: "#/components/parameters/PeriodType"
        - $ref: "#/components/parameters/From"
        - $ref: "#/components/parameters/To"
      responses:
        "200":
          description: Breakdown by activity and unit type
          content:
            application/json:
              schema:
                allOf:
                  - $ref: "#/components/schemas/Envelope"
                  - type: object
                    properties:
                      data:
                        type: object
                        properties:
                          items:
                            type: array
                            items: { $ref: "#/components/schemas/FuelRatioResult" }
                          total: { $ref: "#/components/schemas/FuelRatioResult" }

  /fuel-ratio/deviation:
    get:
      tags: [Analytics]
      summary: Deviation from baseline attributed to the three levers
      parameters:
        - $ref: "#/components/parameters/ContractorId"
        - $ref: "#/components/parameters/ActivityQuery"
        - $ref: "#/components/parameters/From"
        - $ref: "#/components/parameters/To"
      responses:
        "200":
          description: Lever attribution
          content:
            application/json:
              schema:
                allOf:
                  - $ref: "#/components/schemas/Envelope"
                  - type: object
                    properties:
                      data: { $ref: "#/components/schemas/LeverAttribution" }

  /dashboard/summary:
    get:
      tags: [Analytics]
      summary: Headline figures for the monitoring dashboard
      parameters:
        - $ref: "#/components/parameters/PeriodType"
        - $ref: "#/components/parameters/From"
        - $ref: "#/components/parameters/To"
      responses:
        "200":
          { description: Dashboard summary including per-contractor ranking }

  /forecast:
    get:
      tags: [Analytics]
      summary: Forecast fuel, emission, or cost
      parameters:
        - $ref: "#/components/parameters/ContractorId"
        - $ref: "#/components/parameters/ActivityQuery"
        - $ref: "#/components/parameters/From"
        - $ref: "#/components/parameters/To"
        - name: metric
          in: query
          required: true
          schema: { type: string, enum: [fuel_liters, emission_kg, cost_idr] }
        - name: horizonDays
          in: query
          schema: { type: integer, default: 30, maximum: 180 }
        - name: method
          in: query
          schema: { type: string, enum: [classic, ml], default: classic }
      responses:
        "200":
          description: Forecast series with method, quality and interval
          content:
            application/json:
              schema:
                allOf:
                  - $ref: "#/components/schemas/Envelope"
                  - type: object
                    properties:
                      data: { $ref: "#/components/schemas/Forecast" }
        "422": { description: INSUFFICIENT_HISTORY }

  /emission:
    get:
      tags: [Analytics]
      summary: Carbon emission for a scope and period
      parameters:
        - $ref: "#/components/parameters/ContractorId"
        - $ref: "#/components/parameters/ActivityQuery"
        - $ref: "#/components/parameters/From"
        - $ref: "#/components/parameters/To"
      responses:
        "200": { description: Emission figures including the cited factor }

  /cost:
    get:
      tags: [Analytics]
      summary: Fuel cost for a scope and period
      parameters:
        - $ref: "#/components/parameters/ContractorId"
        - $ref: "#/components/parameters/ActivityQuery"
        - $ref: "#/components/parameters/From"
        - $ref: "#/components/parameters/To"
      responses:
        "200":
          { description: Cost figures with the effective price and its date }

  /simulate:
    post:
      tags: [Analytics]
      summary: Recompute the baseline under hypothetical parameters
      description: Stateless. Nothing is persisted; results are labelled simulated.
      requestBody:
        required: true
        content:
          application/json:
            schema: { $ref: "#/components/schemas/SimulationInput" }
      responses:
        "200":
          {
            description: Simulated baseline with deltas against the real baseline,
          }

  /gap-solver:
    get:
      tags: [Analytics]
      summary: Computed options to close the productivity gap
      parameters:
        - $ref: "#/components/parameters/ContractorId"
        - name: targetPeriod
          in: query
          required: true
          schema: { type: string, example: 2026-08 }
      responses:
        "200":
          description: Ranked options, each carrying its full transparency payload
          content:
            application/json:
              schema:
                allOf:
                  - $ref: "#/components/schemas/Envelope"
                  - type: object
                    properties:
                      data:
                        type: object
                        properties:
                          gap: { $ref: "#/components/schemas/GapAssessment" }
                          options:
                            type: array
                            items:
                              { $ref: "#/components/schemas/SolutionOption" }

  /reports/fuel-claim:
    get:
      tags: [Analytics]
      summary: Fuel claim variance report
      parameters:
        - $ref: "#/components/parameters/ContractorId"
        - $ref: "#/components/parameters/From"
        - $ref: "#/components/parameters/To"
      responses:
        "200": { description: Claim report including its data-quality footer }

  /insights:
    get:
      tags: [Insight]
      summary: List cached insights for a scope
      parameters:
        - name: page
          in: query
          schema: { type: integer, minimum: 1, default: 1 }
        - name: pageSize
          in: query
          schema: { type: integer, minimum: 1, maximum: 200, default: 50 }
        - name: layer
          in: query
          schema: { type: string, enum: [batch, period, record] }
        - name: scopeRef
          in: query
          schema: { type: string }
      responses:
        "200": { description: Insight list }

  /insights/generate:
    post:
      tags: [Insight]
      summary: Generate or return a cached insight
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [layer, scopeRef]
              properties:
                layer: { type: string, enum: [batch, period, record] }
                scopeRef: { type: string }
                force: { type: boolean, default: false }
      responses:
        "200":
          description: Insight, flagged as cached, fresh, or deterministic fallback
          content:
            application/json:
              schema:
                allOf:
                  - $ref: "#/components/schemas/Envelope"
                  - type: object
                    properties:
                      data: { $ref: "#/components/schemas/Insight" }
        "429": { description: Per-user on-demand insight rate limit reached }

  /notifications:
    get:
      tags: [Admin]
      summary: List notifications for the current user
      parameters:
        - name: page
          in: query
          schema: { type: integer, minimum: 1, default: 1 }
        - name: pageSize
          in: query
          schema: { type: integer, minimum: 1, maximum: 200, default: 50 }
        - name: unreadOnly
          in: query
          schema: { type: boolean }
      responses:
        "200": { description: Notification list }

  /notifications/{id}/read:
    parameters: [{ $ref: "#/components/parameters/IdPath" }]
    post:
      tags: [Admin]
      summary: Mark a notification as read
      responses:
        "200": { description: Marked and returned in the standard response envelope }

  /users:
    get:
      tags: [Admin]
      summary: List users
      responses:
        "200": { description: User list }
    post:
      tags: [Admin]
      summary: Create a user
      responses:
        "201": { description: Created }

  /users/{id}:
    parameters: [{ $ref: "#/components/parameters/IdPath" }]
    patch:
      tags: [Admin]
      summary: Update a user, including role and active state
      responses:
        "200": { description: Updated }

  /api-tokens:
    get:
      tags: [Admin]
      summary: List contractor FMS tokens
      parameters:
        - $ref: "#/components/parameters/Page"
        - $ref: "#/components/parameters/PageSize"
      responses:
        "200":
          description: Token metadata; secrets are never returned
          content:
            application/json:
              schema:
                allOf:
                  - $ref: "#/components/schemas/Envelope"
                  - type: object
                    properties:
                      data: { $ref: "#/components/schemas/ApiTokenList" }
    post:
      tags: [Admin]
      summary: Issue a contractor FMS token
      requestBody:
        required: true
        content:
          application/json:
            schema: { $ref: "#/components/schemas/ApiTokenInput" }
      responses:
        "201":
          description: Created; the secret is shown exactly once
          content:
            application/json:
              schema:
                allOf:
                  - $ref: "#/components/schemas/Envelope"
                  - type: object
                    properties:
                      data: { $ref: "#/components/schemas/IssuedApiToken" }

  /api-tokens/{id}:
    parameters: [{ $ref: "#/components/parameters/IdPath" }]
    delete:
      tags: [Admin]
      summary: Revoke a token
      responses:
        "204": { description: Revoked }

  /audit-events:
    get:
      tags: [Admin]
      summary: Query the audit trail
      parameters:
        - name: entityType
          in: query
          schema: { type: string }
        - name: entityId
          in: query
          schema: { type: string }
        - name: actorUserId
          in: query
          schema: { type: string, format: uuid }
        - $ref: "#/components/parameters/From"
        - $ref: "#/components/parameters/To"
        - $ref: "#/components/parameters/Page"
        - $ref: "#/components/parameters/PageSize"
      responses:
        "200": { description: Audit event list }

  /audit-events/export:
    post:
      tags: [Admin, Analytics]
      summary: Record a user export
      description: Records export.generate before the client downloads a WYSIWYG report.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [format, scope, period, provisional, versions]
              properties:
                format: { type: string, enum: [csv, xlsx, pdf] }
                scope: { type: string }
                period: { type: string }
                denominator: { type: [number, 'null'] }
                coverage: { type: [number, 'null'] }
                provisional: { type: boolean }
                versions: { type: array, items: { type: string } }
      responses:
        "201": { description: Export audit recorded }

components:
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT
    apiTokenAuth:
      type: http
      scheme: bearer
      description: Contractor-scoped token; may call POST /ingest/fms only.

  parameters:
    IdPath:
      name: id
      in: path
      required: true
      schema: { type: string, format: uuid }
    Page:
      name: page
      in: query
      schema: { type: integer, default: 1, minimum: 1 }
    PageSize:
      name: pageSize
      in: query
      schema: { type: integer, default: 50, minimum: 1, maximum: 200 }
    Sort:
      name: sort
      in: query
      description: Endpoint-specific stable sort field and direction.
      schema: { type: string, pattern: "^[A-Za-z][A-Za-z0-9]*:(asc|desc)$" }
    ContractorId:
      name: contractorId
      in: query
      description: Omit to aggregate across all contractors.
      schema: { type: string, format: uuid }
    ActivityQuery:
      name: activity
      in: query
      schema: { $ref: "#/components/schemas/Activity" }
    PeriodType:
      name: periodType
      in: query
      schema:
        { type: string, enum: [hour, shift, day, month, year], default: month }
    From:
      name: from
      in: query
      schema: { type: string, format: date }
    To:
      name: to
      in: query
      schema: { type: string, format: date }

  responses:
    Unauthorized:
      description: Missing or invalid credentials
      content:
        application/json:
          schema: { $ref: "#/components/schemas/ErrorEnvelope" }
    Forbidden:
      description: Authenticated but not permitted
      content:
        application/json:
          schema: { $ref: "#/components/schemas/ErrorEnvelope" }
    NotFound:
      description: Resource not found
      content:
        application/json:
          schema: { $ref: "#/components/schemas/ErrorEnvelope" }
    ValidationError:
      description: Request or payload failed validation
      content:
        application/json:
          schema: { $ref: "#/components/schemas/ErrorEnvelope" }

  schemas:
    Envelope:
      type: object
      required: [data, meta, error]
      properties:
        data: {}
        meta: { $ref: "#/components/schemas/Meta" }
        error: { type: "null" }

    ErrorEnvelope:
      type: object
      properties:
        data: { type: "null" }
        meta: { $ref: "#/components/schemas/Meta" }
        error: { $ref: "#/components/schemas/ApiError" }

    Meta:
      type: object
      properties:
        requestId: { type: string }
        generatedAt: { type: string, format: date-time }
        page:
          type: object
          properties:
            number: { type: integer }
            size: { type: integer }
            totalItems: { type: integer }
            totalPages: { type: integer }
        provenance: { $ref: "#/components/schemas/Provenance" }

    ApiError:
      type: object
      required: [code, message]
      properties:
        code: { type: string, example: UNIT_AMBIGUOUS }
        message: { type: string }
        details: {}

    Provenance:
      type: object
      description: What the figures were computed from. Required on analytical responses.
      properties:
        engineVersion: { type: string }
        spoVersionIds:
          type: array
          items: { type: string, format: uuid }
        monthlyPlanIds:
          type: array
          items: { type: string, format: uuid }
        targetIds:
          type: array
          items: { type: string, format: uuid }
        denominator: { type: number, nullable: true, example: 86930000 }
        coverage:
          type: object
          properties:
            expectedBatches: { type: integer }
            presentBatches: { type: integer }
            ratio: { type: number }
            floor: { type: number }
        openExceptions: { type: integer }
        provisional:
          type: boolean
          description: True when batch coverage is below the configured floor.

    Activity:
      type: string
      enum: [loading, hauling, supporting, dewatering]

    Shift:
      type: string
      enum: ["1", "2"]

    Severity:
      type: string
      enum: [info, warning, critical]

    BatchStatus:
      type: string
      enum:
        [
          uploaded,
          parsing,
          validating,
          needs_review,
          accepted,
          rejected,
          superseded,
        ]

    AuthTokens:
      type: object
      required: [accessToken, refreshToken, expiresIn, user]
      properties:
        accessToken: { type: string }
        refreshToken: { type: string }
        expiresIn:
          { type: integer, description: Access token lifetime in seconds }
        user:
          type: object
          required: [id, fullName, role]
          properties:
            id: { type: string, format: uuid }
            fullName: { type: string }
            role: { type: string, enum: [admin, operator] }

    ApiTokenInput:
      type: object
      required: [contractorId, name]
      properties:
        contractorId: { type: string, format: uuid }
        name: { type: string, minLength: 1, maxLength: 120 }

    ApiTokenMetadata:
      type: object
      required: [id, contractorId, contractorCode, contractorName, name, createdAt]
      properties:
        id: { type: string, format: uuid }
        contractorId: { type: string, format: uuid }
        contractorCode: { type: string }
        contractorName: { type: string }
        name: { type: string }
        lastUsedAt: { type: string, format: date-time, nullable: true }
        revokedAt: { type: string, format: date-time, nullable: true }
        createdAt: { type: string, format: date-time }

    IssuedApiToken:
      allOf:
        - $ref: "#/components/schemas/ApiTokenMetadata"
        - type: object
          required: [token]
          properties:
            token:
              type: string
              description: Opaque secret returned exactly once and never stored in plaintext.

    ApiTokenList:
      type: array
      items: { $ref: "#/components/schemas/ApiTokenMetadata" }

    UserProfile:
      type: object
      required: [id, email, fullName, role]
      properties:
        id: { type: string, format: uuid }
        email: { type: string, format: email }
        fullName: { type: string }
        role: { type: string, enum: [admin, operator] }

    ContractorInput:
      type: object
      required: [code, name]
      properties:
        code: { type: string }
        name: { type: string }
        isActive: { type: boolean, default: true }

    UnitTypeInput:
      type: object
      required: [code, displayName, activity, itemClass]
      properties:
        code: { type: string }
        displayName: { type: string }
        activity: { $ref: "#/components/schemas/Activity" }
        itemClass: { type: string }
        payloadBcm: { type: number, nullable: true }
        flowM3PerHr:
          type: number
          nullable: true
          description: Dewatering pumps; the meaningful identity for pump equipment.

    UnitProfileInput:
      type: object
      required: [code]
      properties:
        code: { type: string, example: KSB-1 }
        pa: { type: number, minimum: 0, maximum: 1, nullable: true }
        ua: { type: number, minimum: 0, maximum: 1, nullable: true }
        flowM3PerHr: { type: number, nullable: true }
        notes: { type: string, nullable: true }

    FuelRangeInput:
      type: object
      required: [unitTypeId, lowLPerHr, midLPerHr, highLPerHr, effectiveFrom]
      properties:
        unitTypeId: { type: string, format: uuid }
        lowLPerHr: { type: number }
        midLPerHr:
          {
            type: number,
            description: The value used by the calculation engine,
          }
        highLPerHr: { type: number }
        effectiveFrom: { type: string, format: date }
        sourceNote: { type: string }

    MonthlyPlanInput:
      type: object
      required: [contractorId, year, month, obTargetBcm, haulDistanceKm]
      properties:
        contractorId: { type: string, format: uuid }
        year: { type: integer }
        month: { type: integer, minimum: 1, maximum: 12 }
        obTargetBcm: { type: number }
        haulDistanceKm:
          type: number
          description: One-way distance front to disposal, locked for the month.
        units:
          type: array
          items:
            type: object
            properties:
              unitTypeId: { type: string, format: uuid }
              plannedQty: { type: integer }

    FuelPriceInput:
      type: object
      required: [priceIdrPerLiter, effectiveFrom]
      properties:
        contractorId:
          type: string
          format: uuid
          nullable: true
          description: Null applies the price to all contractors.
        priceIdrPerLiter: { type: number }
        effectiveFrom: { type: string, format: date }
        sourceNote: { type: string }

    IngestPayload:
      type: object
      required: [contractorCode, businessDate, shift, rows]
      properties:
        contractorCode: { type: string }
        businessDate: { type: string, format: date }
        shift: { $ref: "#/components/schemas/Shift" }
        rows:
          type: array
          items: { $ref: "#/components/schemas/IngestRow" }

    IngestRow:
      type: object
      required: [hour, unitType, qtyUnits, operatingHours, fuelLiters]
      properties:
        hour: { type: integer, minimum: 0, maximum: 23 }
        unitType:
          {
            type: string,
            description: Raw contractor spelling; alias resolution applies,
          }
        assetId:
          {
            type: string,
            nullable: true,
            description: FMS hook; null for Excel and manual rows,
          }
        qtyUnits: { type: integer, minimum: 0 }
        operatingHours: { type: number, minimum: 0 }
        fuelLiters: { type: number, minimum: 0 }
        productionBcm: { type: number, minimum: 0, nullable: true }
        ritCount: { type: integer, nullable: true }
        shortfallReason: { type: string, nullable: true }
        notes: { type: string, nullable: true }

    Batch:
      type: object
      properties:
        id: { type: string, format: uuid }
        contractorId: { type: string, format: uuid }
        businessDate: { type: string, format: date }
        shift: { $ref: "#/components/schemas/Shift" }
        source: { type: string, enum: [excel_import, manual, api_fms] }
        status: { $ref: "#/components/schemas/BatchStatus" }
        rowCountTotal: { type: integer }
        rowCountAccepted: { type: integer }
        rowCountRejected: { type: integer }
        supersedesId: { type: string, format: uuid, nullable: true }
        replayed:
          type: boolean
          description: True when an FMS request was served from its idempotency record.
        exceptions:
          type: array
          items: { $ref: "#/components/schemas/IngestException" }

    IngestException:
      type: object
      properties:
        id: { type: integer }
        code: { type: string }
        severity: { $ref: "#/components/schemas/Severity" }
        field: { type: string, nullable: true }
        rawValue: { type: string, nullable: true }
        message: { type: string }
        rowNumber: { type: integer, nullable: true }
        status: { type: string, enum: [pending, resolved, dismissed] }

    ReviewItem:
      type: object
      properties:
        id: { type: string, format: uuid }
        rawName: { type: string }
        normalizedName: { type: string }
        occurrenceCount: { type: integer }
        candidates:
          type: array
          items:
            type: object
            properties:
              unitTypeId: { type: string, format: uuid }
              code: { type: string }
              score: { type: number, minimum: 0, maximum: 1 }
              reason: { type: string }
              inferenceStatus: { type: string, enum: [available, unavailable], nullable: true }
              mlScore: { type: number, minimum: 0, maximum: 1, nullable: true }
              mlRank: { type: integer, minimum: 1, nullable: true }
              mlModelVersion: { type: string, nullable: true }
        status: { type: string, enum: [pending, resolved, dismissed] }

    ReviewItemList:
      type: array
      items: { $ref: "#/components/schemas/ReviewItem" }

    ReviewDecision:
      type: object
      required: [decision]
      properties:
        decision: { type: string, enum: [merge, create, split, dismiss] }
        unitTypeId:
          type: string
          format: uuid
          nullable: true
          description: Required for merge and split.
        newUnitType:
          allOf: [{ $ref: "#/components/schemas/UnitTypeInput" }]
          nullable: true
          description: Required for create.
        profile:
          allOf: [{ $ref: "#/components/schemas/UnitProfileInput" }]
          nullable: true
          description: Required for split.

    ReplayResult:
      type: object
      properties:
        aliasId: { type: string, format: uuid, nullable: true }
        rowsReplayed: { type: integer }
        batchesTouched: { type: integer }
        factsCreated: { type: integer }
        frResultsRecomputed: { type: integer }

    FuelRatioResult:
      type: object
      properties:
        scope:
          type: object
          properties:
            contractorId: { type: string, format: uuid, nullable: true }
            activity: { $ref: "#/components/schemas/Activity" }
            periodType: { type: string }
            periodStart: { type: string, format: date }
            periodEnd: { type: string, format: date }
        frActual: { type: number, nullable: true, description: L/BCM }
        frBaseline: { type: number, nullable: true, description: L/BCM }
        deviationPct: { type: number, nullable: true }
        fuelLiters: { type: number }
        productionBcm: { type: number, nullable: true }
        productionSource: { type: string, nullable: true, enum: [hauling, loading, null] }
        findings:
          type: array
          items: { type: object }
        attribution: { $ref: "#/components/schemas/LeverAttribution" }
        version: { type: integer }

    LeverAttribution:
      type: object
      properties:
        method: { type: string, example: chain_decomposition }
        order:
          type: array
          items: { type: string }
          example: [population, fuel_rate, productivity]
        population:
          $ref: "#/components/schemas/LeverContribution"
        fuelRate:
          $ref: "#/components/schemas/LeverContribution"
        productivity:
          $ref: "#/components/schemas/LeverContribution"
        total:
          {
            type: number,
            description: Sums exactly to frActual minus frBaseline,
          }

    LeverContribution:
      type: object
      properties:
        value: { type: number, description: L/BCM }
        meaning: { type: string }

    Forecast:
      type: object
      properties:
        metric: { type: string }
        method:
          {
            type: string,
            enum: [moving_average, linear_regression, holt_winters, random_forest],
          }
        provenance:
          type: object
          description: Model artifact provenance; present for method=ml.
          additionalProperties: true
        params: { type: object, additionalProperties: true }
        quality:
          type: object
          properties:
            mape: { type: number }
            rmse: { type: number }
        fitFrom: { type: string, format: date }
        fitTo: { type: string, format: date }
        points:
          type: array
          items:
            type: object
            properties:
              t: { type: string, format: date }
              yhat: { type: number }
              lower: { type: number }
              upper: { type: number }

    SimulationInput:
      type: object
      properties:
        contractorId: { type: string, format: uuid, nullable: true }
        haulDistanceKm: { type: number, nullable: true }
        annualTargetBcm: { type: number, nullable: true }
        populationOverrides:
          type: array
          items:
            type: object
            properties:
              unitTypeId: { type: string, format: uuid }
              qty: { type: integer }
        fuelRateOverrides:
          type: array
          items:
            type: object
            properties:
              unitTypeId: { type: string, format: uuid }
              lPerHr: { type: number }
        availabilityOverrides:
          type: array
          items:
            type: object
            properties:
              activity: { $ref: "#/components/schemas/Activity" }
              pa: { type: number }
              ua: { type: number }

    GapAssessment:
      type: object
      properties:
        targetBcm: { type: number }
        actualToDateBcm: { type: number }
        gapBcm: { type: number }
        elapsedHours: { type: number }
        remainingHours: { type: number }
        currentRateBcmPerHr: { type: number }
        requiredRateBcmPerHr: { type: number }
        onTrack: { type: boolean }

    SolutionOption:
      type: object
      required:
        [lever, summary, formula, inputs, assumptions, impact, confidence]
      description: >-
        Every field is mandatory. An option missing any of them must not be
        displayed, because it cannot be audited.
      properties:
        lever:
          type: string
          enum:
            [
              add_haul_units,
              reduce_haul_distance,
              raise_utilisation,
              restore_outlier_fuel_rates,
            ]
        summary: { type: string }
        formula: { type: string }
        inputs:
          type: object
          additionalProperties:
            type: object
            properties:
              value: {}
              unit: { type: string }
              source: { type: string }
        assumptions:
          type: array
          items: { type: string }
        impact:
          type: object
          properties:
            productionBcm: { type: number }
            frLPerBcm: { type: number }
            costIdr: { type: number }
            emissionKgCo2e: { type: number }
        sideEffects:
          type: array
          items: { type: string }
          description: For example, added units raise Supporting and Dewatering Fuel Ratio.
        confidence: { type: string, enum: [high, medium, low] }

    Insight:
      type: object
      properties:
        id: { type: string, format: uuid }
        layer: { type: string, enum: [batch, period, record] }
        source: { type: string, enum: [fresh, cached, deterministic_fallback] }
        headline: { type: string }
        diagnosis: { type: string }
        primary_lever:
          {
            type: string,
            enum: [productivity, population, fuel_rate, data_quality],
          }
        findings:
          type: array
          items:
            type: object
            properties:
              observation: { type: string }
              lever: { type: string }
              severity: { $ref: "#/components/schemas/Severity" }
              cites:
                type: array
                items: { type: string }
        recommended_checks:
          type: array
          items: { type: string }
        confidence: { type: string, enum: [high, medium, low] }
        caveats:
          type: array
          items: { type: string }
        model: { type: string }
        promptVersion: { type: string }
        createdAt: { type: string, format: date-time }
```

## §6 Error catalogue

| HTTP | Code                   | Meaning                                                             |
| ---- | ---------------------- | ------------------------------------------------------------------- |
| 400  | `VALIDATION_ERROR`     | Malformed request                                                   |
| 401  | `UNAUTHENTICATED`      | Missing or invalid token                                            |
| 403  | `FORBIDDEN`            | Role lacks the capability                                           |
| 404  | `NOT_FOUND`            | Resource absent                                                     |
| 409  | `BATCH_DUPLICATE`      | Identical file already imported for this batch key                  |
| 409  | `BATCH_CONFLICT`       | Batch key exists with different content; `replaceExisting` required |
| 409  | `ALIAS_CONFLICT`       | Normalized name already maps to another unit type                   |
| 422  | `UNIT_UNKNOWN`         | No canonical match; routed to review                                |
| 422  | `UNIT_AMBIGUOUS`       | Multiple candidates; routed to review                               |
| 422  | `SPO_MISSING`          | No effective fuel range for a unit type                             |
| 422  | `PLAN_MISSING`         | No monthly plan; baseline unavailable                               |
| 422  | `PRICE_MISSING`        | No effective fuel price; cost is null                               |
| 422  | `INSUFFICIENT_HISTORY` | Fewer than 14 points for a forecast                                 |
| 429  | `RATE_LIMITED`         | Per-user insight generation limit reached                           |
| 500  | `INTERNAL_ERROR`       | Unexpected failure; `requestId` is the support handle               |
| 503  | `SERVICE_UNAVAILABLE`  | Infrastructure dependency or migration readiness check failed       |
| 503  | `LLM_UNAVAILABLE`      | Insight degraded to the deterministic fallback                      |

`INSIGHT_NUMERIC_VIOLATION` is an audit event, not an HTTP error: the response is served from the deterministic fallback.

Ingest row-level codes (`FC_ABOVE_HIGH`, `QTY_SPIKE`, and the rest) are **not** HTTP errors — they are exception records attached to a batch `[04 §7]`.

## §7 Non-functional expectations

| Concern           | Target                                                           |
| ----------------- | ---------------------------------------------------------------- |
| Dashboard queries | < 500 ms, served from roll-up tables `[03 §7.1]`                 |
| Excel import      | 202 within 2 s; a one-shift file (~10k rows) processes in < 30 s |
| Idempotency       | Required on `POST /ingest/fms`; recommended on all POSTs         |
| Rate limits       | 100 req/min per user; insight generation 10/min per user         |
| Pagination        | Mandatory on every list endpoint                                 |

```yaml
document: 09-api-contract
version: 1.0
base_path: /api/v1
spec: openapi_3.1
envelope: { data: any, meta: object, error: object_or_null }
auth:
  users: jwt_bearer_access_15m_refresh_7d
  fms: contractor_scoped_api_token_ingest_only
provenance_required_on_analytical_responses: true
null_never_zero: true
pagination_default_size: 50
pagination_max_size: 200
idempotency_required: [POST /ingest/fms]
error_codes:
  [
    VALIDATION_ERROR,
    UNAUTHENTICATED,
    FORBIDDEN,
    NOT_FOUND,
    BATCH_DUPLICATE,
    BATCH_CONFLICT,
    ALIAS_CONFLICT,
    UNIT_UNKNOWN,
    UNIT_AMBIGUOUS,
    SPO_MISSING,
    PLAN_MISSING,
    PRICE_MISSING,
    INSUFFICIENT_HISTORY,
    RATE_LIMITED,
    INTERNAL_ERROR,
    SERVICE_UNAVAILABLE,
    LLM_UNAVAILABLE,
  ]
```
