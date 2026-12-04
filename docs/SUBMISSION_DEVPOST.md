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
  [INSERT LIVE URL AFTER GITHUB PAGES / CLOUDFLARE PAGES DEPLOY]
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
- **JetBrains WebStorm / IntelliJ IDEA Ultimate (Shared `.idea/` Cockpit Committed in Repo)**:
  - `.idea/modules.xml` & `.idea/skydraft-fearless.iml`: Configures the `WEB_MODULE` layout separating `src/` source root and `tests/` test root while excluding `dist/`, `node_modules/`, `coverage/`, and Playwright reports for responsive indexing.
  - `.idea/inspectionProfiles/Project_Default.xml`: Enforces strict TypeScript inspections (`TypeScriptValidateTypes`, `TypeScriptValidateGenericTypes`, `TypeScriptUnresolvedReference`), dead-symbol/import checks (`JSUnusedGlobalSymbols`, `JSUnusedLocalSymbols`, `ES6UnusedImports`), and HTML accessibility checks (`HtmlRequiredAltAttribute`, `HtmlRequiredLangAttribute`, `HtmlFormInputWithoutLabel`).
  - `.idea/codeStyles/Project.xml` & `.idea/vcs.xml`: Standardizes 2-space indentation, sorted ES module imports, and Git diff review across TypeScript, HTML, CSS, and JSON.
  - `.idea/runConfigurations/`: Provides 1-click npm runners for `Dev Server`, `Vitest Engine Suite`, `Production Build`, and `Playwright E2E Suite`.
- **Zero-Framework TypeScript + Vanilla CSS Engine**: Built cleanly with TypeScript 5.8, Vite 6, Vitest 3, and Playwright so core draft calculations and UI rendering stay dependency-light and fast.
- **CI/CD & Static Hosting**: Automated GitHub Actions (`verify-and-build` running `npm ci`, `npm run typecheck`, `npm test`, `npm run build` before `deploy-pages` to GitHub Pages) plus `public/_headers` and `public/_redirects` for zero-config Cloudflare Pages portability.

## Challenges We Faced
- **Flex-Pick Counter Ambiguity**: Early picks like Rumble or Ambessa flex across `TOP`/`MID`, and Jax flexes `TOP`/`JGL`. Hard-assigning one lane breaks matchup scoring, so we model probability-weighted counter expectations over each champion's `flexShares` distribution and surface explicit flex-ambiguity notes.
- **Avoiding Greedy Game 1 Pool Exhaustion**: Naive single-game scoring spends scarce `S`/`A`-tier comfort picks in Game 1. Adding series-horizon conservation penalties tied to each roster's `SeriesPoolMatrix` balances immediate win delta against late-series survival.
- **Regional Access & Hallucination Guardrails**: Because JetBrains cloud `AI Ultimate` endpoints return HTTP 410 in Mainland China, we paired local JetBrains IDE static analysis and run configurations with agentic modular decomposition—and designed SkyDraft's core math to run 100% locally and deterministically without requiring cloud LLM calls.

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

- [ ] **GitHub Repository Public & Licensed**: Confirm `https://github.com/Maybe2325/skydraft-fearless` is **Public** and GitHub detects the root `MIT` `LICENSE` file in the repository About sidebar.
- [ ] **CI/CD & Live Deployment Verified**:
  - Enable **Settings → Pages → Source: GitHub Actions** on GitHub and verify `.github/workflows/deploy.yml` passes `verify-and-build` (`typecheck`, `test`, `build`) and `deploy-pages` cleanly.
  - (Optional) Connect Cloudflare Pages if desired—`public/_headers` and `public/_redirects` are already configured.
  - Open the deployed URL in a clean incognito browser, test Scouting + Fearless Draft Lab + GRID/CSV import + Coach Brief export, confirm **0 console errors**, and paste the verified live URL into Devpost.
- [ ] **JetBrains IDE Verification**: Open the cloned repo in **WebStorm** or **IntelliJ IDEA Ultimate**; confirm `.idea/runConfigurations/` (`Dev Server`, `Vitest Engine Suite`, `Production Build`, `Playwright E2E Suite`) appear and pass, and Problems view shows no inspection errors.
- [ ] **Demo Video Recorded & Uploaded**:
  - Strictly **`< 3:00`** (target `2:35` using `docs/VIDEO_SCRIPT_STORYBOARD.md`).
  - Public on YouTube (`Public`, not `Private`—unlisted/public per Devpost rules, specifically **publicly visible on YouTube** per Hackathon Official Rules Section 4).
  - Zero third-party trademarks/logos, zero Riot Games splash art, zero copyrighted music.
- [ ] **Devpost Form Complete**: Verify Category 2 selected, `AI_SHOWCASE.md` link added to Bonus Prize field, and Riot legal disclaimer intact.

---

### 中文提交自查摘要 (Reviewer & Submitter Notes — ZH)

1. **仓库与开源协议**：确保 `Maybe2325/skydraft-fearless` 为 **Public** 仓库，根目录 `LICENSE`（MIT）能在 GitHub 右侧 About 栏正常识别，且 `.idea/` 共享配置已推送到 `main` 分支。
2. **线上 Demo 验证**：在 GitHub 仓库开启 GitHub Pages（Source 选择 **GitHub Actions**），确认 `.github/workflows/deploy.yml` 全绿部署后，用无痕浏览器实测线上链接无报错再填入 Devpost（严禁填写未验证的假链接）。若同步部署 Cloudflare Pages，直接构建 `dist/` 即可自动读取 `public/_headers` 与 `public/_redirects`。
3. **JetBrains 实机核验与诚实声明**：用本地 WebStorm / IntelliJ IDEA Ultimate 打开项目，检查右上角 4 个 Run Configuration（`Dev Server`、`Vitest Engine Suite`、`Production Build`、`Playwright E2E Suite`）均可一键运行；所有文档均严格遵循合规要求，绝不虚构任何性能基准或声称在中国大陆使用了返回 HTTP 410 的 JetBrains 云端 AI Ultimate 服务。
4. **演示视频硬指标（< 3 分钟）**：严格按照 `docs/VIDEO_SCRIPT_STORYBOARD.md` 录制 `2:35` 以内的英文演示视频，上传 YouTube 并设为 **Public**；画面中**不得出现** Riot 原画立绘、Cloud9/Riot/LoL 第三方商标或任何有版权背景音乐。
5. **Bonus Prize 必选链接**：在 Devpost 表单的 `Best AI-Powered Workflow Story` 奖项栏直接填写 `https://github.com/Maybe2325/skydraft-fearless/blob/main/AI_SHOWCASE.md`。
