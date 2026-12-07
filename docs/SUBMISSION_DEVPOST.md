# SkyDraft — Ready-to-Paste Devpost Submission Package

> **Event**: Cloud9 x JetBrains: Sky's The Limit Hackathon 2026  
> **Track**: `Category 2 (LoL): Macro Scouting & Draft Management System`  
> **Bonus Prize Opt-In**: `Best AI-Powered Workflow Story`  
> **Important Compliance Note**: Replace all `[INSERT ...]` placeholders with real, live URLs **only after** deploying GitHub Pages / Cloudflare Pages and uploading your `< 3:00` public YouTube video.

---

## 1. Basic Devpost Form Fields

- **Project Name**:
  ```text
  SkyDraft
  ```
- **Elevator Pitch / Tagline** *(54 chars — strictly <= 60 chars)*:
  ```text
  Fearless Draft & Macro Scouting Engine for LoL Coaches
  ```
- **Category / Track Selection**:
  - `Category 2 (LoL): Macro Scouting & Draft Management System`
- **Bonus Prize — Best AI-Powered Workflow Story URL**:
  ```text
  https://github.com/Maybe2325/skydraft-fearless/blob/main/AI_SHOWCASE.md
  ```
- **Source Code Repository URL**:
  ```text
  https://github.com/Maybe2325/skydraft-fearless
  ```
- **Live Demo ("Try It Out") URL**:
  ```text
  https://maybe2325.github.io/skydraft-fearless/
  ```
- **Demo Video URL (YouTube, Public, < 3:00)**:
  ```text
  [INSERT PUBLIC YOUTUBE URL (< 3:00) AFTER RECORDING]
  ```
- **Built With Tags**:
  `typescript`, `vite`, `vitest`, `playwright`, `jetbrains-webstorm`, `jetbrains-intellij-idea`, `github-actions`, `github-pages`, `cloudflare-pages`

---

## 2. Full Devpost Project Description (Copy-Paste Ready)

