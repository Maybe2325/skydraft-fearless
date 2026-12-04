import {
  CHAMPIONS,
  assignPartialPicksToRoles,
  evaluateTeamComp,
  getAllFearlessLockedChampions,
  getChampionById,
  getFearlessLockedChampions,
  getSidePicksAndBans,
  getTopRecommendations,
  getUnavailableChampionsForCurrentStep,
  type CandidateRecommendation,
  type CompDiagnostics,
  type MacroScoutingReport,
  type RecommendationWeights,
  type Role,
  type SeriesDraftState,
  type Side,
  type TeamScoutingDataset,
} from '../engine/index.ts';
import {
  escapeHtml,
  formatArchetypeLabel,
  renderDamageBadge,
  renderRoleIcon,
} from './roleIcons.ts';

export type RoleFilter = Role | 'ALL';

export interface DraftLabUiState {
  roleFilter: RoleFilter;
  searchQuery: string;
  hideUnavailable: boolean;
  sparringBotEnabled: boolean;
  lastBotMessage: string | null;
}

export interface DraftLabCallbacks {
  onApplyChampion: (championId: string) => void;
  onBotStep: () => void;
  onUndoStep: () => void;
  onResetGame: () => void;
  onCompleteGame: (winner: 'OUR_TEAM' | 'OPPONENT') => void;
  onToggleSparringBot: (enabled: boolean) => void;
  onRoleFilterChange: (role: RoleFilter) => void;
  onSearchChange: (query: string) => void;
  onToggleHideUnavailable: (hide: boolean) => void;
  onWeightChange: (key: keyof RecommendationWeights, value: number) => void;
  onResetWeights: () => void;
}

const ALL_ROLES: readonly Role[] = ['TOP', 'JGL', 'MID', 'BOT', 'SUP'];

function getPinchTargetSet(report: MacroScoutingReport): Set<string> {
  const set = new Set<string>();
  for (const player of report.fearlessVulnerability) {
    if (player.pinchPriorityRank <= 3) {
      for (const t of player.topPinchTargets.slice(0, 2)) {
        if (!t.isLocked) set.add(t.championId);
      }
    }
  }
  return set;
}

