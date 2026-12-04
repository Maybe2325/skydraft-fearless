# SkyDraft — Demo Video Script & Storyboard (`2:35` Total)

> [!IMPORTANT]
> **STRICT COMPLIANCE & COPYRIGHT BANNER**
> - **Hard Runtime Limit**: Target **`2:35`** (must remain strictly **under `3:00`** per Official Rules; judges are not required to watch past 3:00).
> - **Zero Third-Party Trademarks / Logos**: Do NOT display Cloud9, Riot Games, League of Legends, or third-party team logos anywhere in slides, overlays, or browser tabs.
> - **Zero Riot Copyrighted Art**: Use ONLY SkyDraft's original tactical champion monograms (`KS`, `RUM`, `AMB`, etc.) and clean SVG Rift geometry—no champion splash art, ability icons, or LoL client footage.
> - **Zero Copyrighted Music**: Record clean English voiceover (or silent/verified CC0 ambient bed) with clear on-screen captions.
> - **Real Working Footage Only**: Capture live interactions in the running SkyDraft browser app and real IDE files in WebStorm / IntelliJ IDEA Ultimate.

---

## Recording Setup Notes
- **Resolution**: `1920x1080` @ 60fps (or crisp `1440p`), browser zoom at `100%`–`110%` so draft scores, Rift coordinates, and badges read effortlessly on YouTube.
- **Audio**: Clean close-mic narration, zero background music needed (keeps compliance spotless and voice crisp).
- **Pre-loaded Tabs**:
  1. Running SkyDraft app (`http://localhost:5173` or live GitHub Pages / Cloudflare Pages deployment).
  2. Sample `GRID` series JSON file ready in file picker / paste buffer.
  3. JetBrains WebStorm / IntelliJ IDEA Ultimate open on `skydraft-fearless` showing `.idea/runConfigurations/`, `Project_Default.xml`, and `src/types/domain.ts`.

---

## Scene-by-Scene Storyboard (`0:00 – 2:35`)

### Scene 1 (`0:00 – 0:25`) — The Hook: Why Bo5 Fearless Draft Broke Spreadsheet Scouting
- **Visual / Screen Action**:
  - `0:00–0:10`: Open on SkyDraft's main workspace header & Series Pool Cliff Matrix (or clean title slate rendered directly inside the SkyDraft UI), highlighting the active Bo5 Hard Fearless counter (`40 Fearless Locks + 10 Bans = 50 Unavailable Champions`).
  - `0:10–0:25`: Briefly toggle between Game 1 and Game 5 in the Series Control Bar to show the champion pool visibly shrinking and role Pool Cliff cells shifting from `LOW` to `CRITICAL`.
- **On-Screen Captions**:
  - `Bo5 Hard Fearless = Up to 50 Champions Unavailable by Game 5`
  - `Static Spreadsheets + 1-Game Draft Simulators Miss Role Pool Cliffs`
- **Voiceover Script** *(~55 words)*:
  > "In 2026 Fearless Draft, a Best-of-Five is no longer five separate drafts. By Game 5, up to forty previously picked champions plus ten active bans remove fifty champions at once—exposing hidden role pool cliffs. Yet coaches still juggle disconnected scouting spreadsheets and single-game simulators. Meet **SkyDraft**: a unified macro scouting and multi-game Fearless draft engine."

---

### Scene 2 (`0:25 – 1:00`) — Live Macro Scouting & Tactical Rift SVG Map
- **Visual / Screen Action**:
  - `0:25–0:35`: Navigate to the **Macro Scouting** view and select a built-in opponent series dataset. Point cursor over the **Jungle Pathing Entropy** card (`H` bits, normalized score, predictability tag, and dominant clear pattern).
  - `0:35–0:48`: Click through the **Tactical Rift SVG Map** phase filters (`0–6m Early`, `6–14m Mid`, `14m+ Late`) to highlight jungle path vectors, vision clusters, and objective setup zones on the clean `[0..100]` SVG Rift diagram.
  - `0:48–1:00`: Scroll/focus on the **Objective Trade Matrix** (6:00 Voidgrub priority vs. 5:30 First Dragon contest rate, 14:00 Herald plates, 20:00+ Baron setup lead) and the **Fearless Vulnerability Index (FVI)** table—highlighting the `#1` Pinch Priority target player and their baseline vs. post-pinch winrate drop.
- **On-Screen Captions**:
  - `Shannon Entropy H = -Σ pᵢ log₂ pᵢ → Jungle Path Predictability`
  - `Objective Trade Matrix + @14 Lane Vectors → DraftMacroDirectives`
  - `FVI Pinch Targeting: Baseline WR vs. Post-Pinch Cliff`
- **Voiceover Script** *(~80 words)*:
  > "First, SkyDraft turns match telemetry into actionable macro directives. Using Shannon entropy, we measure how predictable an opponent's early jungle clears are across six pathing archetypes, while plotting spatial pathing, vision clusters, and skirmishes across Early, Mid, and Late windows on a clean tactical Rift map. Below, our Objective Trade Matrix compares six-minute Voidgrub priority against First Dragon timing, and our Fearless Vulnerability Index identifies exactly which opponent player collapses once their top comfort picks are pinched."

---

