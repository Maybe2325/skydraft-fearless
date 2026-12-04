# SkyDraft Methodology: Quantitative Macro Scouting & Coupled Fearless Draft Optimization

> **Hackathon Track**: Category 2 (LoL) — Macro Scouting & Draft Management System  
> **Legal Notice**: SkyDraft isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.

---

## 1. The Category 2 Coaching Problem: Why Bo5 Fearless Draft Breaks Spreadsheets

In modern Best-of-3 (Bo3) and Best-of-5 (Bo5) tournament play under **Fearless Draft** rules, draft strategy is no longer a sequence of independent single-game optimization problems. Every champion picked in Game $1 \dots k-1$ becomes globally locked for subsequent games:

- Under **Hard Fearless (`HARD`)**, every completed game removes **10 picked champions** from both teams' available pools.
- By **Game 5**, up to **40 Fearless-locked champions** plus **10 active draft bans** eliminate **50 champions simultaneously** from the active champion pool.
- Under **Soft Fearless (`SOFT`)**, teams face asymmetric self-locks that still force rapid roster adaptation across a multi-game series.

Static scouting spreadsheets and isolated 1-game draft simulators fail coaching staffs in three concrete ways:
1. **Invisible Role "Pool Cliffs"**: A team may look deep in aggregate champion pool size while hiding a single-role cliff (e.g., an ADC or Jungle roster dropping from comfort `S`/`A`-tier picks into low-practice `B`/`C` fallbacks by Game 4).
2. **Disconnected Macro & Draft Prep**: Early jungle pathing habits, Voidgrub vs. Dragon trade tendencies, and 14-minute lane priority vectors usually live in separate VOD notes from pick/ban boards.
3. **Greedy Single-Game Picks**: A recommendation engine without series conservation greedily burns scarce comfort picks in Game 1 or 2, creating self-inflicted pool exhaustion later in a Bo5.

**SkyDraft** couples quantitative macro scouting directly with a multi-game Fearless state machine and a 2-ply minimax draft solver in one client-side coaching workbench.

---

## 2. Data Ingestion & Telemetry Normalization

SkyDraft uses a **dual-mode, zero-backend ingestion pipeline** so coaches can evaluate the platform immediately on built-in multi-series tactical datasets or load real match/scrim telemetry directly in the browser:

| Input Format (`ScoutingInputFormat`) | Source | Normalized Target |
| :--- | :--- | :--- |
| **`GRID_SERIES_JSON`** | Official GRID Esports `seriesState` JSON feeds | `TeamScoutingDataset` |
| **`SKYDRAFT_JSON`** | Canonical SkyDraft scouting export/import schema | `TeamScoutingDataset` |
| **`TELEMETRY_CSV`** | Coaching staff scrim / match log spreadsheets | `TeamScoutingDataset` |

Every ingested dataset is normalized into the strongly typed schema in [`src/types/domain.ts`](../src/types/domain.ts):
- **Roster Profiles (`PlayerPoolProfile`)**: Role-indexed player comfort picks with `games`, `wins`, `gd14Avg`, and `kda`.
- **Per-Game Telemetry (`GameTelemetry`)**: Side (`BLUE`/`RED`), duration, `JunglePathPattern`, objective counts & timestamps (`voidgrubsTaken`, `firstDragonTaken`, `firstDragonTimeSec`, `heraldTaken`, `heraldPlates`, `baronSetupLeadSec`, `crossMapTradeSuccess`), and per-role `@14`-minute lane deltas (`gd14`, `xpd14`, `csd14`, `roamCount`, `soloKills`, `firstTowerParticipation`).
- **Spatial Coordinates (`MapSpatialEvent`)**: Normalized `[0..100, 0..100]` Summoner's Rift coordinates partitioned across `EARLY_0_6`, `MID_6_14`, and `LATE_14_PLUS` phases for `JUNGLE_PATH`, `VISION_CLUSTER`, `SKIRMISH_ZONE`, and `OBJECTIVE_SETUP` rendering on an original, Riot-IP-safe SVG tactical map.

---