function renderSideBoard(
  side: Side,
  state: SeriesDraftState,
  teamName: string
): string {
  const isOurTeam = state.ourSide === side;
  const { picks } = getSidePicksAndBans(state, side);
  const { assigned } = assignPartialPicksToRoles(picks);
  const diag = evaluateTeamComp(picks);

  const banSteps = state.steps.filter(
    (s) => s.side === side && s.actionType === 'BAN'
  );
  const activeStep = state.steps[state.currentStepIndex] ?? null;
  const isPickingThisSide =
    activeStep !== null &&
    activeStep.side === side &&
    activeStep.actionType === 'PICK';

  const sideClass = side === 'BLUE' ? 'board-blue' : 'board-red';
  const sideBadgeClass = side === 'BLUE' ? 'badge-blue' : 'badge-red';

  return `
    <section class="surface-card side-board ${sideClass}" aria-label="${side} Side Draft Board">
      <div class="side-board-head">
        <div class="side-title-row">
          <span class="tag-chip ${sideBadgeClass}">${side} SIDE</span>
          <span class="team-tag">${escapeHtml(teamName)}</span>
        </div>
        <span class="tag-chip ${isOurTeam ? 'badge-emerald' : 'tag-neutral'}">${isOurTeam ? 'OUR TEAM' : 'OPPONENT'}</span>
      </div>

      <div class="ban-strip" aria-label="${side} Side Bans">
        ${banSteps
          .map((step, idx) => {
            const champ = step.championId ? getChampionById(step.championId) : null;
            const isCurrent = step.index === state.currentStepIndex;
            return `
              <div class="ban-slot${champ ? ' is-filled' : ''}${isCurrent ? ' is-active-step' : ''}" title="${escapeHtml(step.label)}${champ ? `: ${escapeHtml(champ.name)}` : ''}">
                <span class="ban-slot-idx mono-num">${side[0]}B${idx + 1}</span>
                ${
                  champ
                    ? `<span class="ban-mono mono-num">${escapeHtml(champ.monogram)}</span><span class="ban-name">${escapeHtml(champ.name)}</span>`
                    : `<span class="ban-empty">—</span>`
                }
              </div>
            `;
          })
          .join('')}
      </div>

      <div class="pick-slots" aria-label="${side} Side Picks">
        ${ALL_ROLES.map((role) => {
          const champId = assigned[role];
          const champ = champId ? getChampionById(champId) : null;
          const openHighlight = !champ && isPickingThisSide;
          return `
            <div class="pick-slot${champ ? ' is-filled' : ''}${openHighlight ? ' is-open-target' : ''}">
              <div class="pick-role-tag">
                ${renderRoleIcon(role, 13)}
                <span class="mono-num">${role}</span>
              </div>
              ${
                champ
                  ? `
                    <div class="pick-champ-main">
                      <span class="champ-monogram-pill mono-num">${escapeHtml(champ.monogram)}</span>
                      <div class="pick-champ-text">
                        <span class="pick-champ-name">${escapeHtml(champ.name)}</span>
                        <span class="pick-champ-sub">${champ.archetypes.slice(0, 2).map(formatArchetypeLabel).join(' · ')}</span>
                      </div>
                    </div>
                    <div class="pick-champ-badges">
                      ${renderDamageBadge(champ.damageType)}
                      <span class="tier-pill tier-${champ.metaTier.toLowerCase()} mono-num">${champ.metaTier}</span>
                    </div>
                  `
                  : `<span class="pick-empty-label">${openHighlight ? 'Selecting / Open Role' : 'Open Slot'}</span>`
              }
            </div>
          `;
        }).join('')}
      </div>

      ${renderCompDiagnosticsBlock(diag, picks.length)}
    </section>
  `;
}

function renderCompDiagnosticsBlock(
  diag: CompDiagnostics,
  pickCount: number
): string {
  if (pickCount === 0) {
    return `
      <div class="comp-diag comp-diag-empty">
        <span class="comp-diag-label">Comp Diagnostics</span>
        <span class="comp-empty-msg">Lock picks to compute AD/AP split, engage, peel &amp; waveclear.</span>
      </div>
    `;
  }

  const adPct = Math.round(diag.adShare * 100);
  const apPct = Math.round(diag.apShare * 100);
  const mixPct = Math.max(0, 100 - adPct - apPct);

  const metrics: Array<{ label: string; val: number }> = [
    { label: 'Engage', val: diag.engageRating },
    { label: 'Peel', val: diag.peelRating },
    { label: 'Early Prio', val: diag.earlyPrioRating },
    { label: 'Scaling', val: diag.scalingRating },
    { label: 'Waveclear', val: diag.waveclearRating },
  ];

  return `
    <div class="comp-diag">
      <div class="comp-diag-head">
        <span class="comp-diag-label">Comp Diagnostics</span>
        <span class="tag-chip tag-neutral">${formatArchetypeLabel(diag.dominantArchetype)}</span>
      </div>

      <div class="dmg-split-bar" title="AD ${adPct}% · AP ${apPct}% · Mixed/True ${mixPct}%">
        ${adPct > 0 ? `<div class="dmg-seg seg-ad" style="width:${adPct}%"></div>` : ''}
        ${apPct > 0 ? `<div class="dmg-seg seg-ap" style="width:${apPct}%"></div>` : ''}
        ${mixPct > 0 ? `<div class="dmg-seg seg-mixed" style="width:${mixPct}%"></div>` : ''}
      </div>
      <div class="dmg-split-legend mono-num">
        <span>AD ${adPct}%</span>
        <span>AP ${apPct}%</span>
        <span>MIX ${mixPct}%</span>
      </div>

      <div class="comp-metrics-grid">
        ${metrics
          .map(
            (m) => `
          <div class="comp-metric-row">
            <span class="comp-metric-name">${m.label}</span>
            <div class="meter-track meter-compact">
              <div class="meter-fill ${m.val >= 72 ? 'fill-emerald' : m.val < 50 ? 'fill-amber' : 'fill-blue'}" style="width:${Math.min(100, Math.round(m.val))}%"></div>
            </div>
            <span class="comp-metric-num mono-num">${Math.round(m.val)}</span>
          </div>
        `
          )
          .join('')}
      </div>

      ${
        diag.warnings.length > 0
          ? `<ul class="comp-warnings">${diag.warnings.map((w) => `<li>${escapeHtml(w)}</li>`).join('')}</ul>`
          : ''
      }
    </div>
  `;
}

