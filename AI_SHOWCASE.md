# SkyDraft — AI-Powered Workflow Case Study

> **Bonus Prize Submission (`Best AI-Powered Workflow Story`)** — Cloud9 x JetBrains: Sky's The Limit Hackathon 2026  
> **Repository**: `Maybe2325/skydraft-fearless`  
> **Primary IDE Cockpit**: JetBrains WebStorm / IntelliJ IDEA Ultimate (`.idea/` committed to repository)

---

## 1. Philosophy: AI Agents for Deterministic Coaching Engines, Not Unverified Prompt Wrappers

When building a **League of Legends Macro Scouting & Bo5 Fearless Draft System** for professional coaches, the worst failure mode is an opaque LLM wrapper that hallucinates champion winrates, forgets which champions were Fearless-locked in Game 2, or requires prompt engineering during a 30-second draft timer.

Our core workflow decision was simple: **use AI coding agents to engineer deterministic, strongly typed, unit-tested analytical engines** inside a **JetBrains IDE verification cockpit**, rather than delegating draft math to runtime LLM guesswork.

Every scouting metric (Shannon jungle-path entropy, Voidgrub vs. Dragon trade rates, `@14` lane priority vectors, Fearless Vulnerability Index) and every draft score (20-step Fearless lock propagation, probabilistic flex-pick counter math, 6-factor utility breakdown, 2-ply minimax lookahead) executes locally in TypeScript with deterministic, inspectable outputs.

---

## 2. Parallel Agentic Decomposition Anchored by Shared Type Contracts

To move from architectural design to a verified static web platform rapidly without merge chaos or silent type drift, we decomposed SkyDraft into parallel, strictly bounded workstreams anchored by a single TypeScript contract file:

1. **Contract-First Type Anchor (`src/types/domain.ts`)**:
   Defined all domain invariants up front—including `Champion` (with Riot-IP-safe `monogram` identifiers and `flexShares`), `TeamScoutingDataset`, `JunglePathEntropySummary`, `PlayerFearlessVulnerability`, `SeriesDraftState`, `CandidateRecommendation`, `SeriesPoolMatrix`, `CoachBrief`, and `ByokAdvisorConfig`.
2. **Engine & Test Workstream (`src/engine/`, `tests/`)**:
   Implemented pure TypeScript calculation engines (entropy & macro scouting, Fearless multi-game lock engine, 6-dimension + 2-ply minimax recommender, GRID/CSV parsers, Coach Brief exporter) paired directly with Vitest unit suites and Playwright E2E scenarios.
3. **Tactical UI Workstream (`src/components/`, `src/styles/`)**:
   Built a zero-framework TypeScript UI with custom CSS and an original `[0..100, 0..100]` SVG Summoner's Rift map—avoiding heavy UI framework bloat and keeping all visual assets copyright-clean.
4. **JetBrains Tooling, CI/CD & Documentation Workstream (`.idea/`, `.github/workflows/`, `public/`, `docs/`, `AI_SHOWCASE.md`)**:
   Configured shared JetBrains IDE project structure, inspection profiles, npm run configurations, GitHub Actions CI/Pages deployment, Cloudflare Pages static security headers, and competition documentation.

---

## 3. How JetBrains WebStorm & IntelliJ IDEA Ultimate Powered Verification & Review

Following the Hackathon Official Rules recommendation (*"We encourage committing your .idea, .junie or .air folder as supporting evidence"*), we checked in the portable JetBrains project configuration under `.idea/` (while excluding ephemeral local files like `.idea/workspace.xml` in `.gitignore`):

### 3.1 Shared Project Model & Fast Indexing
- [`.idea/modules.xml`](.idea/modules.xml) & [`.idea/skydraft-fearless.iml`](.idea/skydraft-fearless.iml): Declares a `WEB_MODULE` marking `src/` as source root and `tests/` as test root while excluding `node_modules/`, `dist/`, `coverage/`, `playwright-report/`, and `test-results/`. Any judge or teammate opening the repo in WebStorm or IntelliJ IDEA Ultimate gets clean indexing immediately.

### 3.2 Side-by-Side Git Review & Consistent Code Style
- [`.idea/vcs.xml`](.idea/vcs.xml): Binds `$PROJECT_DIR$` to Git so every agent-generated module can be audited in JetBrains' side-by-side Git Diff Viewer before committing.
- [`.idea/codeStyles/codeStyleConfig.xml`](.idea/codeStyles/codeStyleConfig.xml) & [`.idea/codeStyles/Project.xml`](.idea/codeStyles/Project.xml): Enforces consistent 2-space indentation across TypeScript, JavaScript, HTML, CSS, and JSON, plus sorted ES module imports, preventing formatting noise across parallel edits.

### 3.3 Strict Static Inspections (`Project_Default.xml`)
- [`.idea/inspectionProfiles/Project_Default.xml`](.idea/inspectionProfiles/Project_Default.xml): Enables strict compile-time and accessibility checks directly in the IDE gutter:
  - **TypeScript correctness**: `TypeScriptValidateTypes`, `TypeScriptValidateGenericTypes`, `TypeScriptUnresolvedReference`, `TypeScriptConfig`, `TypeScriptMissingConfigOption`
  - **Dead-code & import hygiene**: `JSUnusedGlobalSymbols`, `JSUnusedLocalSymbols`, `JSUnusedAssignment`, `ES6UnusedImports`, `JSFileReferences`
  - **HTML & CSS quality / accessibility**: `HtmlRequiredAltAttribute`, `HtmlRequiredLangAttribute`, `HtmlFormInputWithoutLabel`, `HtmlUnknownTag`, `CssUnusedSymbol`