## 3. Macro Scouting Formulations

### 3.1 Early Jungle Pathing Predictability via Shannon Entropy

SkyDraft categorizes opening clears into $K = 6$ tactical patterns (`BOT_TO_TOP_FULL`, `TOP_TO_BOT_FULL`, `RAPTOR_INVADE_MID`, `THREE_CAMP_BOT_GANK`, `THREE_CAMP_TOP_GANK`, `VERTICAL_TOPSIDE`). Given $N$ observed games and empirical path probabilities $p_i = c_i / N$ (for $p_i > 0$), pathing unpredictability is quantified in bits via **Shannon Entropy**:

$$H = -\sum_{i=1}^{K} p_i \log_2(p_i)$$

To compare opponents across different pattern counts, SkyDraft normalizes entropy against the maximum uniform entropy $H_{\max} = \log_2(K)$:

$$H_{\text{norm}} = \frac{H}{\log_2(K)} \in [0, 1]$$

Low $H_{\text{norm}}$ classifies an opponent as `HIGHLY_PREDICTABLE` or `STRUCTURED`, generating an actionable counter directive (`punishJunglePath`) for early ward timings and lane-state draft priority; higher values classify as `ADAPTIVE` or `CHAOTIC`.

### 3.2 Objective Trade Matrix

Because early-game League of Legends revolves around the **5:30 First Dragon** vs. **6:00 Voidgrubs** split-map trade, SkyDraft computes an explicit `ObjectiveRates` matrix:
- **6:00 Top-River Priority**: Average Voidgrubs secured (`voidgrubAvg`) and high-priority Voidgrub contest share (`voidgrubHighPriorityRate`).
- **5:30 Bot-River Priority**: First Dragon acquisition rate (`firstDragonRate`) and average completion timestamp (`firstDragonAvgTimeSec`).
- **14:00 Herald Conversion**: Rift Herald rate (`heraldRate`) and average turret plates generated (`heraldPlatesAvg`).
- **20:00+ Baron Vision Setup & Cross-Map Discipline**: Average Baron setup lead window in seconds (`baronSetupLeadAvgSec`) and `crossMapTradeRate`.

### 3.3 @14-Minute Lane Priority Vectors & Fearless Vulnerability Index (FVI)

For each role $r \in \{\text{TOP}, \text{JGL}, \text{MID}, \text{BOT}, \text{SUP}\}$, SkyDraft aggregates `avgGd14`, `avgXpd14`, `avgCsd14`, `avgRoams`, `soloKillRate`, and `firstTowerParticipationRate` into a ranked `RolePriorityTelemetry` vector, labeling each lane as `STRONG_SIDE`, `NEUTRAL`, or `WEAK_SIDE`.

To quantify draft fragility across a Bo3/Bo5, SkyDraft computes each opponent player's **Fearless Vulnerability Index (`fviScore`)** alongside:
- `baselineWinRate`: weighted winrate across all comfort picks;
- `postPinchWinRate`: projected winrate after top comfort targets (`topPinchTargets`) are banned or Fearless-locked;
- `poolCliffAfterLocks`: the number of locks required to exhaust viable comfort champions;
- `remainingComfortCount / totalComfortCount` and `pinchPriorityRank`.

### 3.4 Scouting-to-Draft Bridge (`DraftMacroDirectives`)

Rather than keeping scouting passive, `MacroScoutingReport` emits `DraftMacroDirectives`:
- `targetEarlyObjective` (`VOIDGRUBS_TOP` | `DRAGON_BOT` | `BALANCED`),
- `punishJunglePath`,
- `preferEarlyLanePrioRoles`,
- `preferArchetypes` and `denyArchetypes` across `{DIVE, FRONT_TO_BACK, POKE_SIEGE, PICK_SKIRMISH, SPLIT_131}`, and
- `topPinchRoles`.

These directives flow directly into the draft recommendation engine.

---

## 4. Coupled Multi-Game Fearless State Machine & 2-Ply Minimax Solver

### 4.1 Exact 20-Step Draft Sequence & Series Lock Propagation

