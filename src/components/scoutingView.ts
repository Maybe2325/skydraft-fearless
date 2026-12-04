import {
  JUNGLE_PATH_LABELS,
  getChampionById,
  type MacroScoutingReport,
  type MapSpatialEvent,
  type PredictabilityLabel,
  type TeamScoutingDataset,
} from '../engine/index.ts';
import {
  renderEventReadoutHtml,
  renderRiftMapPanel,
  type RiftPhaseFilter,
} from './riftMapSvg.ts';
import {
  escapeHtml,
  formatArchetypeLabel,
  formatSigned,
  formatTimeSec,
  renderRoleIcon,
} from './roleIcons.ts';

export interface ScoutingViewCallbacks {
  onPhaseChange: (phase: RiftPhaseFilter) => void;
  onSelectEvent: (eventId: string) => void;
  onJumpToDraft: () => void;
}

function pct(val: number): string {
  return `${Math.round(val * 100)}%`;
}

function formatPredictability(label: PredictabilityLabel): {
  text: string;
  cls: string;
} {
  switch (label) {
    case 'HIGHLY_PREDICTABLE':
      return { text: 'HIGHLY PREDICTABLE', cls: 'badge-emerald' };
    case 'STRUCTURED':
      return { text: 'STRUCTURED', cls: 'badge-blue' };
    case 'ADAPTIVE':
      return { text: 'ADAPTIVE', cls: 'badge-amber' };
    case 'CHAOTIC':
      return { text: 'CHAOTIC', cls: 'badge-red' };
  }
}

function formatObjectiveDirective(
  target: MacroScoutingReport['draftMacroDirectives']['targetEarlyObjective']
): string {
  if (target === 'VOIDGRUBS_TOP') return 'Contest 6:00 Voidgrubs (Top-River)';
  if (target === 'DRAGON_BOT') return 'Anchor 5:30 First Dragon (Bot-River)';
  return 'Balanced Cross-Map Objective Control';
}

