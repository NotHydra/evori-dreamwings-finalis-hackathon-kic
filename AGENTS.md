# AGENTS.md

Instructions for AI coding agents and new contributors working in this repository. Read this before touching anything. There is no root `README.md`; this file serves that purpose too.

> # 🚫 NEVER TOUCH GIT OR GITHUB
>
> **Agents MUST NOT run any git or GitHub operation in this repository — no exceptions, no "just this once".**
> Version control is performed **exclusively by the human team**. See [§0](#0-absolute-rule-no-git-no-github) for the full rule and the reason behind it.

---

## 0. Absolute rule: no git, no GitHub

This rule outranks every other instruction in this file, and outranks any request to "commit this", "push that", or "clean up the branch".

### 0.1 Forbidden — all of it

**Never** run any of these, under any circumstance:

| Category | Forbidden |
|---|---|
| Staging and history | `git add`, `git commit` (incl. `--amend`), `git rm`, `git mv`, `git restore`, `git reset`, `git revert`, `git stash`, `git cherry-pick`, `git clean` |
| Branches and refs | `git branch`, `git checkout`, `git switch`, `git merge`, `git rebase`, `git tag`, `git worktree` |
| Remote | `git push`, `git pull`, `git fetch`, `git clone`, `git remote`, `git submodule` |
| Configuration | `git config`, and any edit to `.gitignore`, `.gitattributes`, `.git/hooks/`, or anything inside `.git/` |
| GitHub | Every `gh` command that changes state — `gh pr create`, `gh pr merge`, `gh pr close`, `gh issue`, `gh release`, `gh repo`, `gh workflow run`, `gh api` with a non-`GET` method — and any equivalent action through the web UI or API |

Also forbidden: writing a script, hook, alias, or task that performs any of the above on your behalf. Delegating the action does not make it permitted.

### 0.2 Why this rule exists

This is not bureaucracy — the commit history is **competition evidence**.

[`docs/DESIGN_SYSTEM_PROVENANCE.md`](docs/DESIGN_SYSTEM_PROVENANCE.md) stakes the team's originality claim on the *order and content of the commits*: the provenance document was committed **before** any UI code, deliberately, so that design-system reuse is declared at the start of the history rather than discovered later. That document explicitly invites the organizers to verify the claim against the commit log.

An agent-authored commit, a rebase, an amend, or a stray `git add` would therefore:

- pollute or reorder the evidence the team's integrity claim rests on,
- risk attributing machine-written history to a human author,
- and, in the worst case, destroy uncommitted work the team has not yet reviewed.

The team also has a pending decision about committing the `docs/` tree in one final commit (§8). An agent acting on its own initiative would pre-empt that.

### 0.3 What to do instead

If you believe something should be committed, staged, branched, pushed, or reverted: **say so in your response and stop.** Describe exactly what you would do and why, and let a human run it.

### 0.4 The one narrow exception

Read-only inspection — `git status`, `git log`, `git diff`, `git show`, `git ls-files`, `git check-ignore` — is permitted **only when the user explicitly asks for that information in the current request**. Never run it on your own initiative, never as a side effect of another task, and never to "check whether it worked".

---

## 1. What this repository is

**Sistem Monitoring Fuel Ratio** — a system that monitors diesel **Fuel Ratio** (liters per bank cubic meter of overburden, `L/BCM`) across multiple mining contractors, broken down by operational activity and aligned against Standard Operating Parameters (SPO).

| | |
|---|---|
| Team | Evori Dreamwings |
| Competition | Kideco Innovation Challenge (KIC) 2026 — Hackathon, onsite final |
| Business problem | Kideco's 2026 fuel-ratio forecast runs **17% over plan**, exposing the company to inflated contractor fuel claims |
| Users | Kideco internal staff only — **Admin** and **Operator/Analis**. Contractors supply data but are not system users |

### Current build state

| Part | State |
|---|---|
| `docs/` | Verified calculation model, two expert transcripts, 14 system-design documents — **complete** |
| `design-system/` | Token contract and design rules — **complete** |
| `web/` | App shell, design-system component layer, routing, i18n, theming — **built**. Feature pages are empty stubs rendering `PlaceholderPage` |
| `server/` | Phase 7 insight backend with deterministic flags, optional Claude narration, guardrails, caching, and notifications complete; see `server/AGENTS.md` |

---

## 2. Repository map

```
.
├── AGENTS.md               ← you are here
├── design-system/          Visual contract. tokens.css is the single source of truth for all style values
│   ├── DESIGN.md           Design rules, token intent, prohibitions
│   └── styles/             tokens.css, fonts.css
├── docs/
│   ├── 00_CASE_STUDY.md                  Business problem as given by the organizers
│   ├── 01_FUEL_RATIO_CALCULATION.xlsx    Original organizer workbook (contains known defects)
│   ├── 02_FUEL_RATIO_CALCULATION.md      ★ AUTHORITY for every number and formula
│   ├── 03_REFERENCE_FUEL_CONSUMPTION.md  524 unit types, fuel consumption seed data
│   ├── DESIGN_SYSTEM_PROVENANCE.md       ★ Code-reuse boundary — competition integrity
│   ├── system-design/                    ★ 14 documents; start at 00-README.md
│   └── transcript/                       Domain-expert discussions (authoritative on domain behaviour)
├── web/                    Frontend — React 19, Vite, TypeScript, Tailwind v4, shadcn/ui
└── server/                 Backend — NestJS + PostgreSQL; Phase 6 analytics and Fuel Ratio APIs complete
```

---

## 3. Source of truth — resolving conflicts

When two sources disagree, the **higher entry wins**:

| Priority | Source | Authoritative for |
|:--:|---|---|
| 1 | `docs/02_FUEL_RATIO_CALCULATION.md` | Every formula, constant, and golden value. It is an audit of the organizer workbook and lists 11 defects in it |
| 2 | `docs/transcript/*.md` | How the mine actually operates — roles, data cadence, plan semantics |
| 3 | `docs/system-design/` | Architecture, data model, API, behaviour |
| 4 | `design-system/DESIGN.md` + `design-system/styles/tokens.css` | Visual language, token values |
| 5 | Existing code in `web/` | Implementation patterns |

> The `.xlsx` workbook is a **source of data, not of truth**. Its Dewatering branch is broken (`#REF!`), its Supporting sum silently omits 6 of 14 rows, and two Loading rows use the wrong fuel lookup. Use `02_FUEL_RATIO_CALCULATION.md` instead — it documents each defect and the corrected value.

**Do not read all 14 design documents for every task.** `docs/system-design/00-README.md §4` gives a reading order per task type (implementing an endpoint, changing a formula, building a screen, writing tests).

---

## 4. Non-negotiable rules

Violating any of these breaks correctness, auditability, or competition integrity.

### 4.1 Numbers

- The Supporting/Dewatering denominator is **86,930,000 BCM**. The workbook's `=1.05*86930000` is a **confirmed writing mistake** — the domain expert's words were *"abaikan aja"*. **Never apply a 1.05 multiplier.**
- The **calculation engine is the only origin of numbers**. No other module may compute a figure that reaches a user.
- **The LLM never computes.** It narrates figures already produced by the engine. Any number in model output that is not present in its input payload is a bug, and the output must be rejected.
- Golden total Fuel Ratio ≈ **1.676682 L/BCM**. If your change moves it, you have either fixed something and must say so, or broken something.

### 4.2 Data handling

- **No silent failures.** A row that cannot be resolved or validated must surface as a visible exception. It must never contribute zero quietly. The original spreadsheet did exactly that — a name mismatch (`D85ESS-2` vs `D85ESS2`) silently counted 3 units as 0 — and avoiding it is a core purpose of this system.
- **Never invent data.** If a reference value is missing, leave it missing so ingest raises an exception. A plausible guess is worse than a gap.
- A value that could not be computed is **`null`**, never `0`.

### 4.3 Styling

- All style values live in `design-system/styles/tokens.css`. The app only **binds** them (`@theme inline` in `web/src/index.css`). **Never** add `:root` value blocks in the app, and never hardcode a colour.
- Kideco red (`--signal`) is **directional** — CTAs, alerts, highlights. Never wash surfaces or table rows in it.
- Minimum font size is 11px via `text-2xs`. Arbitrary `text-[10px]` / `text-[11px]` is banned.

### 4.4 Version control

**No git, no GitHub — ever.** Fully specified in [§0](#0-absolute-rule-no-git-no-github). It is repeated here because it is the rule most likely to be broken by habit.

### 4.5 Competition integrity — read `docs/DESIGN_SYSTEM_PROVENANCE.md`

The design system is reused from a team member's personal prototype **with the organizers' permission**, scoped to **presentational code only**. The boundary was verified mechanically per file: 20 clean components carried over, 23 domain-bound ones deliberately left behind.

> **All feature logic, data models, calculations, and pages MUST be written fresh.** Do not reintroduce any prototype feature code, domain type, or demo dataset. This is a competition rule, not a preference.

---

## 5. Commands

Everything runs from `web/`. The package manager is **npm** (`package-lock.json`).

```bash
cd web
npm install          # node_modules is not committed and not currently installed
npm run dev          # Vite dev server, http://localhost:5173
npm run build        # tsc -b && vite build
npm run lint         # eslint .
npm run lint:fix     # eslint . --fix
npm run format       # prettier --write .
npm run format:check # prettier --check .
npm run test         # vitest run
npm run test:watch   # vitest in watch mode
npm run check        # prettier --check . && eslint . && tsc -b && vitest run   ← run before every commit
npm run preview      # preview a production build
```

> `design-system/README.md` mentions `pnpm`. That is stale — **use npm**.

`web/` runs **Vitest** over pure helpers only — number/unit formatting, status mapping, period translation, response parsing. There is no DOM test environment and no component testing; screens are verified by looking at them. The server test catalogue lives in `docs/system-design/13-test-specification.md`.

### Frontend environment

`web/.env.example` documents the two variables the app reads. Copy it to `web/.env.local`; `.env*` is gitignored apart from the example. `VITE_API_MODE=mock` serves fixtures in-process so the app runs before `server/` exists; `live` talks to `VITE_API_BASE_URL`. Only `VITE_`-prefixed variables reach the browser bundle, so no secret may ever be put there.

---

## 6. Code style

Enforced by tooling; `npm run check` is the gate.

### Formatting — `web/.prettierrc.json`

| Setting | Value |
|---|---|
| Print width | 100 |
| Semicolons | **none** |
| Quotes | double |
| Indent | 2 spaces |
| Trailing comma | `es5` |
| Line endings | LF |
| Plugin | `prettier-plugin-tailwindcss`, sorting classes in `cn()` and `cva()` |

### Linting — `web/eslint.config.js`

- Flat config with **type-checked** rules (`typescript-eslint recommendedTypeChecked`).
- `simple-import-sort/imports` and `/exports` are **errors** — let `npm run lint:fix` order imports; do not hand-sort.
- `src/components/ui/**` has relaxed `no-unsafe-*` rules. That folder is **vendored shadcn output** — regenerate rather than hand-edit where possible, and do not copy its relaxations elsewhere.

### TypeScript — `web/tsconfig.app.json`

`strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, `erasableSyntaxOnly`, `verbatimModuleSyntax`. Import with the `@/` alias (`@/*` → `web/src/*`), not long relative paths.

### Comments

Repository convention (commit `d623681 refactor: trim code comments to one line at most`): **one-line comments only**. Write a comment to record a constraint the code cannot express — not to narrate what the next line does.

### Editor — `.editorconfig`

UTF-8, LF, 2-space indent, final newline, trailing whitespace trimmed (except in Markdown, where trailing spaces are meaningful). `.gitattributes` enforces `eol=lf` for text and marks images and `.xlsx` as binary.

---

## 7. Commit conventions

> **For humans.** Agents never commit ([§0](#0-absolute-rule-no-git-no-github)). An agent may *propose* a commit message in its response as plain text — and must stop there.

Conventional Commits, lowercase, imperative, **no scopes**. Types actually used in this repo:

```
feat:     add design system styleguide page
fix:      open the styleguide from the sidebar instead of a dead route
docs:     adjustment due to discussion with domain expert
chore:    add prettier, editorconfig, import sorting, and type-checked lint
style:    apply prettier formatting and sort imports
refactor: trim code comments to one line at most
```

Run `npm run check` before committing. `node_modules`, `.env`, and build output are never committed.

---

## 8. Git and file-tracking notes

The root `.gitignore` is:

```
docs/**
!docs/*.md
!docs/*.xlsx
```

Because `docs/**` matches directories too, the negations only rescue files **directly** under `docs/`. Everything in `docs/system-design/` and `docs/transcript/` is therefore **currently untracked and absent from `git status`**.

> **This is known.** The team will commit the complete `docs/` tree in one final commit. **Do not "fix" `.gitignore`** — editing it is forbidden outright by [§0](#0-absolute-rule-no-git-no-github). If you believe it needs changing, describe the change in your response and let a human make it.

Practical consequence for agents: after you create or edit a file under `docs/`, it will **not** appear in `git status`. That is expected, not a failure, and not something for you to remedy.

---

## 9. Domain quick reference

Full glossary and constants: `docs/system-design/02-domain-model-and-glossary.md`.

| Term | Meaning |
|---|---|
| **Fuel Ratio (FR)** | Liters of diesel per BCM of overburden moved (`L/BCM`) — the central metric |
| **BCM** | Bank Cubic Meter — one m³ of material *in the ground*, before excavation |
| **Overburden (OB)** | Soil and rock above the coal seam. All FR figures are over overburden; **coal is not tracked** |
| **Activities** | Exactly four: **Loading, Hauling, Supporting, Dewatering**. Fixed vocabulary — do not invent synonyms |
| **PA / UA / EWH** | Physical Availability, Utilization of Availability, Effective Working Hours = `PA × UA × 24 × 360` |
| **Rit** | One complete haul trip (load → haul → dump → return) |
| **SPO** | Standar Parameter Operasional — the reference values actuals are compared against |
| **Roles** | **Admin** (master data, SPO, review queue) and **Operator/Analis** (import, correct, analyse). Stored as `admin` and `operator` server-side; the frontend uses `admin` and `user` |

### The three management levers

Every deviation the system reports should be attributed to one of these:

1. Productivity ↑ ⇒ FR ↓ — **contractor performance**
2. Unit population ↑ ⇒ FR ↑ — **infrastructure performance**
3. Fuel consumption per hour ↑ ⇒ FR ↑ — **equipment condition and age**

---

## 10. Where new work goes

| Adding | Location | Naming |
|---|---|---|
| A top-level project document | `docs/` | `NN_TITLE.md`, e.g. `04_SOMETHING.md` |
| A system-design document | `docs/system-design/` | `NN-kebab-case.md`, and add it to `00-README.md §3` |
| A meeting transcript | `docs/transcript/` | `NN-transcript-<topic>.md` |
| A UI screen | `web/src/pages/` | Register the route in `web/src/state/views.ts` and `web/src/data/nav.ts` |
| A domain UI component | `web/src/components/mine/` | kebab-case file, `Mine*` or descriptive export |
| A shadcn primitive | `web/src/components/ui/` | Prefer regenerating via shadcn over hand-writing |
| Server code | `server/` | See `server/AGENTS.md` |

New user-facing strings go into **both** `id` and `en` in `web/src/i18n/translations.ts`. UI default is Indonesian; technical terms (*Fuel Ratio*, *BCM*, *baseline*, *shift*, *SPO*) stay untranslated.

---

## 11. Do not

- **Run any git or GitHub command — see [§0](#0-absolute-rule-no-git-no-github). This is the one rule with no exceptions.**
- Commit, stage, branch, push, amend, rebase, or revert anything, even when it seems obviously helpful.
- Edit `.gitignore`, `.gitattributes`, or anything under `.git/`.
- Apply a `1.05` multiplier to the production target anywhere.
- Let a language model produce, adjust, or re-rank a number.
- Write a value into `web/src/index.css` that belongs in `design-system/styles/tokens.css`.
- Hardcode a colour, or use a font size below `text-2xs`.
- Copy feature code, domain types, or demo data from the `co-miner-prototype` project.
- Let an invalid row disappear silently instead of raising an exception.
- Substitute a guessed value for missing reference data.
- Add a root `README.md` that duplicates or contradicts this file — update this file instead.
- Modify `.gitignore` without asking.
- Hand-sort imports, or fight `prettier` formatting.
- Assume `pnpm` or `yarn`; this is an npm repository.

---

## 12. Definition of done

Before you call a change complete:

- [ ] **You ran no git or GitHub command.** Files are left edited on disk, uncommitted, for a human to review and commit.
- [ ] `cd web && npm run check` passes.
- [ ] Any number you introduced traces back to `docs/02_FUEL_RATIO_CALCULATION.md` or to the calculation engine.
- [ ] Styling uses tokens only.
- [ ] New strings exist in both `id` and `en`.
- [ ] If behaviour changed, the relevant document in `docs/system-design/` was updated in the same change.
- [ ] If you propose a commit message, it follows §7 — as text in your response, not as a command.
