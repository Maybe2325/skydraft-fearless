import {
  computeSeriesPoolMatrix,
  getChampionById,
  type PlayerPoolProfile,
  type SeriesDraftState,
  type SeriesPoolMatrix,
  type TeamScoutingDataset,
} from '../engine/index.ts';
import { escapeHtml, renderRoleIcon } from './roleIcons.ts';

function renderMatrixCard(
  matrix: SeriesPoolMatrix,
  roster: readonly PlayerPoolProfile[],
  currentGame: number,
  subtitle: string
): string {
  const cliffSummary = matrix.roles
    .map((role) => {
      const cliffGame = matrix.firstCliffGameByRole[role];
      const cls =
        cliffGame === null
          ? 'badge-emerald'
          : cliffGame <= currentGame
            ? 'badge-red'
            : 'badge-amber';
      const label =
        cliffGame === null ? `${role}: Healthy` : `${role}: Cliff G${cliffGame}`;
      return `<span class="tag-chip ${cls} mono-num">${label}</span>`;
    })
    .join('');

  return `
    <section class="surface-card matrix-card" aria-label="${escapeHtml(matrix.teamLabel)} Pool Matrix">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">${escapeHtml(matrix.teamLabel)} — Series Pool Cliff Matrix</h2>
          <p class="panel-subtitle">${escapeHtml(subtitle)}</p>
        </div>
        <span class="tag-chip tag-neutral mono-num">${matrix.format} · ${matrix.fearlessMode}</span>
      </div>

      <div class="cliff-summary-strip">
        ${cliffSummary}
      </div>

      <div class="table-scroll">
        <table class="data-table matrix-table">
          <thead>
            <tr>
              <th>Role / Player</th>
              ${matrix.games
                .map(
                  (g) => `
                <th class="matrix-game-col${g === currentGame ? ' is-current-game' : ''}">
                  <span class="mono-num">Game ${g}</span>
                  ${g === currentGame ? '<span class="active-game-pill mono-num">ACTIVE</span>' : ''}
                </th>
              `
                )
                .join('')}
            </tr>
          </thead>
          <tbody>
            ${matrix.roles
              .map((role) => {
                const player = roster.find((p) => p.role === role);
                return `
                  <tr>
                    <td>
                      <div class="player-cell">
                        <span class="role-cell">${renderRoleIcon(role)} <strong>${role}</strong></span>
                        <span class="player-style">${escapeHtml(player?.playerName ?? role)}</span>
                      </div>
                    </td>
                    ${matrix.games
                      .map((gameNumber) => {
                        const cell = matrix.cells.find(
                          (c) => c.role === role && c.gameNumber === gameNumber
                        );
                        if (!cell) return '<td>—</td>';

                        const riskCls =
                          cell.cliffRisk === 'CRITICAL'
                            ? 'cell-critical'
                            : cell.cliffRisk === 'MODERATE'
                              ? 'cell-moderate'
                              : 'cell-low';
                        const badgeCls =
                          cell.cliffRisk === 'CRITICAL'
                            ? 'badge-red'
                            : cell.cliffRisk === 'MODERATE'
                              ? 'badge-amber'
                              : 'badge-emerald';

                        const monograms = cell.remainingComfortIds.map((id) => {
                          const c = getChampionById(id);
                          return `<span class="matrix-mono mono-num" title="${escapeHtml(c?.name ?? id)}">${escapeHtml(c?.monogram ?? id.slice(0, 3).toUpperCase())}</span>`;
                        });

                        return `
                          <td class="matrix-cell ${riskCls}${gameNumber === currentGame ? ' is-current-game' : ''}">
                            <div class="matrix-cell-top">
                              <span class="matrix-count mono-num"><strong>${cell.remainingComfortSOrA}</strong>/${cell.totalComfortSOrA}</span>
                              <span class="tag-chip ${badgeCls} mono-num">${cell.cliffRisk}</span>
                            </div>
                            <div class="matrix-monos">
                              ${
                                monograms.length > 0
                                  ? monograms.join('')
                                  : '<span class="matrix-exhausted mono-num">Pool Exhausted</span>'
                              }
                            </div>
                          </td>
                        `;
                      })
                      .join('')}
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

export function renderPoolMatrixView(
  container: HTMLElement,
  state: SeriesDraftState,
  dataset: TeamScoutingDataset
): void {
  const oppMatrix = computeSeriesPoolMatrix(state, dataset, 'OPPONENT');
  const ourMatrix = computeSeriesPoolMatrix(state, dataset, 'OUR_TEAM');

  container.innerHTML = `
    <div class="matrix-layout">
      <section class="surface-card matrix-overview" aria-label="Fearless Pool Cliff Overview">
        <div>
          <h2 class="section-heading">Multi-Game Pool Cliff &amp; Conservation Matrix</h2>
          <p class="section-summary">
            Projects remaining S/A-tier and high-practice comfort champions across Games 1–${state.format === 'BO3' ? '3' : '5'} under <strong>${state.fearlessMode}</strong> Fearless rules, accounting for completed series locks and active draft picks/bans in Game ${state.currentGame}.
          </p>
        </div>
        <div class="matrix-legend">
          <span class="tag-chip badge-emerald mono-num">LOW (≥3 comfort)</span>
          <span class="tag-chip badge-amber mono-num">MODERATE (2 left)</span>
          <span class="tag-chip badge-red mono-num">CRITICAL (≤1 left)</span>
        </div>
      </section>

      ${renderMatrixCard(
        oppMatrix,
        dataset.opponentRoster,
        state.currentGame,
        'Identifies opponent roles approaching comfort exhaustion to prioritize early Pinch Bans & Steals.'
      )}

      ${renderMatrixCard(
        ourMatrix,
        dataset.ourRoster,
        state.currentGame,
        'Guards our own roster against premature S-tier ace depletion before Game 4 & Game 5 deciders.'
      )}
    </div>
  `;
}