export function renderScoutingView(
  container: HTMLElement,
  dataset: TeamScoutingDataset,
  report: MacroScoutingReport,
  activePhase: RiftPhaseFilter,
  selectedEventId: string | null,
  callbacks: ScoutingViewCallbacks
): void {
  const { html: mapHtml, visibleEvents } = renderRiftMapPanel(
    report,
    activePhase,
    selectedEventId
  );

  const pred = formatPredictability(report.junglePathing.predictabilityLabel);
  const directives = report.draftMacroDirectives;

  const sortedRoles = [...report.roleTelemetry].sort(
    (a, b) => a.priorityRank - b.priorityRank
  );
  const sortedFvi = [...report.fearlessVulnerability].sort(
    (a, b) => a.pinchPriorityRank - b.pinchPriorityRank
  );

  container.innerHTML = `
    <div class="scouting-layout">
      <!-- Opponent Macro Identity & Directives Strip -->
      <section class="surface-card directives-banner" aria-label="Opponent Macro Identity and Draft Directives">
        <div class="directives-head">
          <div class="directives-title-group">
            <div class="meta-kicker">
              <span class="tag-chip badge-blue">${escapeHtml(dataset.region)}</span>
              <span class="tag-chip tag-neutral mono-num">${report.sampleSize} GAMES SCOUTED</span>
              <span class="tag-chip ${report.unavailableCount > 0 ? 'badge-amber' : 'tag-neutral'} mono-num">${report.unavailableCount} ACTIVE DRAFT LOCKS</span>
            </div>
            <h2 class="section-heading">
              ${escapeHtml(dataset.opponentName)} <span class="muted-code">(${escapeHtml(dataset.opponentShort)})</span> — ${escapeHtml(dataset.macroIdentityTag)}
            </h2>
            <p class="section-summary">${escapeHtml(dataset.summary)}</p>
          </div>
          <div class="directives-cta">
            <button type="button" id="btn-jump-to-draft" class="btn-primary">
              Open in Fearless Draft Lab →
            </button>
          </div>
        </div>

        <div class="directives-grid">
          <div class="directive-cell">
            <span class="directive-label">Early Objective Directive</span>
            <span class="directive-value">${escapeHtml(formatObjectiveDirective(directives.targetEarlyObjective))}</span>
          </div>
          <div class="directive-cell">
            <span class="directive-label">Punish Opening Path</span>
            <span class="directive-value">${escapeHtml(JUNGLE_PATH_LABELS[directives.punishJunglePath])}</span>
          </div>
          <div class="directive-cell">
            <span class="directive-label">Early Lane Prio Focus</span>
            <span class="directive-value mono-num">${directives.preferEarlyLanePrioRoles.join(' · ')}</span>
          </div>
          <div class="directive-cell">
            <span class="directive-label">Target vs. Deny Archetypes</span>
            <span class="directive-value">
              <span class="text-emerald">${directives.preferArchetypes.map(formatArchetypeLabel).join(', ')}</span>
              <span class="muted-sep">vs</span>
              <span class="text-red">${directives.denyArchetypes.map(formatArchetypeLabel).join(', ')}</span>
            </span>
          </div>
        </div>

        <ul class="directive-notes">
          ${directives.macroSummaryNotes.map((n) => `<li>${escapeHtml(n)}</li>`).join('')}
        </ul>
      </section>

      <!-- 2-Column Analytical Split: Left SVG Map | Right Entropy + Objectives -->
      <div class="scouting-split">
        ${mapHtml}

        <div class="scouting-metrics-col">
          <!-- Jungle Pathing Shannon Entropy -->
          <section class="surface-card" aria-label="Jungle Pathing Shannon Entropy">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">Jungle Pathing Shannon Entropy</h2>
                <p class="panel-subtitle">Opening clear unpredictability across ${report.sampleSize} scouted games</p>
              </div>
              <span class="tag-chip ${pred.cls}">${pred.text}</span>
            </div>

            <div class="entropy-kpis">
              <div class="kpi-block">
                <span class="kpi-label">Shannon Entropy (H)</span>
                <span class="kpi-val mono-num">${report.junglePathing.entropyBits.toFixed(3)} <small>bits</small></span>
              </div>
              <div class="kpi-block">
                <span class="kpi-label">Normalized (H / H<sub>max</sub>)</span>
                <span class="kpi-val mono-num">${report.junglePathing.normalizedEntropy.toFixed(3)} <small>/ ${report.junglePathing.maxEntropyBits.toFixed(2)} max</small></span>
              </div>
              <div class="kpi-block">
                <span class="kpi-label">Dominant Pattern</span>
                <span class="kpi-val-sm">${escapeHtml(JUNGLE_PATH_LABELS[report.junglePathing.dominantPattern])}</span>
              </div>
            </div>

            <div class="path-bars">
              ${report.junglePathing.frequencies
                .map(
                  (freq) => `
                  <div class="path-row">
                    <div class="path-row-top">
                      <span class="path-label">${escapeHtml(freq.label)}</span>
                      <span class="path-stats mono-num">${freq.count}g · ${pct(freq.share)} · ${pct(freq.winRate)} WR</span>
                    </div>
                    <div class="meter-track">
                      <div class="meter-fill fill-blue" style="width: ${Math.round(freq.share * 100)}%"></div>
                    </div>
                  </div>
                `
                )
                .join('')}
            </div>
          </section>

          <!-- Objective Trade Matrix & Side Split Winrates -->
          <section class="surface-card" aria-label="Objective Trade Matrix and Side Splits">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">Objective Trade Matrix &amp; Side Splits</h2>
                <p class="panel-subtitle">6:00 Voidgrubs vs 5:30 First Dragon &amp; Baron vision discipline</p>
              </div>
              <span class="tag-chip tag-neutral mono-num">Overall ${pct(report.sideSplits.overallWinRate)} WR</span>
            </div>

            <div class="side-split-bar">
              <div class="side-split-item">
                <div class="side-split-top">
                  <span class="text-blue">Blue Side</span>
                  <span class="mono-num">${pct(report.sideSplits.blueWinRate)} (${report.sideSplits.blueWins}/${report.sideSplits.blueGames})</span>
                </div>
                <div class="meter-track">
                  <div class="meter-fill fill-blue" style="width: ${Math.round(report.sideSplits.blueWinRate * 100)}%"></div>
                </div>
              </div>
              <div class="side-split-item">
                <div class="side-split-top">
                  <span class="text-red">Red Side</span>
                  <span class="mono-num">${pct(report.sideSplits.redWinRate)} (${report.sideSplits.redWins}/${report.sideSplits.redGames})</span>
                </div>
                <div class="meter-track">
                  <div class="meter-fill fill-red" style="width: ${Math.round(report.sideSplits.redWinRate * 100)}%"></div>
                </div>
              </div>
            </div>

            <div class="obj-matrix-grid">
              <div class="obj-metric">
                <span class="obj-label">Voidgrub Avg / 6</span>
                <span class="obj-value mono-num">${report.objectives.voidgrubAvg.toFixed(1)}</span>
                <span class="obj-sub mono-num">${pct(report.objectives.voidgrubHighPriorityRate)} ≥4 Grubs</span>
              </div>
              <div class="obj-metric">
                <span class="obj-label">First Dragon Rate</span>
                <span class="obj-value mono-num">${pct(report.objectives.firstDragonRate)}</span>
                <span class="obj-sub mono-num">Avg Time ${formatTimeSec(report.objectives.firstDragonAvgTimeSec)}</span>
              </div>
              <div class="obj-metric">
                <span class="obj-label">Rift Herald Rate</span>
                <span class="obj-value mono-num">${pct(report.objectives.heraldRate)}</span>
                <span class="obj-sub mono-num">${report.objectives.heraldPlatesAvg.toFixed(1)} avg plates</span>
              </div>
              <div class="obj-metric">
                <span class="obj-label">Baron Setup Lead</span>
                <span class="obj-value mono-num">${report.objectives.baronSetupLeadAvgSec.toFixed(0)}s</span>
                <span class="obj-sub mono-num">${pct(report.objectives.crossMapTradeRate)} cross-map trade</span>
              </div>
            </div>
          </section>
        </div>
      </div>

      <!-- @14m Role Priority Vector Table -->
      <section class="surface-card" aria-label="14-Minute Role Priority Vectors">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">@14m Role Priority Vectors</h2>
            <p class="panel-subtitle">Aggregated early-game gold, XP, CS deltas, roam activity &amp; resource allocation</p>
          </div>
          <span class="tag-chip tag-neutral">Sorted by Priority Rank</span>
        </div>

        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Role</th>
                <th>Allocation</th>
                <th class="num-col">GD@14</th>
                <th class="num-col">XPD@14</th>
                <th class="num-col">CSD@14</th>
                <th class="num-col">Roams</th>
                <th class="num-col">Solo Kill %</th>
                <th class="num-col">1st Tower %</th>
              </tr>
            </thead>
            <tbody>
              ${sortedRoles
                .map((row) => {
                  const shareCls =
                    row.resourceShareLabel === 'STRONG_SIDE'
                      ? 'badge-emerald'
                      : row.resourceShareLabel === 'WEAK_SIDE'
                        ? 'badge-amber'
                        : 'tag-neutral';
                  const gdCls = row.avgGd14 > 0 ? 'text-emerald' : row.avgGd14 < 0 ? 'text-red' : '';
                  const xpCls = row.avgXpd14 > 0 ? 'text-emerald' : row.avgXpd14 < 0 ? 'text-red' : '';
                  const csCls = row.avgCsd14 > 0 ? 'text-emerald' : row.avgCsd14 < 0 ? 'text-red' : '';
                  return `
                    <tr>
                      <td class="mono-num">#${row.priorityRank}</td>
                      <td>
                        <span class="role-cell">${renderRoleIcon(row.role)} <strong>${row.role}</strong></span>
                      </td>
                      <td>
                        <span class="tag-chip ${shareCls}">${row.resourceShareLabel.replace('_', ' ')}</span>
                      </td>
                      <td class="num-col mono-num ${gdCls}">${formatSigned(row.avgGd14, 1)}</td>
                      <td class="num-col mono-num ${xpCls}">${formatSigned(row.avgXpd14, 1)}</td>
                      <td class="num-col mono-num ${csCls}">${formatSigned(row.avgCsd14, 1)}</td>
                      <td class="num-col mono-num">${row.avgRoams.toFixed(2)}</td>
                      <td class="num-col mono-num">${pct(row.soloKillRate)}</td>
                      <td class="num-col mono-num">${pct(row.firstTowerParticipationRate)}</td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </section>

      <!-- Fearless Vulnerability Index (FVI) Pinch Table -->
      <section class="surface-card" aria-label="Fearless Vulnerability Index Pinch Table">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Fearless Vulnerability Index (FVI) Pinch Table</h2>
            <p class="panel-subtitle">Opponent roster pool-collapse sensitivity ranked by pinch priority (live locks reflected)</p>
          </div>
          <span class="tag-chip badge-amber">Active Locks: <span class="mono-num">${report.unavailableCount}</span></span>
        </div>

        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>Pinch</th>
                <th>Player</th>
                <th>FVI Score</th>
                <th>WR Drop (Base → Pinch)</th>
                <th>Comfort Remaining</th>
                <th>Top Pinch Targets</th>
              </tr>
            </thead>
            <tbody>
              ${sortedFvi
                .map((player) => {
                  const fviCls =
                    player.fviScore >= 70
                      ? 'badge-red'
                      : player.fviScore >= 52
                        ? 'badge-amber'
                        : 'badge-emerald';
                  const fviFillCls =
                    player.fviScore >= 70
                      ? 'fill-red'
                      : player.fviScore >= 52
                        ? 'fill-amber'
                        : 'fill-emerald';
                  const wrDelta = Math.round(
                    (player.postPinchWinRate - player.baselineWinRate) * 100
                  );

                  return `
                    <tr>
                      <td class="mono-num">#${player.pinchPriorityRank}</td>
                      <td>
                        <div class="player-cell">
                          <span class="role-cell">${renderRoleIcon(player.role)} <strong>${escapeHtml(player.playerName)}</strong> <span class="muted-code">${player.role}</span></span>
                          <span class="player-style">${escapeHtml(player.signatureStyle)}</span>
                        </div>
                      </td>
                      <td>
                        <div class="fvi-score-cell">
                          <span class="tag-chip ${fviCls} mono-num">${player.fviScore}/100</span>
                          <div class="meter-track meter-compact">
                            <div class="meter-fill ${fviFillCls}" style="width: ${player.fviScore}%"></div>
                          </div>
                        </div>
                      </td>
                      <td class="mono-num">
                        <span>${pct(player.baselineWinRate)} → <strong>${pct(player.postPinchWinRate)}</strong></span>
                        <span class="wr-drop-pill">${wrDelta}%</span>
                      </td>
                      <td class="mono-num">
                        <strong>${player.remainingComfortCount}/${player.totalComfortCount}</strong>
                        <span class="cliff-sub">Cliff after ${player.poolCliffAfterLocks} lock${player.poolCliffAfterLocks === 1 ? '' : 's'}</span>
                      </td>
                      <td>
                        <div class="pinch-targets-list">
                          ${player.topPinchTargets
                            .map((t) => {
                              const champ = getChampionById(t.championId);
                              const mono = champ?.monogram ?? t.championId.slice(0, 3).toUpperCase();
                              return `
                                <span
                                  class="pinch-target-chip${t.isLocked ? ' is-locked' : ''}"
                                  title="${escapeHtml(t.championName)}: ${t.games}g, ${pct(t.winRate)} WR${t.isLocked ? ' (LOCKED IN SERIES)' : ''}"
                                >
                                  <span class="mono-num">${escapeHtml(mono)}</span>
                                  <span>${escapeHtml(t.championName)}</span>
                                  <span class="mono-num muted-stat">${t.games}g ${pct(t.winRate)}</span>
                                  ${t.isLocked ? '<span class="lock-mark">LOCKED</span>' : ''}
                                </span>
                              `;
                            })
                            .join('')}
                        </div>
                      </td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;

  // Wire phase buttons
  container.querySelector('#btn-phase-all')?.addEventListener('click', () => {
    callbacks.onPhaseChange('ALL');
  });
  container.querySelector('#btn-phase-early')?.addEventListener('click', () => {
    callbacks.onPhaseChange('EARLY_0_6');
  });
  container.querySelector('#btn-phase-mid')?.addEventListener('click', () => {
    callbacks.onPhaseChange('MID_6_14');
  });
  container.querySelector('#btn-phase-late')?.addEventListener('click', () => {
    callbacks.onPhaseChange('LATE_14_PLUS');
  });
  container.querySelector('#btn-jump-to-draft')?.addEventListener('click', () => {
    callbacks.onJumpToDraft();
  });

  // Wire interactive Rift Map event hover/click without full re-render
  const eventMap = new Map<string, MapSpatialEvent>();
  for (const ev of visibleEvents) eventMap.set(ev.id, ev);

  const readoutEl = container.querySelector<HTMLElement>('#rift-event-readout');
  const eventNodes = container.querySelectorAll<SVGGElement>('.rift-event-hit');

  const activateEvent = (evId: string, persistSelection: boolean) => {
    const ev = eventMap.get(evId) ?? null;
    if (!ev) return;
    eventNodes.forEach((node) => {
      node.classList.toggle('is-selected', node.dataset.eventId === evId);
    });
    if (readoutEl) {
      readoutEl.innerHTML = renderEventReadoutHtml(ev);
    }
    if (persistSelection) {
      callbacks.onSelectEvent(evId);
    }
  };

  eventNodes.forEach((node) => {
    const evId = node.dataset.eventId;
    if (!evId) return;
    node.addEventListener('mouseenter', () => activateEvent(evId, false));
    node.addEventListener('focus', () => activateEvent(evId, false));
    node.addEventListener('click', () => activateEvent(evId, true));
    node.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        activateEvent(evId, true);
      }
    });
  });
}
