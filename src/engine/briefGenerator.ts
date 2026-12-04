import {
  computeSeriesPoolMatrix,
  getAllFearlessLockedChampions,
  getUnavailableChampionsForCurrentStep,
} from './fearlessEngine.ts';
import { JUNGLE_PATH_LABELS } from './scoutingEngine.ts';
import type {
  CandidateRecommendation,
  CoachBrief,
  MacroScoutingReport,
  SeriesDraftState,
  TeamScoutingDataset,
} from '../types/domain.ts';

function pct(val: number): string {
  return `${Math.round(val * 100)}%`;
}

export function generateCoachBrief(
  dataset: TeamScoutingDataset,
  report: MacroScoutingReport,
  state: SeriesDraftState,
  topRecs: CandidateRecommendation[]
): CoachBrief {
  const lockedSet = getAllFearlessLockedChampions(state);
  const { currentBans, currentPicks } = getUnavailableChampionsForCurrentStep(state);
  const matrix = computeSeriesPoolMatrix(state, dataset, 'OPPONENT');

  const title = `SkyDraft Tactical Brief — ${dataset.ourTeamName} vs ${dataset.opponentName} (Game ${state.currentGame} ${state.format} · ${state.fearlessMode} Fearless)`;

  const sortedFvi = [...report.fearlessVulnerability].sort(
    (a, b) => a.pinchPriorityRank - b.pinchPriorityRank
  );
  const sortedRoles = [...report.roleTelemetry].sort(
    (a, b) => a.priorityRank - b.priorityRank
  );

  const top1Fvi = sortedFvi[0];
  const top2Fvi = sortedFvi[1];
  const strongRoles = sortedRoles
    .filter((r) => r.resourceShareLabel === 'STRONG_SIDE')
    .map((r) => `${r.role} (${r.avgGd14 >= 0 ? '+' : ''}${r.avgGd14} GD@14)`);

  const executiveBullets: string[] = [
    `Jungle Pathing (${report.junglePathing.predictabilityLabel.replace(/_/g, ' ')}): ${JUNGLE_PATH_LABELS[report.junglePathing.dominantPattern]} (Shannon Entropy ${report.junglePathing.entropyBits} bits, normalized ${report.junglePathing.normalizedEntropy}).`,
    `Objective Profile (${report.sampleSize}g sample): ${report.objectives.voidgrubAvg}/6 Voidgrub avg (${pct(report.objectives.voidgrubHighPriorityRate)} >=4 Grubs), ${pct(report.objectives.firstDragonRate)} First Dragon, ${report.objectives.heraldPlatesAvg} avg Herald plates, ${report.objectives.baronSetupLeadAvgSec}s Baron setup lead, ${pct(report.objectives.crossMapTradeRate)} cross-map trade rate.`,
    `Side Splits & Lane Priority: Blue ${pct(report.sideSplits.blueWinRate)} (${report.sideSplits.blueWins}/${report.sideSplits.blueGames}) vs Red ${pct(report.sideSplits.redWinRate)} (${report.sideSplits.redWins}/${report.sideSplits.redGames}); Strong-side focus on ${strongRoles.length > 0 ? strongRoles.join(', ') : sortedRoles.slice(0, 2).map((r) => r.role).join(', ')}.`,
    `Fearless Pinch Targets (${lockedSet.size} series locks active): #1 ${top1Fvi.role} ${top1Fvi.playerName} (FVI ${top1Fvi.fviScore}/100, ${pct(top1Fvi.baselineWinRate)} -> ${pct(top1Fvi.postPinchWinRate)} post-pinch, ${top1Fvi.remainingComfortCount} comfort left); #2 ${top2Fvi.role} ${top2Fvi.playerName} (FVI ${top2Fvi.fviScore}/100).`,
  ];

  // Priority Bans
  const banRecs = topRecs
    .filter((r) => r.actionType === 'BAN')
    .map(
      (r) =>
        `${r.championName} (${r.targetRole} · Minimax ${r.minimaxScore.toFixed(1)} · ${r.reasons[0] ?? 'High-priority ban'})`
    );

  const fviBanCandidates = sortedFvi
    .slice(0, 3)
    .flatMap((player) =>
      player.topPinchTargets
        .filter((t) => !t.isLocked)
        .slice(0, 2)
        .map(
          (t) =>
            `${t.championName} (${player.role} ${player.playerName} · FVI ${player.fviScore} · ${t.games}g ${pct(t.winRate)} WR)`
        )
    );

  const priorityBans = Array.from(new Set([...banRecs, ...fviBanCandidates])).slice(0, 5);

  // Priority Picks
  const pickRecs = topRecs
    .filter((r) => r.actionType === 'PICK')
    .map(
      (r) =>
        `${r.championName} (${r.targetRole} · Minimax ${r.minimaxScore.toFixed(1)} · ${r.expectedWinDeltaPct >= 0 ? '+' : ''}${r.expectedWinDeltaPct}% WinΔ · ${r.reasons[0] ?? 'Optimal fit'})`
    );

  const macroPicks =
    pickRecs.length > 0
      ? pickRecs
      : [
          `Target ${report.draftMacroDirectives.targetEarlyObjective.replace(/_/g, ' ')} priority in ${report.draftMacroDirectives.preferEarlyLanePrioRoles.join('/')}`,
          `Favor ${report.draftMacroDirectives.preferArchetypes.join(' / ')} compositions against opponent ${report.draftMacroDirectives.denyArchetypes.join(' / ')} tendencies`,
        ];
  const priorityPicks = macroPicks.slice(0, 5);

  // Game-by-game pinch plan
  const gameByGamePinchPlan = matrix.games.map((gameNum) => {
    const cellsForGame = matrix.cells.filter((c) => c.gameNumber === gameNum);
    const criticalRoles = cellsForGame
      .filter((c) => c.cliffRisk === 'CRITICAL')
      .map((c) => `${c.role} (${c.remainingComfortSOrA}/${c.totalComfortSOrA})`);
    const moderateRoles = cellsForGame
      .filter((c) => c.cliffRisk === 'MODERATE')
      .map((c) => `${c.role} (${c.remainingComfortSOrA}/${c.totalComfortSOrA})`);

    const status =
      gameNum < state.currentGame
        ? 'Completed'
        : gameNum === state.currentGame
          ? 'Active'
          : 'Projected';

    const alerts = [
      criticalRoles.length > 0 ? `CRITICAL cliff: ${criticalRoles.join(', ')}` : '',
      moderateRoles.length > 0 ? `Moderate pinch: ${moderateRoles.join(', ')}` : '',
    ]
      .filter(Boolean)
      .join(' | ');

    return `Game ${gameNum} [${status}]: ${alerts || 'Opponent comfort depth healthy (>=3 picks across roles)'}`;
  });

  const stepStatus =
    state.currentStepIndex < state.steps.length
      ? `Step ${state.currentStepIndex + 1}/20 (${state.steps[state.currentStepIndex].label})`
      : 'Draft Complete (20/20)';

  const markdownLines: string[] = [
    `# ${title}`,
    '',
    `**Series Context:** ${state.format} (${state.fearlessMode} Fearless) | **Our Side:** ${state.ourSide} | **Status:** ${stepStatus} | **Active Locks:** ${lockedSet.size} Fearless, ${currentBans.size} Current Bans, ${currentPicks.size} Current Picks`,
    `**Scouted Identity:** ${dataset.macroIdentityTag} (${dataset.region})`,
    '',
    '## Executive Scouting Summary',
    ...executiveBullets.map((b) => `- ${b}`),
    '',
    '## Role @14m Priority & Fearless Vulnerability',
    '| Role | Player | @14m GD | Priority Rank | FVI (0-100) | Baseline -> Post-Pinch WR | Remaining Comfort |',
    '| --- | --- | ---: | ---: | ---: | --- | ---: |',
    ...sortedFvi.map((f) => {
      const roleStat = report.roleTelemetry.find((r) => r.role === f.role);
      const gd = roleStat ? `${roleStat.avgGd14 >= 0 ? '+' : ''}${roleStat.avgGd14}` : '0';
      const prio = roleStat ? `#${roleStat.priorityRank} (${roleStat.resourceShareLabel})` : '-';
      return `| ${f.role} | ${f.playerName} | ${gd} | ${prio} | **${f.fviScore}** | ${pct(f.baselineWinRate)} -> ${pct(f.postPinchWinRate)} | ${f.remainingComfortCount}/${f.totalComfortCount} |`;
    }),
    '',
    '## Priority Bans',
    ...priorityBans.map((b) => `- ${b}`),
    '',
    '## Priority Picks & Macro Directives',
    ...priorityPicks.map((p) => `- ${p}`),
    ...report.draftMacroDirectives.macroSummaryNotes.map((n) => `- ${n}`),
    '',
    '## Multi-Game Fearless Pinch Roadmap',
    ...gameByGamePinchPlan.map((line) => `- ${line}`),
  ];

  return {
    title,
    markdown: markdownLines.join('\n'),
    executiveBullets,
    priorityBans,
    priorityPicks,
    gameByGamePinchPlan,
  };
}