```markdown
## Inspiration
Under 2025–2026 competitive **Fearless Draft** rules, Best-of-3 and Best-of-5 series are no longer isolated single-game drafts. By Game 5 of a Hard Fearless Bo5, **40 previously picked champions + 10 active draft bans remove 50 champions simultaneously**, creating asymmetric role-specific **Pool Cliffs** that static spreadsheets and 1-game draft simulators simply cannot track. Meanwhile, League of Legends coaching prep—early jungle pathing habits, Voidgrub vs. First Dragon priority, and `@14`-minute lane deltas—stays disconnected from the pick/ban board.

**SkyDraft** unifies quantitative macro scouting and coupled multi-game Fearless draft simulation inside one fast, client-side coaching workbench.

## What It Does
1. **Macro Scouting & Tactical Rift SVG Map**:
   - Computes **Shannon Entropy** ($H = -\sum p_i \log_2 p_i$) across early jungle clear patterns (`BOT_TO_TOP_FULL`, `TOP_TO_BOT_FULL`, `RAPTOR_INVADE_MID`, `THREE_CAMP_BOT_GANK`, `THREE_CAMP_TOP_GANK`, `VERTICAL_TOPSIDE`) to classify path predictability.
   - Builds an **Objective Trade Matrix** covering 6:00 Voidgrub priority, 5:30 First Dragon contest rate & timing, 14:00 Herald plate conversion, 20:00+ Baron setup lead time, and cross-map trade efficiency.
   - Aggregates `@14`-minute lane vectors (`GD@14`, `XPD@14`, `CSD@14`, roams, solo kills, first-tower participation) and calculates each opponent player's **Fearless Vulnerability Index (FVI)**—pinpointing exactly who collapses once their top comfort picks are pinched.
   - Renders spatial telemetry across Early (`0–6m`), Mid (`6–14m`), and Late (`14m+`) windows on an original, Riot-IP-safe SVG Rift map.
2. **Coupled Multi-Game Fearless Draft Lab (`HARD`, `SOFT`, `STANDARD`)**:
   - Models the exact **20-step** tournament draft sequence (`BAN_1 -> PICK_1 -> BAN_2 -> PICK_2`) across Bo3 and Bo5 series while tracking **Series Pool Cliff Matrices** per role.
   - Ranks candidate picks and bans with a transparent **6-dimension utility engine** (`Meta`, `Synergy`, probabilistic flex-pick `Counter` disambiguation, `Macro Fit` driven directly by Scouting directives, `Opponent Pool Pinch`, and `Series Resource Conservation`) refined by **2-Ply Minimax Lookahead** over top opponent responses.
   - Includes live weight sliders, an interactive **Opponent Sparring Bot**, and real-time composition diagnostics (`AD`/`AP`/`MIXED`/`TRUE` split, engage, peel, early prio, scaling, waveclear).
3. **Dual-Mode Data Ingestion & Matchday Coach Brief**:
   - Ships with built-in multi-series tactical datasets for zero-friction evaluation plus client-side import for **GRID Esports `seriesState` JSON**, SkyDraft JSON, and scrim telemetry CSVs.
   - Exports a deterministic **1-Page Matchday Coach Brief** (`.md`) with priority bans, priority picks, and a game-by-game Fearless pinch plan—plus an optional client-side BYOK OpenAI-compatible strategic Q&A advisor grounded in the computed telemetry.

## How We Built It & JetBrains Tools Used
- **JetBrains WebStorm `2026.3.0.1` (`build WS-263.7307.348`) & Shared `.idea/` Cockpit**:
  - `.idea/modules.xml` & `.idea/skydraft-fearless.iml`: Configures the `WEB_MODULE` layout separating `src/` source root and `tests/` test root while excluding `dist/`, `node_modules/`, `coverage/`, and Playwright reports for responsive indexing.
  - `.idea/inspectionProfiles/Project_Default.xml` + **Headless `bin/inspect.sh` Verification**: Executed `WebStorm-263.7307.348/bin/inspect.sh` directly against `Project_Default.xml` on our Linux build host, surfacing and resolving four real dataflow/control-flow findings (`JSUnusedAssignment` in `recommendationEngine.ts`, `UnnecessaryLocalVariableJS` in `scoutingPresets.ts` & `gridParser.ts`, and `ExceptionCaughtLocallyJS` in `main.ts`) that `tsc --noEmit` alone did not catch, then re-running `inspect.sh` to verify zero remaining findings.
  - `.idea/codeStyles/Project.xml` & `.idea/vcs.xml`: Standardizes 2-space indentation, sorted ES module imports, and Git diff review across TypeScript, HTML, CSS, and JSON.
  - `.idea/runConfigurations/`: Provides 1-click npm runners for `Dev Server`, `Vitest Engine Suite`, `Production Build`, and `Playwright E2E Suite`.
  - **JetBrains Air Context CLI (`jbcontext 0.9.23.1883`)**: Installed and verified environment diagnostics (`jbcontext doctor`) alongside our local-first `.idea` inspection pipeline.
- **Zero-Framework TypeScript + Vanilla CSS Engine**: Built cleanly with TypeScript 5.8, Vite 6, Vitest 3, and Playwright so core draft calculations and UI rendering stay dependency-light and fast.
- **CI/CD & Static Hosting**: Automated GitHub Actions (`verify-and-build` running `npm ci`, `npm run typecheck`, `npm test`, `npm run build` before `deploy-pages` to GitHub Pages) plus `public/_headers` and `public/_redirects` for zero-config Cloudflare Pages portability.

## Challenges We Faced
- **Flex-Pick Counter Ambiguity**: Early picks like Rumble or Ambessa flex across `TOP`/`MID`, and Jax flexes `TOP`/`JGL`. Hard-assigning one lane breaks matchup scoring, so we model probability-weighted counter expectations over each champion's `flexShares` distribution and surface explicit flex-ambiguity notes.
- **Avoiding Greedy Game 1 Pool Exhaustion**: Naive single-game scoring spends scarce `S`/`A`-tier comfort picks in Game 1. Adding series-horizon conservation penalties tied to each roster's `SeriesPoolMatrix` balances immediate win delta against late-series survival.
- **Regional Access & Hallucination Guardrails**: Because JetBrains cloud `AI Ultimate` endpoints return HTTP 410 in Mainland China, we executed real `WebStorm 2026.3.0.1` (`bin/inspect.sh`) static analysis directly on our Linux build workstation alongside modular agentic engineering—and designed SkyDraft's core math to run 100% locally and deterministically without requiring cloud LLM calls.

## Legal Notice
SkyDraft isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
```

---

## 3. Methodology Write-up Field (Concise Devpost Field + Full Link)

