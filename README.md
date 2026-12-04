# SkyDraft

> **Cloud9 x JetBrains: Sky's The Limit Hackathon 2026** — *Category 2 (League of Legends): Macro Scouting & Draft Management System*  
> **Live Workbench Demo**: [https://maybe2325.github.io/skydraft-fearless/](https://maybe2325.github.io/skydraft-fearless/) | **Bonus Prize Case Study**: [`AI_SHOWCASE.md`](AI_SHOWCASE.md) | **Methodology**: [`docs/METHODOLOGY.md`](docs/METHODOLOGY.md) | **中文文档**: [`README_ZH.md`](README_ZH.md)

**SkyDraft** is a zero-backend, deterministic TypeScript workbench that unifies **quantitative League of Legends macro scouting** with a **coupled multi-game Bo3/Bo5 Fearless Draft simulator and 2-ply minimax draft advisor**.

---

## Why SkyDraft? (The Category 2 Coaching Problem)

Under modern competitive **Fearless Draft** rules, Best-of-3 and Best-of-5 series can no longer be prepared as isolated single-game drafts:

- Under **Hard Fearless (`HARD`)**, every completed game permanently removes **10 champions** from both teams' pools—eliminating up to **40 Fearless-locked champions + 10 active draft bans (50 champions)** by Game 5 Silver Scrapes.
- Static spreadsheets hide **Role Pool Cliffs** (when an opponent laner or support collapses from `S`/`A`-tier comfort picks to unpracticed `B`/`C` fallbacks in Game 4), keep early jungle pathing & objective trades disconnected from pick/ban decisions, and tempt greedy Game 1/2 drafts that burn scarce team aces prematurely.

SkyDraft solves all three problems inside a fast, client-side coaching workstation.

---

## Key Features

1. **Macro Scouting & Original SVG Summoner's Rift Tactical Map (`1 · Macro Scouting`)**
   - **Jungle Pathing Shannon Entropy**: Quantifies early pathing unpredictability in bits ($H = -\sum p_i \log_2 p_i$ and normalized $H_{\text{norm}}$) across 6 opening clear patterns (`BOT_TO_TOP_FULL`, `TOP_TO_BOT_FULL`, `RAPTOR_INVADE_MID`, `THREE_CAMP_BOT_GANK`, `THREE_CAMP_TOP_GANK`, `VERTICAL_TOPSIDE`).
   - **Objective Trade Matrix & Side Splits**: Evaluates 6:00 Voidgrub priority vs. 5:30 First Dragon acquisition & timing, 14:00 Herald plate conversion, 20:00+ Baron vision setup lead (`s`), and cross-map trade rate alongside Blue/Red side winrates.
   - **`@14m` Role Priority Vectors**: Ranks `TOP`, `JGL`, `MID`, `BOT`, `SUP` across `GD@14`, `XPD@14`, `CSD@14`, roams, solo-kill %, and first-tower participation (`STRONG_SIDE` / `NEUTRAL` / `WEAK_SIDE`).
   - **Fearless Vulnerability Index (FVI)**: Ranks opponent players (`0–100` FVI) by comfort depth, `baseline -> post-pinch` winrate collapse, and active series locks.
   - **Riot-IP-Safe Vector Rift Map**: Interactive `[0..100, 0..100]` SVG map filtering `JUNGLE_PATH`, `VISION_CLUSTER`, `SKIRMISH_ZONE`, and `OBJECTIVE_SETUP` across `All`, `Early 0–6m`, `Mid 6–14m`, and `Late 14m+`.
2. **Coupled Multi-Game Fearless Draft Lab (`2 · Fearless Draft Lab`)**
   - Supports **Hard Fearless (`HARD`)**, **Soft Fearless (`SOFT`)**, and **Standard (`STANDARD`)** across `BO5` and `BO3`.
   - Enforces the exact **20-step** tournament sequence (`BAN_1 -> PICK_1 -> BAN_2 -> PICK_2`) with **Fearless Graveyard Strip**, undo/reset, **Commit Game & Advance**, and an **Auto-Opponent Sparring Bot**.
   - **2-Ply Minimax Draft Advisor**: Evaluates legal picks/bans across 6 coach-tunable dimensions (`Meta`, `Synergy`, probabilistic flex-disambiguated `Counter`, `Macro Fit`, `Pool Pinch`, `-Conservation`), checks worst-case opponent replies on ply 2 (`ProjectedOpponentReply`), surfaces flex-role ambiguity warnings, and runs live `CompDiagnostics` (`AD`/`AP`/`MIXED`/`TRUE` split, Engage, Peel, Early Prio, Scaling, Waveclear).
3. **Series Pool Cliff Matrix (`3 · Series Pool Matrix`)**
   - Projects remaining `S`/`A`-tier and high-practice comfort champions across Games 1–3/5 for both **Opponent Roster** (pinch planning) and **Our Roster** (ace conservation), flagging `LOW`, `MODERATE`, and `CRITICAL` role cliffs.
4. **Client-Side Telemetry Ingestion & 1-Page Matchday Brief (`4 · Coach Brief & Data I/O`)**
   - Parses **GRID Esports `seriesState` JSON**, canonical **SkyDraft JSON**, and **Scrim Telemetry CSV** 100% locally in-browser (`parseScoutingInput`).
   - Compiles and exports a **1-Page Deterministic Matchday Coach Brief** (`.md` copy/download + `@media print` stylesheet) with zero LLM hallucination risk, plus an optional `sessionStorage`-only **BYOK Tactical Advisor**.

---

## System Architecture

```mermaid
flowchart LR
  Input["Presets / GRID JSON / Scrim CSV"] --> Parser["gridParser.ts (Normalization)"]
  Parser --> Dataset["TeamScoutingDataset"]
  Dataset --> Scouting["scoutingEngine.ts (Entropy, Objectives, @14m, FVI)"]
  Fearless["fearlessEngine.ts (20-Step State & Bo3/Bo5 Locks)"] --> Scouting
  Scouting --> Directives["MacroScoutingReport & DraftMacroDirectives"]
  Directives --> Solver["recommendationEngine.ts (6-Factor + 2-Ply Minimax)"]
  Fearless --> Solver
  Fearless --> Matrix["SeriesPoolMatrix (Opponent & Our Cliffs)"]
  Solver --> UI["4-Tab Vanilla CSS Workbench (src/components/*)"]
  Matrix --> UI
  Solver --> Brief["briefGenerator.ts (1-Page Brief + Optional BYOK)"]
```

---

## Workbench Screenshots

### 1. Macro Scouting & Original SVG Summoner's Rift Tactical Map
![Macro Scouting & SVG Tactical Rift Map](docs/screenshots/01-macro-scouting.png)

### 2. Game 5 Silver Scrapes Fearless Draft Lab (40+ Locks & 2-Ply Minimax)
![Game 5 Fearless Draft Lab](docs/screenshots/02-fearless-draft-g5.png)

### 3. Multi-Game Series Pool Cliff & Conservation Matrix
![Series Pool Cliff Matrix](docs/screenshots/03-series-pool-matrix.png)

### 4. Matchday Coach Brief & GRID / CSV Telemetry Ingestion
![Matchday Coach Brief & GRID Ingestion](docs/screenshots/04-coach-brief-grid-io.png)

---

## Quickstart

**Prerequisites**: Node.js `>= 20` (tested on Node 22) and `npm`.

```bash
# 1. Install dependencies
npm install

# 2. Launch local Vite coaching workbench
npm run dev

# 3. Run strict TypeScript check
npm run typecheck

# 4. Run Vitest deterministic engine suite
npm test

# 5. Build production static bundle (tsc && vite build -> dist/)
npm run build
```

---

## JetBrains WebStorm / IntelliJ IDEA Workflow

SkyDraft ships with a portable, VCS-tracked JetBrains project configuration in [`.idea/`](.idea/) (with user-local `workspace.xml` excluded in `.gitignore`):

- **1-Click Run Configurations** (`.idea/runConfigurations/`):
  - `Dev Server` → `npm run dev`
  - `Vitest Engine Suite` → `npm run test`
  - `Production Build` → `npm run build`
  - `Playwright E2E Suite` → `npm run test:e2e`
- **Project Inspection Profile** ([`.idea/inspectionProfiles/Project_Default.xml`](.idea/inspectionProfiles/Project_Default.xml)):
  - Enforces `TypeScriptValidateTypes`, `TypeScriptValidateGenericTypes`, `TypeScriptUnresolvedReference`, `JSUnusedGlobalSymbols`, `JSUnusedLocalSymbols`, `ES6UnusedImports`, `HtmlRequiredLangAttribute`, `HtmlRequiredAltAttribute`, `HtmlFormInputWithoutLabel`, and `CssUnusedSymbol`.
- **Code Style & Module Structure**:
  - `.idea/codeStyles/Project.xml` enforces 2-space indentation and sorted ES imports; `.idea/skydraft-fearless.iml` marks `src/` as source root and `tests/` as test root.

See [`AI_SHOWCASE.md`](AI_SHOWCASE.md) for the complete AI-powered engineering & JetBrains IDE verification write-up.

---

## GRID Esports JSON & Scrim CSV Ingestion

Open **Tab `4 · Coach Brief & Data I/O`** to ingest external data in three ways:
1. **One-Click Bundled Samples**:
   - **GRID Series JSON**: [`public/sample-data/grid-series-sample.json`](public/sample-data/grid-series-sample.json) (*Obsidian Pulse vs Cloud9 Blue*, 3-game GRID `seriesState`-compatible payload).
   - **Scrim Telemetry CSV**: [`public/sample-data/scrim-telemetry-sample.csv`](public/sample-data/scrim-telemetry-sample.csv) (*Crimson Tempest*, 4-game scrim telemetry spreadsheet).
2. **Local File Upload**: Upload any `.json` or `.csv` file via `#input-file-upload` (processed entirely in browser memory).
3. **Raw Paste**: Paste `GRID_SERIES_JSON`, `SKYDRAFT_JSON`, or `TELEMETRY_CSV` directly into the ingestion editor and click **Parse & Apply Scouting Dataset**.

---

## Documentation & Methodology

- [`docs/METHODOLOGY.md`](docs/METHODOLOGY.md) — Mathematical formulations for Shannon jungle-path entropy, Fearless Vulnerability Index (FVI), probabilistic flex-pick counter math, 6-factor utility scoring, and 2-ply minimax lookahead.
- [`AI_SHOWCASE.md`](AI_SHOWCASE.md) — Engineering case study on deterministic engines + JetBrains IDE verification.
- [`README_ZH.md`](README_ZH.md) — 简体中文项目说明。

---

## License & Legal Notice

- **License**: Released under the [MIT License](LICENSE).
- **Riot Games Legal Jibber Jabber**: SkyDraft isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc. All champion visuals use Riot-IP-safe tactical monograms and original SVG role/map graphics with zero Riot splash art or Data Dragon assets.