export function renderChampionGridContent(
  state: SeriesDraftState,
  report: MacroScoutingReport,
  uiState: DraftLabUiState
): { html: string; summaryText: string } {
  const { fearlessLocked, currentBans, currentPicks, allUnavailable } =
    getUnavailableChampionsForCurrentStep(state);
  const pinchTargets = getPinchTargetSet(report);
  const query = uiState.searchQuery.trim().toLowerCase();
  const isDraftDone = state.currentStepIndex >= state.steps.length;

  const filtered = CHAMPIONS.filter((champ) => {
    if (uiState.roleFilter !== 'ALL' && !champ.roles.includes(uiState.roleFilter)) {
      return false;
    }
    const isUnavailable = allUnavailable.has(champ.id);
    if (uiState.hideUnavailable && isUnavailable) {
      return false;
    }
    if (query) {
      const hay = `${champ.name} ${champ.monogram} ${champ.id} ${champ.roles.join(' ')} ${champ.archetypes.join(' ')}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  const availCount = CHAMPIONS.length - allUnavailable.size;
  const summaryText = `${availCount} Available · ${fearlessLocked.size} Fearless · ${currentBans.size} Ban · ${currentPicks.size} Pick`;

  if (filtered.length === 0) {
    return {
      summaryText,
      html: `<div class="empty-grid-msg">No champions match "${escapeHtml(uiState.searchQuery)}" under current filters.</div>`,
    };
  }

  const html = filtered
    .map((champ) => {
      const isFearless = fearlessLocked.has(champ.id);
      const isBanned = currentBans.has(champ.id);
      const isPicked = currentPicks.has(champ.id);
      const isUnavailable = isFearless || isBanned || isPicked;
      const status = isFearless
        ? 'FEARLESS'
        : isBanned
          ? 'BANNED'
          : isPicked
            ? 'PICKED'
            : 'AVAILABLE';
      const isPinch = !isUnavailable && pinchTargets.has(champ.id);

      return `
        <button
          type="button"
          class="champ-tile${isUnavailable ? ' is-unavailable' : ''}${isPinch ? ' is-pinch' : ''}"
          data-champion-id="${escapeHtml(champ.id)}"
          data-status="${status}"
          ${isUnavailable || isDraftDone ? 'disabled' : ''}
          title="${escapeHtml(champ.name)} (${champ.roles.join('/')}) · ${champ.metaTier}-tier · ${escapeHtml(champ.tacticalNote)}"
        >
          <div class="champ-tile-top">
            <span class="champ-mono mono-num">${escapeHtml(champ.monogram)}</span>
            <span class="tier-pill tier-${champ.metaTier.toLowerCase()} mono-num">${champ.metaTier}</span>
          </div>
          <div class="champ-tile-name">${escapeHtml(champ.name)}</div>
          <div class="champ-tile-bottom">
            <span class="champ-roles mono-num">${champ.roles.join('/')}</span>
            ${
              status !== 'AVAILABLE'
                ? `<span class="status-pill status-${status.toLowerCase()} mono-num">${status}</span>`
                : isPinch
                  ? `<span class="status-pill status-pinch mono-num">PINCH</span>`
                  : renderDamageBadge(champ.damageType)
            }
          </div>
        </button>
      `;
    })
    .join('');

  return { html, summaryText };
}

export function renderRecommendationsListHtml(
  state: SeriesDraftState,
  dataset: TeamScoutingDataset,
  report: MacroScoutingReport,
  weights: RecommendationWeights
): string {
  if (state.currentStepIndex >= state.steps.length) {
    return `
      <div class="advisor-complete-box">
        <strong>All 20 Draft Steps Locked</strong>
        <p>Use <em>Complete Game &amp; Advance</em> in the toolbar above to lock these 10 champions into the Fearless Graveyard and advance the series.</p>
      </div>
    `;
  }

  const recs: CandidateRecommendation[] = getTopRecommendations(
    state,
    dataset,
    report,
    weights,
    6
  );

  if (recs.length === 0) {
    return `<div class="advisor-complete-box">No legal candidate recommendations remain for this step.</div>`;
  }

  return recs
    .map((rec, idx) => {
      const champ = getChampionById(rec.championId);
      const mono = champ?.monogram ?? rec.championId.slice(0, 3).toUpperCase();
      const deltaSign = rec.expectedWinDeltaPct >= 0 ? '+' : '';
      const deltaCls = rec.expectedWinDeltaPct >= 0 ? 'text-emerald' : 'text-red';

      return `
        <article class="rec-card">
          <div class="rec-head">
            <div class="rec-id-block">
              <span class="rec-rank mono-num">#${idx + 1}</span>
              <span class="role-cell rec-role">${renderRoleIcon(rec.targetRole, 13)} <span class="mono-num">${rec.targetRole}</span></span>
              <span class="champ-monogram-pill mono-num">${escapeHtml(mono)}</span>
              <strong class="rec-name">${escapeHtml(rec.championName)}</strong>
            </div>
            <button
              type="button"
              id="btn-rec-lock-${idx}"
              class="btn-rec-lock"
              data-rec-champ-id="${escapeHtml(rec.championId)}"
            >
              Lock ${rec.actionType === 'BAN' ? 'Ban' : 'Pick'}
            </button>
          </div>

          <div class="rec-scores mono-num">
            <span>Minimax <strong>${rec.minimaxScore.toFixed(1)}</strong></span>
            <span>Raw ${rec.rawScore.toFixed(1)}</span>
            <span class="${deltaCls}">WinΔ ${deltaSign}${rec.expectedWinDeltaPct.toFixed(2)}%</span>
          </div>

          <div class="rec-breakdown mono-num">
            <div class="bd-item" title="Meta Power">
              <span>Meta</span>
              <div class="meter-track meter-xs"><div class="meter-fill fill-blue" style="width:${Math.round(rec.breakdown.meta)}%"></div></div>
              <span>${Math.round(rec.breakdown.meta)}</span>
            </div>
            <div class="bd-item" title="Comp Synergy">
              <span>Syn</span>
              <div class="meter-track meter-xs"><div class="meter-fill fill-blue" style="width:${Math.round(rec.breakdown.synergy)}%"></div></div>
              <span>${Math.round(rec.breakdown.synergy)}</span>
            </div>
            <div class="bd-item" title="Flex-Disambiguated Counter">
              <span>Ctr</span>
              <div class="meter-track meter-xs"><div class="meter-fill fill-emerald" style="width:${Math.round(rec.breakdown.counter)}%"></div></div>
              <span>${Math.round(rec.breakdown.counter)}</span>
            </div>
            <div class="bd-item" title="Macro Directive Fit">
              <span>Mac</span>
              <div class="meter-track meter-xs"><div class="meter-fill fill-emerald" style="width:${Math.round(rec.breakdown.macroFit)}%"></div></div>
              <span>${Math.round(rec.breakdown.macroFit)}</span>
            </div>
            <div class="bd-item" title="Opponent Pool Pinch">
              <span>Pin</span>
              <div class="meter-track meter-xs"><div class="meter-fill fill-amber" style="width:${Math.round(rec.breakdown.poolPinch)}%"></div></div>
              <span>${Math.round(rec.breakdown.poolPinch)}</span>
            </div>
            <div class="bd-item" title="Bo5 Early Conservation Penalty">
              <span>-Con</span>
              <div class="meter-track meter-xs"><div class="meter-fill fill-red" style="width:${Math.round(rec.breakdown.conservationPenalty)}%"></div></div>
              <span>-${Math.round(rec.breakdown.conservationPenalty)}</span>
            </div>
          </div>

          ${
            rec.projectedOpponentReply
              ? `<div class="rec-reply"><strong>2-Ply Opp Reply:</strong> ${escapeHtml(rec.projectedOpponentReply.championName)} — ${escapeHtml(rec.projectedOpponentReply.impactNote)}</div>`
              : ''
          }
          ${
            rec.flexAmbiguityNote
              ? `<div class="rec-flex-note">${escapeHtml(rec.flexAmbiguityNote)}</div>`
              : ''
          }
          <ul class="rec-reasons">
            ${rec.reasons.slice(0, 2).map((r) => `<li>${escapeHtml(r)}</li>`).join('')}
          </ul>
        </article>
      `;
    })
    .join('');
}

function renderFearlessGraveyard(state: SeriesDraftState): string {
  const allLocked = getAllFearlessLockedChampions(state);
  const blueLocked = getFearlessLockedChampions(state, 'BLUE');
  const redLocked = getFearlessLockedChampions(state, 'RED');

  const ourWins = state.completedGames.filter((g) => g.winner === 'OUR_TEAM').length;
  const oppWins = state.completedGames.filter((g) => g.winner === 'OPPONENT').length;
  const maxGames = state.format === 'BO3' ? 3 : 5;

  const lockedIds = [...allLocked];
  const lockModeLabel =
    state.fearlessMode === 'HARD'
      ? `${allLocked.size} Hard Fearless Locks`
      : state.fearlessMode === 'SOFT'
        ? `Soft Fearless (${blueLocked.size} Blue / ${redLocked.size} Red)`
        : 'Standard Draft (0 Cross-Game Locks)';

  return `
    <section class="surface-card graveyard-strip" aria-label="Series Progress and Fearless Graveyard">
      <div class="graveyard-top">
        <div class="graveyard-status">
          <span class="tag-chip badge-blue mono-num">GAME ${state.currentGame}/${maxGames}</span>
          <span class="tag-chip tag-neutral mono-num">${state.format} · ${state.fearlessMode}</span>
          <span class="series-score mono-num">Series Score: <strong>${ourWins}</strong> – <strong>${oppWins}</strong></span>
        </div>
        <span class="tag-chip ${allLocked.size >= 30 ? 'badge-red' : allLocked.size > 0 ? 'badge-amber' : 'tag-neutral'} mono-num">
          ${lockModeLabel}
        </span>
      </div>

      ${
        state.completedGames.length > 0
          ? `
        <div class="completed-games-row">
          ${state.completedGames
            .map((g) => {
              const blueMonos = Object.values(g.bluePicks)
                .map((id) => getChampionById(id)?.monogram ?? id)
                .join('·');
              const redMonos = Object.values(g.redPicks)
                .map((id) => getChampionById(id)?.monogram ?? id)
                .join('·');
              return `
                <div class="completed-game-chip" title="${escapeHtml(g.keyTakeaway)}">
                  <div class="cg-head mono-num">
                    <span>G${g.gameNumber}</span>
                    <span class="${g.winner === 'OUR_TEAM' ? 'text-emerald' : 'text-red'}">${g.winner === 'OUR_TEAM' ? 'OUR WIN' : 'OPP WIN'}</span>
                  </div>
                  <div class="cg-picks mono-num">
                    <span class="text-blue">${escapeHtml(blueMonos)}</span>
                    <span class="muted-sep">/</span>
                    <span class="text-red">${escapeHtml(redMonos)}</span>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      `
          : ''
      }

      ${
        lockedIds.length > 0
          ? `
        <div class="graveyard-locks">
          ${lockedIds
            .map((id) => {
              const champ = getChampionById(id);
              const label = champ ? `${champ.monogram} ${champ.name}` : id;
              return `<span class="lock-badge mono-num">${escapeHtml(label)}</span>`;
            })
            .join('')}
        </div>
      `
          : `<p class="graveyard-empty">No champions are Fearless-locked yet. Completed game picks automatically populate this graveyard across the series.</p>`
      }
    </section>
  `;
}

export function renderDraftLabView(
  container: HTMLElement,
  state: SeriesDraftState,
  dataset: TeamScoutingDataset,
  report: MacroScoutingReport,
  weights: RecommendationWeights,
  uiState: DraftLabUiState,
  callbacks: DraftLabCallbacks
): void {
  const activeStep = state.steps[state.currentStepIndex] ?? null;
  const maxGames = state.format === 'BO3' ? 3 : 5;
  const isDraftComplete = state.currentStepIndex >= state.steps.length;
  const isSeriesComplete = state.completedGames.length >= maxGames;

  const blueTeamName =
    state.ourSide === 'BLUE' ? dataset.ourTeamName : dataset.opponentName;
  const redTeamName =
    state.ourSide === 'RED' ? dataset.ourTeamName : dataset.opponentName;

  const turnLabel = activeStep
    ? `Step ${activeStep.index + 1}/20 · ${activeStep.phase} · ${activeStep.side} ${activeStep.actionType} (${activeStep.side === state.ourSide ? 'Our Turn' : 'Opponent Turn'})`
    : 'Draft Complete (20/20)';

  const turnBadgeCls = activeStep
    ? activeStep.side === 'BLUE'
      ? 'badge-blue'
      : 'badge-red'
    : 'badge-emerald';

  const { html: gridHtml, summaryText } = renderChampionGridContent(
    state,
    report,
    uiState
  );
  const recsHtml = renderRecommendationsListHtml(state, dataset, report, weights);

  const sliderConfigs: Array<{
    id: string;
    key: keyof RecommendationWeights;
    label: string;
  }> = [
    { id: 'slider-weight-meta', key: 'meta', label: 'Meta' },
    { id: 'slider-weight-synergy', key: 'synergy', label: 'Synergy' },
    { id: 'slider-weight-counter', key: 'counter', label: 'Counter' },
    { id: 'slider-weight-macro', key: 'macroFit', label: 'Macro Fit' },
    { id: 'slider-weight-pinch', key: 'poolPinch', label: 'Pool Pinch' },
    { id: 'slider-weight-conservation', key: 'conservation', label: 'Conserve' },
  ];

  container.innerHTML = `
    <div class="draft-lab-layout">
      ${renderFearlessGraveyard(state)}

      <!-- Action Toolbar -->
      <section class="surface-card draft-toolbar" aria-label="Draft Sequence Controls">
        <div class="toolbar-turn">
          <span id="draft-turn-indicator" class="tag-chip ${turnBadgeCls} mono-num">${escapeHtml(turnLabel)}</span>
          ${
            uiState.lastBotMessage
              ? `<span class="bot-toast mono-num">${escapeHtml(uiState.lastBotMessage)}</span>`
              : ''
          }
        </div>

        <div class="toolbar-actions">
          <label class="checkbox-label" for="toggle-sparring-bot">
            <input
              id="toggle-sparring-bot"
              type="checkbox"
              ${uiState.sparringBotEnabled ? 'checked' : ''}
            />
            <span>Auto-Opponent Sparring Bot</span>
          </label>

          <button
            type="button"
            id="btn-bot-step"
            class="btn-secondary"
            ${isDraftComplete ? 'disabled' : ''}
          >
            Auto-Fill Step
          </button>
          <button
            type="button"
            id="btn-undo-step"
            class="btn-secondary"
            ${state.currentStepIndex === 0 ? 'disabled' : ''}
          >
            Undo
          </button>
          <button type="button" id="btn-reset-game" class="btn-secondary">
            Reset Game
          </button>

          ${
            isDraftComplete && !isSeriesComplete
              ? `
                <button type="button" id="btn-complete-our-win" class="btn-primary">
                  Commit Game &amp; Advance (Our Win)
                </button>
                <button type="button" id="btn-complete-opp-win" class="btn-danger">
                  Commit Game &amp; Advance (Opp Win)
                </button>
              `
              : isSeriesComplete
                ? `<span class="tag-chip badge-emerald mono-num">SERIES RECORDED (${state.completedGames.length}/${maxGames} GAMES)</span>`
                : ''
          }
        </div>
      </section>

      <!-- 3-Column Draft Workbench -->
      <div class="draft-workbench">
        <!-- Left: Blue Side Board -->
        <div class="draft-col-left">
          ${renderSideBoard('BLUE', state, blueTeamName)}
        </div>

        <!-- Center: Champion Pool Selector -->
        <section class="surface-card pool-selector" aria-label="Champion Pool Selector">
          <div class="pool-header">
            <div>
              <h2 class="panel-title">Champion Pool (65)</h2>
              <p id="pool-availability-summary" class="panel-subtitle mono-num">${escapeHtml(summaryText)}</p>
            </div>
            <label class="checkbox-label" for="toggle-hide-unavailable">
              <input
                id="toggle-hide-unavailable"
                type="checkbox"
                ${uiState.hideUnavailable ? 'checked' : ''}
              />
              <span>Hide Unavailable</span>
            </label>
          </div>

          <div class="pool-controls">
            <div class="role-filter-group" role="group" aria-label="Filter champions by role">
              <button type="button" id="filter-role-ALL" class="seg-btn${uiState.roleFilter === 'ALL' ? ' is-active' : ''}">ALL</button>
              ${ALL_ROLES.map(
                (role) => `
                <button type="button" id="filter-role-${role}" class="seg-btn${uiState.roleFilter === role ? ' is-active' : ''}">
                  ${renderRoleIcon(role, 12)} <span>${role}</span>
                </button>
              `
              ).join('')}
            </div>

            <div class="search-field-wrap">
              <label for="input-champion-search" class="sr-only">Search champions</label>
              <input
                id="input-champion-search"
                type="search"
                class="text-input"
                placeholder="Search champion, monogram, role or archetype..."
                aria-label="Search champions"
                value="${escapeHtml(uiState.searchQuery)}"
              />
            </div>
          </div>

          <div id="champion-grid" class="champion-grid">
            ${gridHtml}
          </div>
        </section>

        <!-- Right: Red Side Board + 2-Ply Minimax Advisor -->
        <div class="draft-col-right">
          ${renderSideBoard('RED', state, redTeamName)}

          <section class="surface-card advisor-panel" aria-label="2-Ply Minimax Draft Advisor">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">2-Ply Minimax Advisor</h2>
                <p class="panel-subtitle">Top 6 recommendations with worst-case enemy reply lookahead</p>
              </div>
              <span class="tag-chip tag-neutral mono-num">${activeStep ? `${activeStep.side} ${activeStep.actionType}` : 'DONE'}</span>
            </div>

            <div id="advisor-recs-list" class="advisor-recs-list">
              ${recsHtml}
            </div>

            <div class="weights-box">
              <div class="weights-head">
                <span class="weights-title">Coach Priority Weights</span>
                <button type="button" id="btn-reset-weights" class="btn-ghost">Reset Weights</button>
              </div>
              <div class="sliders-grid">
                ${sliderConfigs
                  .map(
                    (cfg) => `
                  <div class="slider-row">
                    <label for="${cfg.id}" class="slider-label">${cfg.label}</label>
                    <input
                      id="${cfg.id}"
                      type="range"
                      min="0"
                      max="1"
                      step="0.02"
                      value="${weights[cfg.key].toFixed(2)}"
                      aria-label="${cfg.label} priority weight"
                    />
                    <span id="${cfg.id}-val" class="slider-val mono-num">${weights[cfg.key].toFixed(2)}</span>
                  </div>
                `
                  )
                  .join('')}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  `;

  // Wire toolbar buttons
  container.querySelector('#toggle-sparring-bot')?.addEventListener('change', (e) => {
    const checked = (e.target as HTMLInputElement).checked;
    callbacks.onToggleSparringBot(checked);
  });
  container.querySelector('#btn-bot-step')?.addEventListener('click', () => {
    callbacks.onBotStep();
  });
  container.querySelector('#btn-undo-step')?.addEventListener('click', () => {
    callbacks.onUndoStep();
  });
  container.querySelector('#btn-reset-game')?.addEventListener('click', () => {
    callbacks.onResetGame();
  });
  container.querySelector('#btn-complete-our-win')?.addEventListener('click', () => {
    callbacks.onCompleteGame('OUR_TEAM');
  });
  container.querySelector('#btn-complete-opp-win')?.addEventListener('click', () => {
    callbacks.onCompleteGame('OPPONENT');
  });

  // Wire role filters
  const bindGridRefresh = () => {
    const gridEl = container.querySelector<HTMLElement>('#champion-grid');
    const summaryEl = container.querySelector<HTMLElement>('#pool-availability-summary');
    const updated = renderChampionGridContent(state, report, uiState);
    if (gridEl) gridEl.innerHTML = updated.html;
    if (summaryEl) summaryEl.textContent = updated.summaryText;
    wireChampionTileClicks();
  };

  const wireChampionTileClicks = () => {
    container.querySelectorAll<HTMLButtonElement>('.champ-tile').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.championId;
        if (id && !btn.disabled) {
          callbacks.onApplyChampion(id);
        }
      });
    });
  };

  wireChampionTileClicks();

  const wireRecLockClicks = () => {
    container.querySelectorAll<HTMLButtonElement>('.btn-rec-lock').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.recChampId;
        if (id) callbacks.onApplyChampion(id);
      });
    });
  };
  wireRecLockClicks();

  const roles: RoleFilter[] = ['ALL', ...ALL_ROLES];
  roles.forEach((role) => {
    container.querySelector(`#filter-role-${role}`)?.addEventListener('click', () => {
      uiState.roleFilter = role;
      callbacks.onRoleFilterChange(role);
      roles.forEach((r) => {
        container
          .querySelector(`#filter-role-${r}`)
          ?.classList.toggle('is-active', r === role);
      });
      bindGridRefresh();
    });
  });

  container.querySelector('#toggle-hide-unavailable')?.addEventListener('change', (e) => {
    const checked = (e.target as HTMLInputElement).checked;
    uiState.hideUnavailable = checked;
    callbacks.onToggleHideUnavailable(checked);
    bindGridRefresh();
  });

  container.querySelector('#input-champion-search')?.addEventListener('input', (e) => {
    const val = (e.target as HTMLInputElement).value;
    uiState.searchQuery = val;
    callbacks.onSearchChange(val);
    bindGridRefresh();
  });

  // Wire weight sliders without detaching the slider node mid-drag
  sliderConfigs.forEach((cfg) => {
    const slider = container.querySelector<HTMLInputElement>(`#${cfg.id}`);
    const valEl = container.querySelector<HTMLElement>(`#${cfg.id}-val`);
    slider?.addEventListener('input', () => {
      const num = Number(slider.value);
      weights[cfg.key] = num;
      if (valEl) valEl.textContent = num.toFixed(2);
      callbacks.onWeightChange(cfg.key, num);
      const recsList = container.querySelector<HTMLElement>('#advisor-recs-list');
      if (recsList) {
        recsList.innerHTML = renderRecommendationsListHtml(
          state,
          dataset,
          report,
          weights
        );
        wireRecLockClicks();
      }
    });
  });

  container.querySelector('#btn-reset-weights')?.addEventListener('click', () => {
    callbacks.onResetWeights();
  });
}