```markdown
SkyDraft solves Category 2 (League of Legends Macro Scouting & Draft Management) by replacing disconnected scouting spreadsheets and single-game draft simulators with a coupled multi-game analytical engine:

1. **Telemetry Normalization**: Client-side parsers ingest GRID Esports `seriesState` JSON, SkyDraft JSON, or scrim telemetry CSV into a strict TypeScript schema (`src/types/domain.ts`), alongside built-in tactical datasets.
2. **Quantitative Macro Scouting**:
   - **Jungle Path Entropy**: Measures opening clear predictability in bits via Shannon Entropy ($H = -\sum p_i \log_2 p_i$) and normalized entropy $H_{\text{norm}} = H / \log_2 K$.
   - **Objective Trade Matrix & `@14` Lane Vectors**: Tracks 6:00 Voidgrub vs. 5:30 First Dragon priority, 14:00 Herald plate conversion, 20:00+ Baron setup lead time, and role-level `GD@14` / `XPD@14` / `CSD@14`.
   - **Fearless Vulnerability Index (FVI)**: Quantifies how severely each opponent player's winrate and comfort pool collapse as top comfort picks are banned or Fearless-locked.
3. **Coupled Fearless Draft Engine & 2-Ply Minimax Solver**:
   - Propagates exact 20-step pick/ban state and cumulative series locks across `HARD`, `SOFT`, and `STANDARD` rules (up to 40 Fearless locks + 10 active bans = 50 unavailable champions in Game 5).
   - Evaluates legal candidates across 6 coach-tunable dimensions (`Meta`, `Synergy`, probabilistic flex-disambiguated `Counter`, `Macro Fit` fed directly by Scouting directives, `Opponent Pool Pinch`, and `Series Resource Conservation`), then runs **2-Ply Minimax Lookahead** over top opponent responses.
4. **Deterministic Coaching Brief**: Exports a reproducible 1-Page Matchday Brief (`.md`) without LLM hallucination risk.

Full mathematical & architectural write-up: https://github.com/Maybe2325/skydraft-fearless/blob/main/docs/METHODOLOGY.md
```

---

## 4. Pre-Submission Human Verification Checklist

- [x] **GitHub Repository Public & Licensed**: `https://github.com/Maybe2325/skydraft-fearless` is **Public** with root `MIT` `LICENSE` detected by GitHub.
- [x] **CI/CD & Live Deployment Verified**: `https://maybe2325.github.io/skydraft-fearless/` deployed via GitHub Actions (`HTTP 200`, 0 console errors).
- [x] **JetBrains WebStorm `2026.3.0.1` Verification Completed**: Executed `WebStorm-263.7307.348/bin/inspect.sh` against `.idea/inspectionProfiles/Project_Default.xml`, resolved 4 static findings, and re-verified clean pass.
- [ ] **Upload Pre-Rendered 1080p Demo Video to YouTube (`Public`)**:
  - Ready-to-upload `1920x1080` MP4 (`1m 31s`, strictly `< 3:00`, zero third-party logos, zero Riot art, zero copyrighted music): [`docs/demo/skydraft-demo-video.mp4`](demo/skydraft-demo-video.mp4) (`https://github.com/Maybe2325/skydraft-fearless/raw/main/docs/demo/skydraft-demo-video.mp4`).
  - Upload to YouTube, set visibility to **Public**, and paste the YouTube URL into Devpost.
- [ ] **Devpost Form Final Review & Submit**: Paste fields above, verify Category 2 selected + `AI_SHOWCASE.md` link in Bonus Prize field, accept official terms personally, and click Submit.

---

### 中文提交极简收尾清单 (2 步即可交卷)

1. **一键下载现成 1080p 演示视频并上传 YouTube（设为 `Public`）**：
   - 已在云端真实录屏并合成好 `1920x1080` MP4 演示视频（时长 **`1分31秒`**，严格 `< 3:00`，带清晰英文分步字幕与实机交互，零第三方商标、零 Riot 原画、零版权音乐）：
   - 直接点击下载：`https://github.com/Maybe2325/skydraft-fearless/raw/main/docs/demo/skydraft-demo-video.mp4`
   - 上传至你的 YouTube 账号，可见性必须选 **`Public`（公开）**，复制生成的 YouTube 链接。
2. **复制粘贴本文档字段并点击 Devpost Submit**：
   - 线上 Demo 地址已实测生效：`https://maybe2325.github.io/skydraft-fearless/`
   - JetBrains 工具要求已在云端安装并实跑 **JetBrains WebStorm `2026.3.0.1` (`WS-263.7307.348`) `inspect.sh`** 完成真实代码检查与修复（无需你再在本地安装 IDE）。
   - Bonus Prize 栏粘贴：`https://github.com/Maybe2325/skydraft-fearless/blob/main/AI_SHOWCASE.md`，核对无误后由你本人勾选赛事条款并点击最终提交。