### Scene 3 (`1:00 – 1:50`) — Live Fearless Draft Lab: Game 4/5 Locks, 2-Ply Minimax & Sparring Bot
- **Visual / Screen Action**:
  - `1:00–1:12`: Switch to the **Fearless Draft Lab**. Jump directly to **Game 4 or Game 5** (via scenario preset or game selector) showing `30–40` Fearless-locked champions greyed out across the champion pool and listed in the Series Lock strip.
  - `1:12–1:28`: Inspect the top ranked candidate recommendations for the active draft step. Hover/expand a top recommendation card to show:
    - `rawScore` vs. **`minimaxScore`** (2-ply lookahead),
    - **`ProjectedOpponentReply`** badge (showing the opponent's best counter-answer if we pick this champion),
    - **6-dimension breakdown** (`Meta`, `Synergy`, probabilistic `Counter` + flex ambiguity note, `Macro Fit`, `Pool Pinch`, `Conservation Penalty`).
  - `1:28–1:40`: Drag the **Weight Sliders** (e.g., boost `Pool Pinch` and `Conservation`) and watch candidate rankings and `SeriesPoolMatrix` cliff warnings update instantaneously in real time.
  - `1:40–1:50`: Click to lock a pick, then trigger or step the **Opponent Sparring Bot** to advance through the 20-step `BAN_1 -> PICK_1 -> BAN_2 -> PICK_2` sequence and inspect the live **Comp Diagnostics** panel (`AD`/`AP`/`MIXED` share, engage, peel, waveclear).
- **On-Screen Captions**:
  - `Game 4/5 State Machine: 30–40 Fearless Locks Propagated Globally`
  - `6-Factor Utility + 2-Ply Minimax Lookahead + Flex Disambiguation`
  - `Real-Time Weight Sliders & Opponent Sparring Bot`
- **Voiceover Script** *(~115 words)*:
  > "Now let's jump straight into Game 5 of a Hard Fearless Bo5—thirty to forty locks already applied from Games 1 through 4. For every turn in the 20-step draft sequence, SkyDraft scores legal champions across six transparent dimensions: patch meta, synergy, probabilistic flex-pick counter math, macro directives pulled straight from Scouting, opponent pool pinch, and series conservation so we don't strand our own roster in later games. Even better, our 2-ply minimax lookahead simulates the opponent's strongest reply before we lock. Coaches can tune priority weights live and spar against the built-in opponent bot while tracking live damage splits and engage profiles."

---

### Scene 4 (`1:50 – 2:20`) — GRID Series JSON Import & 1-Page Matchday Coach Brief Export
- **Visual / Screen Action**:
  - `1:50–2:04`: Open the **Import / Data Ingestion** panel, drop or paste a **GRID Esports `seriesState` JSON** (or scrim CSV) payload, and show the instant format detection badge (`GRID_SERIES_JSON`) updating the scouting dashboard and directives without any server round-trip.
  - `2:04–2:20`: Click **Generate / Export Coach Brief**, displaying the deterministic **1-Page Matchday Brief** (Executive Bullets, Priority Bans, Priority Picks, Game-by-Game Pinch Plan) and clicking **Copy / Download `.md`**.
- **On-Screen Captions**:
  - `Zero-Backend Client Parser: GRID Series JSON • SkyDraft JSON • Scrim CSV`
  - `Deterministic 1-Page Matchday Brief Export (.md) — Zero Hallucinations`
- **Voiceover Script** *(~70 words)*:
  > "Between scrim blocks or match days, coaches can drag and drop official GRID Esports `seriesState` JSON or CSV scrim logs directly in the browser—everything parses locally with zero backend setup. With one click, SkyDraft compiles all entropy metrics, pool cliffs, and priority bans into a deterministic one-page Markdown Matchday Brief ready for stage prep—plus an optional bring-your-own-key advisor grounded strictly in verified telemetry."

---

### Scene 5 (`2:20 – 2:35`) — Architecture & JetBrains IDE Workflow Closing
- **Visual / Screen Action**:
  - `2:20–2:30`: Switch to **JetBrains WebStorm / IntelliJ IDEA Ultimate** showing the project tree (`src/types/domain.ts`, `src/engine/`, `.idea/`), hover over `.idea/inspectionProfiles/Project_Default.xml` and open the Run Configurations dropdown (`Dev Server`, `Vitest Engine Suite`, `Production Build`, `Playwright E2E Suite`), showing the passing Vitest run output in the IDE Run panel.
  - `2:30–2:35`: Return to SkyDraft summary screen with clean bottom legal footer visible (`SkyDraft isn't endorsed by Riot Games...`).
- **On-Screen Captions**:
  - `Built with JetBrains WebStorm / IntelliJ IDEA Ultimate (.idea/ Committed)`
  - `TypeScript 5.8 • Vite 6 • Vitest • Playwright • GitHub Pages`
  - `SkyDraft isn't endorsed by Riot Games (Riot Legal Boilerplate)`
- **Voiceover Script** *(~40 words)*:
  > "SkyDraft is built in TypeScript inside JetBrains WebStorm and IntelliJ IDEA, with shared `.idea` inspection profiles and one-click Vitest, Vite, and Playwright run configurations committed right in the repository. Scout smarter, draft sharper, and outlast the Bo5 with SkyDraft."

---

## Pre-Upload Final Check
- [ ] Total video duration verified **<= `2:45`** (strictly `< 3:00`).
- [ ] Uploaded to YouTube and visibility set to **Public**.
- [ ] Confirmed zero third-party logos, zero Riot splash art, and zero copyrighted audio tracks.
- [ ] Tested that all clicked UI controls and displayed metrics match the live deployed build identically.