These inspections act as an immediate safety net over AI-generated TypeScript and DOM templates—catching mismatched union variants, dead helper functions, or missing form labels before a single test command runs.

### 3.4 Verified Headless Execution with WebStorm `2026.3.0.1` (`inspect.sh`)
To enforce zero-compromise IDE verification directly on our Linux build environment (`Ubuntu 24.04 x86_64`), we installed **JetBrains WebStorm `2026.3.0.1` (`build WS-263.7307.348`)** alongside **JetBrains Air Context CLI (`jbcontext 0.9.23.1883`)** and ran WebStorm's official headless inspector against `.idea/inspectionProfiles/Project_Default.xml`:

```bash
WebStorm-263.7307.348/bin/inspect.sh \
  ./skydraft-fearless \
  ./skydraft-fearless/.idea/inspectionProfiles/Project_Default.xml \
  /tmp/webstorm-inspections -format json -v2
```

Even after `tsc --noEmit` (`strict: true`) and `18/18` Vitest tests had passed with zero errors, **WebStorm `2026.3.0.1`'s dataflow & control-flow inspection engine caught four genuine code-hygiene issues** that TypeScript alone missed—all of which we fixed and re-verified with a second `inspect.sh` pass:
1. **`JSUnusedAssignment`** in [`src/engine/recommendationEngine.ts`](src/engine/recommendationEngine.ts): Redundant `let poolPinch = 26` initializer overwritten unconditionally before first read.
2. **`UnnecessaryLocalVariableJS`** in [`src/data/scoutingPresets.ts`](src/data/scoutingPresets.ts) and [`src/engine/gridParser.ts`](src/engine/gridParser.ts): Redundant intermediate array/ID variables allocated immediately prior to return/assignment.
3. **`ExceptionCaughtLocallyJS`** in [`src/main.ts`](src/main.ts): Local `throw new Error(...)` used for HTTP status control flow inside the same `try/catch` block, refactored into direct structured state handling.

### 3.5 1-Click Run Configurations (`.idea/runConfigurations/`)
Anyone cloning `skydraft-fearless` in WebStorm or IntelliJ IDEA Ultimate gets four ready-to-run `js.build_tools.npm` configurations mapped directly to [`package.json`](package.json):
- [`Dev_Server.xml`](.idea/runConfigurations/Dev_Server.xml) → `npm run dev` (Vite live coaching workbench)
- [`Vitest_Engine_Suite.xml`](.idea/runConfigurations/Vitest_Engine_Suite.xml) → `npm run test` (deterministic scouting & draft math verification)
- [`Production_Build.xml`](.idea/runConfigurations/Production_Build.xml) → `npm run build` (`tsc && vite build`)
- [`Playwright_E2E_Suite.xml`](.idea/runConfigurations/Playwright_E2E_Suite.xml) → `npm run test:e2e` (browser end-to-end verification)

And in CI, [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) mirrors these exact verification gates (`npm ci`, `npm run typecheck`, `npm test`, `npm run build`) before deploying to GitHub Pages.

---

## 4. Regional Access Reality & Local-First Pragmatism

We believe hackathon engineering stories should be completely honest about real-world constraints. During development from Mainland China (and when running `jbcontext doctor` without an active cloud AI token), JetBrains cloud `AI Ultimate` endpoints return `HTTP 410` or require cloud AI sign-in. Rather than stalling or pretending cloud completions ran where they could not, we leaned into two complementary JetBrains strengths:
1. **Direct WebStorm `2026.3.0.1` Static Analysis & `.idea` Cockpit**: Running real WebStorm `WS-263.7307.348` (`bin/inspect.sh`) against our committed `.idea/inspectionProfiles/Project_Default.xml`, alongside shared 1-click npm Run Configurations and Git diff auditing.
2. **Optional Client-Side BYOK Design**: Mirroring that same regional resilience inside **SkyDraft** itself—100% of scouting analytics, Fearless simulation, and Matchday Brief export run locally in-browser with zero required cloud keys, while an optional `ByokAdvisorConfig` lets coaches plug in any OpenAI-compatible endpoint they have access to.

---

## 5. Key Takeaways for AI-Assisted Engineering

- **Typed contracts beat long prompts**: Writing [`src/types/domain.ts`](src/types/domain.ts) first gave parallel coding agents an unambiguous specification checked automatically by `tsc --noEmit` and JetBrains inspections.
- **Keep `.idea/` clean and portable**: Tracking `modules.xml`, `vcs.xml`, `codeStyles/`, `inspectionProfiles/`, and `runConfigurations/` while `.gitignore`-ing `workspace.xml` gives reviewers and teammates zero-setup IDE parity.
- **Deterministic engines earn coach trust**: In esports match prep, reproducible formulas and inspectable score breakdowns (`rawScore` vs. `minimaxScore`) matter far more than black-box text generation.