SkyDraft models each game using the standard 20-step tournament pick/ban sequence across four phases (`BAN_1` -> `PICK_1` -> `BAN_2` -> `PICK_2`) while propagating `UnavailablePoolSummary`:
- `fearlessLocked`: champions locked by prior games in the series under `HARD`, `SOFT`, or `STANDARD` rules;
- `currentBans`: active bans in the current game;
- `currentPicks`: champions already selected in the current game;
- `allUnavailable`: union enforced globally across recommendations, opponent sparring replies, and series pool matrices.

### 4.2 Transparent 6-Dimension Utility Scoring

For every legal candidate champion $c$ at the active draft step (`BAN` or `PICK`), SkyDraft computes a transparent, coach-tunable utility breakdown (`CandidateRecommendation.breakdown`) controlled by live `RecommendationWeights`:

$$U(c) = w_{\text{meta}} S_{\text{meta}}(c) + w_{\text{syn}} S_{\text{syn}}(c) + w_{\text{cnt}} S_{\text{cnt}}(c) + w_{\text{mac}} S_{\text{mac}}(c) + w_{\text{pinch}} S_{\text{pinch}}(c) - w_{\text{cons}} P_{\text{cons}}(c)$$

1. **Meta (`meta`)**: Baseline patch power (`basePower`, `metaTier`).
2. **Synergy (`synergy`)**: Intra-comp cohesion (`synergiesWith`) plus `CompDiagnostics` balance across `AD`/`AP`/`MIXED`/`TRUE` damage share, engage, peel, waveclear, and archetype coherence.
3. **Counter with Probabilistic Flex Disambiguation (`counter`)**: When opponent picks can flex across multiple roles, matchup advantage is computed as a probability-weighted expectation over the champion's `flexShares` rather than prematurely assuming a single lane—preventing brittle counter-picks and surfacing explicit `flexAmbiguityNote` warnings.
4. **Macro Archetype Fit (`macroFit`)**: Directly rewards champions matching `DraftMacroDirectives.preferArchetypes`, early priority in `preferEarlyLanePrioRoles`, and objective control aligned with `targetEarlyObjective`.
5. **Opponent Pool Pinch (`poolPinch`)**: Scores bans and steals against high-FVI opponent roles (`topPinchRoles`, `topPinchTargets`) to accelerate an opponent Pool Cliff.
6. **Series Resource Conservation (`conservationPenalty`)**: Penalizes spending scarce `S`/`A`-tier comfort picks on our own roster (`SeriesPoolMatrix`) when the remaining Bo3/Bo5 horizon indicates upcoming `MODERATE` or `CRITICAL` cliff risk.

### 4.3 2-Ply Minimax Lookahead

Single-ply greedy scoring can recommend picks that walk straight into a high-value opponent counter-pick or lose a critical comfort trade on the immediately following turn. For top-ranked candidates, SkyDraft executes a **2-ply lookahead**:
- Evaluates the opponent's strongest legal counter-response (`ProjectedOpponentReply`: `championId`, `championName`, `impactNote`) on the next adversarial turn(s).
- Combines immediate utility with opponent reply risk into `minimaxScore` and `expectedWinDeltaPct`, exposing both `rawScore` and `minimaxScore` side-by-side so coaches can see *why* a safe blind pick outranks a greedy trap.

---

## 5. Actionable Coaching Output & Hallucination-Free AI Guardrails

- **Deterministic 1-Page Matchday Brief (`CoachBrief`)**: Compiles `executiveBullets`, `priorityBans`, `priorityPicks`, and `gameByGamePinchPlan` into clean, copyable/exportable Markdown strictly backed by computed scouting and draft state—zero invented statistics.
- **Optional BYOK Advisor (`ByokAdvisorConfig`)**: Coaches may optionally connect an OpenAI-compatible API endpoint/key in-browser to ask natural-language follow-up questions grounded strictly in the serialized telemetry summary and active draft state. When offline or unconfigured, 100% of SkyDraft's scouting, Fearless simulation, minimax recommendations, and Coach Brief exports work deterministically with zero external network calls.
