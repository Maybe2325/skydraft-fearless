import { getChampionById } from '../data/champions.ts';
import type {
  CompArchetype,
  DraftMacroDirectives,
  JunglePathEntropySummary,
  JunglePathFrequency,
  JunglePathPattern,
  MacroScoutingReport,
  MapPhase,
  MapSpatialEvent,
  ObjectiveRates,
  PlayerFearlessVulnerability,
  PredictabilityLabel,
  Role,
  RolePriorityTelemetry,
  SideWinRates,
  TeamScoutingDataset,
} from '../types/domain.ts';

const ALL_ROLES: readonly Role[] = ['TOP', 'JGL', 'MID', 'BOT', 'SUP'];

const ALL_JUNGLE_PATHS: readonly JunglePathPattern[] = [
  'BOT_TO_TOP_FULL',
  'TOP_TO_BOT_FULL',
  'RAPTOR_INVADE_MID',
  'THREE_CAMP_BOT_GANK',
  'THREE_CAMP_TOP_GANK',
  'VERTICAL_TOPSIDE',
];

export const JUNGLE_PATH_LABELS: Readonly<Record<JunglePathPattern, string>> = {
  BOT_TO_TOP_FULL: 'Bot-to-Top 6-Camp Full Clear',
  TOP_TO_BOT_FULL: 'Top-to-Bot 6-Camp Full Clear',
  RAPTOR_INVADE_MID: 'Raptor Start -> Mid / Buff Invade',
  THREE_CAMP_BOT_GANK: '3-Camp Quadrant -> Bot Dive Gank',
  THREE_CAMP_TOP_GANK: '3-Camp Quadrant -> Top Dive Gank',
  VERTICAL_TOPSIDE: 'Vertical Topside Split & Counter-Jungle',
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function roundTo(val: number, decimals = 3): number {
  const factor = 10 ** decimals;
  return Math.round(val * factor) / factor;
}

function computeJunglePathEntropy(dataset: TeamScoutingDataset): JunglePathEntropySummary {
  const games = dataset.games;
  const total = games.length;

  if (total === 0) {
    return {
      frequencies: [],
      dominantPattern: 'BOT_TO_TOP_FULL',
      entropyBits: 0,
      maxEntropyBits: 0,
      normalizedEntropy: 0,
      predictabilityLabel: 'HIGHLY_PREDICTABLE',
    };
  }

  const counts = new Map<JunglePathPattern, { count: number; wins: number }>();
  for (const game of games) {
    const prev = counts.get(game.junglePath) ?? { count: 0, wins: 0 };
    counts.set(game.junglePath, {
      count: prev.count + 1,
      wins: prev.wins + (game.win ? 1 : 0),
    });
  }

  const frequencies: JunglePathFrequency[] = [];
  for (const [pattern, stat] of counts.entries()) {
    frequencies.push({
      pattern,
      label: JUNGLE_PATH_LABELS[pattern],
      count: stat.count,
      share: roundTo(stat.count / total, 4),
      winRate: roundTo(stat.wins / stat.count, 4),
    });
  }

  frequencies.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return a.pattern.localeCompare(b.pattern);
  });

  let entropyBits = 0;
  for (const freq of frequencies) {
    const p = freq.count / total;
    if (p > 0) {
      entropyBits -= p * Math.log2(p);
    }
  }

  const maxCategories = Math.min(total, ALL_JUNGLE_PATHS.length);
  const maxEntropyBits = maxCategories > 1 ? Math.log2(maxCategories) : 0;
  const normalizedEntropy =
    maxEntropyBits > 0 ? clamp(entropyBits / maxEntropyBits, 0, 1) : 0;

  let predictabilityLabel: PredictabilityLabel;
  if (normalizedEntropy < 0.42) {
    predictabilityLabel = 'HIGHLY_PREDICTABLE';
  } else if (normalizedEntropy < 0.68) {
    predictabilityLabel = 'STRUCTURED';
  } else if (normalizedEntropy < 0.88) {
    predictabilityLabel = 'ADAPTIVE';
  } else {
    predictabilityLabel = 'CHAOTIC';
  }

  return {
    frequencies,
    dominantPattern: frequencies[0].pattern,
    entropyBits: roundTo(entropyBits, 3),
    maxEntropyBits: roundTo(maxEntropyBits, 3),
    normalizedEntropy: roundTo(normalizedEntropy, 3),
    predictabilityLabel,
  };
}

function computeObjectiveRates(dataset: TeamScoutingDataset): ObjectiveRates {
  const games = dataset.games;
  const total = games.length;
  if (total === 0) {
    return {
      voidgrubAvg: 0,
      voidgrubHighPriorityRate: 0,
      firstDragonRate: 0,
      firstDragonAvgTimeSec: null,
      heraldRate: 0,
      heraldPlatesAvg: 0,
      baronSetupLeadAvgSec: 0,
      crossMapTradeRate: 0,
    };
  }

  let voidgrubSum = 0;
  let voidgrubHighCount = 0;
  let firstDragCount = 0;
  let dragonTimeSum = 0;
  let dragonTimeCount = 0;
  let heraldCount = 0;
  let heraldPlatesSum = 0;
  let baronLeadSum = 0;
  let crossMapCount = 0;

  for (const g of games) {
    voidgrubSum += g.voidgrubsTaken;
    if (g.voidgrubsTaken >= 4) voidgrubHighCount += 1;
    if (g.firstDragonTaken) {
      firstDragCount += 1;
      if (g.firstDragonTimeSec !== null) {
        dragonTimeSum += g.firstDragonTimeSec;
        dragonTimeCount += 1;
      }
    }
    if (g.heraldTaken) heraldCount += 1;
    heraldPlatesSum += g.heraldPlates;
    baronLeadSum += g.baronSetupLeadSec;
    if (g.crossMapTradeSuccess) crossMapCount += 1;
  }

  return {
    voidgrubAvg: roundTo(voidgrubSum / total, 2),
    voidgrubHighPriorityRate: roundTo(voidgrubHighCount / total, 3),
    firstDragonRate: roundTo(firstDragCount / total, 3),
    firstDragonAvgTimeSec:
      dragonTimeCount > 0 ? Math.round(dragonTimeSum / dragonTimeCount) : null,
    heraldRate: roundTo(heraldCount / total, 3),
    heraldPlatesAvg: roundTo(heraldPlatesSum / total, 2),
    baronSetupLeadAvgSec: roundTo(baronLeadSum / total, 1),
    crossMapTradeRate: roundTo(crossMapCount / total, 3),
  };
}

function computeSideWinRates(dataset: TeamScoutingDataset): SideWinRates {
  const games = dataset.games;
  let totalWins = 0;
  let blueGames = 0;
  let blueWins = 0;
  let redGames = 0;
  let redWins = 0;

  for (const g of games) {
    if (g.win) totalWins += 1;
    if (g.opponentSide === 'BLUE') {
      blueGames += 1;
      if (g.win) blueWins += 1;
    } else {
      redGames += 1;
      if (g.win) redWins += 1;
    }
  }

  return {
    totalGames: games.length,
    overallWinRate: games.length > 0 ? roundTo(totalWins / games.length, 3) : 0,
    blueGames,
    blueWins,
    blueWinRate: blueGames > 0 ? roundTo(blueWins / blueGames, 3) : 0,
    redGames,
    redWins,
    redWinRate: redGames > 0 ? roundTo(redWins / redGames, 3) : 0,
  };
}

function computeRoleTelemetry(dataset: TeamScoutingDataset): RolePriorityTelemetry[] {
  const games = dataset.games;
  const total = games.length;

  const rawRows = ALL_ROLES.map((role) => {
    if (total === 0) {
      return {
        role,
        avgGd14: 0,
        avgXpd14: 0,
        avgCsd14: 0,
        avgRoams: 0,
        soloKillRate: 0,
        firstTowerParticipationRate: 0,
        compositePriority: 0,
      };
    }

    let gdSum = 0;
    let xpdSum = 0;
    let csdSum = 0;
    let roamSum = 0;
    let soloSum = 0;
    let towerSum = 0;

    for (const g of games) {
      const d = g.opponentRoleDeltasAt14[role];
      gdSum += d.gd14;
      xpdSum += d.xpd14;
      csdSum += d.csd14;
      roamSum += d.roamCount;
      soloSum += d.soloKills;
      if (d.firstTowerParticipation) towerSum += 1;
    }

    const avgGd14 = roundTo(gdSum / total, 1);
    const avgXpd14 = roundTo(xpdSum / total, 1);
    const avgCsd14 = roundTo(csdSum / total, 1);
    const avgRoams = roundTo(roamSum / total, 2);
    const soloKillRate = roundTo(soloSum / total, 3);
    const firstTowerParticipationRate = roundTo(towerSum / total, 3);

    const compositePriority =
      avgGd14 * 0.045 +
      avgXpd14 * 0.03 +
      avgCsd14 * 1.4 +
      avgRoams * 7.5 +
      soloKillRate * 16 +
      firstTowerParticipationRate * 12;

    return {
      role,
      avgGd14,
      avgXpd14,
      avgCsd14,
      avgRoams,
      soloKillRate,
      firstTowerParticipationRate,
      compositePriority,
    };
  });

  const sortedIndices = rawRows
    .map((r, idx) => ({ idx, score: r.compositePriority }))
    .sort((a, b) => b.score - a.score);

  const rankByRole = new Map<Role, number>();
  sortedIndices.forEach((entry, rankIdx) => {
    rankByRole.set(rawRows[entry.idx].role, rankIdx + 1);
  });

  return rawRows.map((row) => {
    const priorityRank = rankByRole.get(row.role) ?? 3;
    const resourceShareLabel =
      priorityRank <= 2 && row.avgGd14 >= 80
        ? 'STRONG_SIDE'
        : priorityRank >= 4 || row.avgGd14 < -50
          ? 'WEAK_SIDE'
          : 'NEUTRAL';

    return {
      role: row.role,
      avgGd14: row.avgGd14,
      avgXpd14: row.avgXpd14,
      avgCsd14: row.avgCsd14,
      avgRoams: row.avgRoams,
      soloKillRate: row.soloKillRate,
      firstTowerParticipationRate: row.firstTowerParticipationRate,
      priorityRank,
      resourceShareLabel,
    };
  });
}

function computeFearlessVulnerability(
  dataset: TeamScoutingDataset,
  unavailableChampionIds: Set<string>
): PlayerFearlessVulnerability[] {
  const draftRows = ALL_ROLES.map((role) => {
    const profile = dataset.opponentRoster.find((p) => p.role === role);
    if (!profile || profile.comfortPicks.length === 0) {
      return {
        role,
        playerName: profile?.playerName ?? `${dataset.opponentShort} ${role}`,
        signatureStyle: profile?.signatureStyle ?? 'Standard Meta Pool',
        fviScore: 50,
        baselineWinRate: 0.5,
        postPinchWinRate: 0.35,
        poolCliffAfterLocks: 0,
        remainingComfortCount: 0,
        totalComfortCount: 0,
        pinchPriorityRank: 3,
        topPinchTargets: [],
      };
    }

    const sortedPicks = [...profile.comfortPicks].sort((a, b) => {
      const aImpact = a.games * (0.5 + (a.games > 0 ? a.wins / a.games : 0.5));
      const bImpact = b.games * (0.5 + (b.games > 0 ? b.wins / b.games : 0.5));
      if (bImpact !== aImpact) return bImpact - aImpact;
      return a.championId.localeCompare(b.championId);
    });

    const totalGames = sortedPicks.reduce((acc, p) => acc + p.games, 0);
    const totalWins = sortedPicks.reduce((acc, p) => acc + p.wins, 0);
    const baselineWinRate = totalGames > 0 ? totalWins / totalGames : 0.5;

    const availablePicks = sortedPicks.filter(
      (p) => !unavailableChampionIds.has(p.championId)
    );
    const lockedPicks = sortedPicks.filter((p) =>
      unavailableChampionIds.has(p.championId)
    );

    const lockedGames = lockedPicks.reduce((acc, p) => acc + p.games, 0);
    const lockedShare = totalGames > 0 ? lockedGames / totalGames : 0;

    let topPickPenalty = 0;
    sortedPicks.forEach((pick, idx) => {
      if (unavailableChampionIds.has(pick.championId)) {
        topPickPenalty += idx === 0 ? 18 : idx === 1 ? 13 : idx === 2 ? 9 : 5;
      }
    });

    const availableCount = availablePicks.length;
    const poolNarrowness = clamp((5 - Math.min(5, availableCount)) / 4, 0, 1);

    // Simulate pinching the top 2 remaining comfort picks to quantify cliff severity
    const pinchCount = Math.min(2, availablePicks.length);
    const postPinchPool = availablePicks.slice(pinchCount);

    let postPinchWinRate: number;
    if (postPinchPool.length === 0) {
      postPinchWinRate = clamp(
        baselineWinRate - (0.20 + lockedShare * 0.12),
        0.22,
        0.65
      );
    } else {
      const remGames = postPinchPool.reduce((acc, p) => acc + p.games, 0);
      const remWins = postPinchPool.reduce((acc, p) => acc + p.wins, 0);
      const rawRemWr = remGames > 0 ? remWins / remGames : baselineWinRate - 0.12;
      const depthPenalty =
        (postPinchPool.length <= 1 ? 0.08 : 0.04) + lockedShare * 0.06;
      postPinchWinRate = clamp(rawRemWr - depthPenalty, 0.24, baselineWinRate);
    }

    const winRateDrop = Math.max(0, baselineWinRate - postPinchWinRate);
    const rawFvi =
      18 +
      poolNarrowness * 30 +
      lockedShare * 32 +
      topPickPenalty * 0.42 +
      winRateDrop * 48;

    const fviScore = Math.round(clamp(rawFvi, 5, 99));
    const poolCliffAfterLocks = Math.max(0, availableCount - 1);

    // Available high-impact picks listed first as actionable targets, followed by already-locked ones
    const orderedTargets = [...availablePicks, ...lockedPicks].slice(0, 5).map((p) => {
      const champ = getChampionById(p.championId);
      return {
        championId: p.championId,
        championName: champ?.name ?? p.championId,
        games: p.games,
        winRate: p.games > 0 ? roundTo(p.wins / p.games, 3) : 0.5,
        isLocked: unavailableChampionIds.has(p.championId),
      };
    });

    return {
      role,
      playerName: profile.playerName,
      signatureStyle: profile.signatureStyle,
      fviScore,
      baselineWinRate: roundTo(baselineWinRate, 3),
      postPinchWinRate: roundTo(postPinchWinRate, 3),
      poolCliffAfterLocks,
      remainingComfortCount: availableCount,
      totalComfortCount: sortedPicks.length,
      pinchPriorityRank: 3,
      topPinchTargets: orderedTargets,
    };
  });

  const ranked = [...draftRows].sort((a, b) => {
    if (b.fviScore !== a.fviScore) return b.fviScore - a.fviScore;
    const aDrop = a.baselineWinRate - a.postPinchWinRate;
    const bDrop = b.baselineWinRate - b.postPinchWinRate;
    if (bDrop !== aDrop) return bDrop - aDrop;
    return ALL_ROLES.indexOf(a.role) - ALL_ROLES.indexOf(b.role);
  });

  const rankMap = new Map<Role, number>();
  ranked.forEach((entry, idx) => rankMap.set(entry.role, idx + 1));

  return draftRows.map((row) => ({
    ...row,
    pinchPriorityRank: rankMap.get(row.role) ?? 3,
  }));
}

function buildDraftMacroDirectives(
  dataset: TeamScoutingDataset,
  junglePathing: JunglePathEntropySummary,
  objectives: ObjectiveRates,
  roleTelemetry: RolePriorityTelemetry[],
  fviList: PlayerFearlessVulnerability[]
): DraftMacroDirectives {
  const targetEarlyObjective: DraftMacroDirectives['targetEarlyObjective'] =
    objectives.voidgrubHighPriorityRate >= 0.5 || objectives.voidgrubAvg >= 3.4
      ? 'VOIDGRUBS_TOP'
      : objectives.firstDragonRate >= 0.65
        ? 'DRAGON_BOT'
        : 'BALANCED';

  // Tally opponent's dominant composition archetypes across recorded games
  const archetypeCounts = new Map<CompArchetype, number>();
  for (const game of dataset.games) {
    for (const role of ALL_ROLES) {
      const champ = getChampionById(game.opponentPicks[role]);
      if (!champ) continue;
      champ.archetypes.forEach((arch, idx) => {
        const w = idx === 0 ? 1.0 : 0.45;
        archetypeCounts.set(arch, (archetypeCounts.get(arch) ?? 0) + w);
      });
    }
  }

  const sortedOppArchetypes = [...archetypeCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([arch]) => arch);

  const primaryOppArch = sortedOppArchetypes[0] ?? 'FRONT_TO_BACK';
  const denyArchetypes = sortedOppArchetypes.slice(0, 2);

  let preferArchetypes: CompArchetype[];
  if (primaryOppArch === 'DIVE') {
    preferArchetypes = ['FRONT_TO_BACK', 'PICK_SKIRMISH'];
  } else if (primaryOppArch === 'POKE_SIEGE') {
    preferArchetypes = ['DIVE', 'PICK_SKIRMISH'];
  } else if (primaryOppArch === 'FRONT_TO_BACK') {
    preferArchetypes = ['POKE_SIEGE', 'SPLIT_131', 'PICK_SKIRMISH'];
  } else {
    preferArchetypes = ['FRONT_TO_BACK', 'DIVE'];
  }

  const topRolesByPrio = [...roleTelemetry]
    .sort((a, b) => a.priorityRank - b.priorityRank)
    .slice(0, 2)
    .map((r) => r.role);

  const objectivePrioRoles: Role[] =
    targetEarlyObjective === 'VOIDGRUBS_TOP'
      ? ['TOP', 'JGL', 'MID']
      : targetEarlyObjective === 'DRAGON_BOT'
        ? ['BOT', 'SUP', 'JGL']
        : ['JGL', 'MID', 'SUP'];

  const preferEarlyLanePrioRoles = Array.from(
    new Set<Role>([...objectivePrioRoles, ...topRolesByPrio])
  ).slice(0, 3);

  const topPinchRoles = [...fviList]
    .sort((a, b) => a.pinchPriorityRank - b.pinchPriorityRank)
    .slice(0, 2)
    .map((p) => p.role);

  const macroSummaryNotes: string[] = [
    `Jungle pathing is ${junglePathing.predictabilityLabel.replace(/_/g, ' ').toLowerCase()} (${junglePathing.entropyBits} bits; dominant: ${JUNGLE_PATH_LABELS[junglePathing.dominantPattern]}).`,
    targetEarlyObjective === 'VOIDGRUBS_TOP'
      ? `Heavy topside Voidgrub focus (${objectives.voidgrubAvg}/6 avg, ${Math.round(objectives.voidgrubHighPriorityRate * 100)}% high-prio) — contest 6:00 river with ${preferEarlyLanePrioRoles.join('/')} priority.`
      : targetEarlyObjective === 'DRAGON_BOT'
        ? `Bot-river First Dragon priority (${Math.round(objectives.firstDragonRate * 100)}% rate) — anchor ${preferEarlyLanePrioRoles.join('/')} wave control before 5:15.`
        : `Balanced objective trading (${objectives.voidgrubAvg}/6 Voidgrubs, ${Math.round(objectives.firstDragonRate * 100)}% First Dragon) — punish predictable cross-map lanes.`,
    `Top Fearless pinch targets: ${topPinchRoles
      .map((r) => {
        const info = fviList.find((x) => x.role === r);
        return info ? `${r} ${info.playerName} (FVI ${info.fviScore})` : r;
      })
      .join(' & ')}.`,
  ];

  return {
    targetEarlyObjective,
    punishJunglePath: junglePathing.dominantPattern,
    preferEarlyLanePrioRoles,
    preferArchetypes,
    denyArchetypes,
    topPinchRoles,
    macroSummaryNotes,
  };
}

export function filterSpatialEventsByPhase(
  events: readonly MapSpatialEvent[],
  phase: MapPhase | 'ALL' = 'ALL'
): MapSpatialEvent[] {
  if (phase === 'ALL') return [...events];
  return events.filter((ev) => ev.phase === phase);
}

export function analyzeOpponentScouting(
  dataset: TeamScoutingDataset,
  unavailableChampionIds: Set<string> = new Set()
): MacroScoutingReport {
  const junglePathing = computeJunglePathEntropy(dataset);
  const objectives = computeObjectiveRates(dataset);
  const sideSplits = computeSideWinRates(dataset);
  const roleTelemetry = computeRoleTelemetry(dataset);
  const fearlessVulnerability = computeFearlessVulnerability(
    dataset,
    unavailableChampionIds
  );

  const spatialEvents = dataset.games.flatMap((g) => g.spatialEvents);
  const spatialEventsByPhase: Record<MapPhase, MapSpatialEvent[]> = {
    EARLY_0_6: filterSpatialEventsByPhase(spatialEvents, 'EARLY_0_6'),
    MID_6_14: filterSpatialEventsByPhase(spatialEvents, 'MID_6_14'),
    LATE_14_PLUS: filterSpatialEventsByPhase(spatialEvents, 'LATE_14_PLUS'),
  };

  const draftMacroDirectives = buildDraftMacroDirectives(
    dataset,
    junglePathing,
    objectives,
    roleTelemetry,
    fearlessVulnerability
  );

  return {
    datasetId: dataset.id,
    opponentName: dataset.opponentName,
    sampleSize: dataset.games.length,
    unavailableCount: unavailableChampionIds.size,
    junglePathing,
    objectives,
    sideSplits,
    roleTelemetry,
    fearlessVulnerability,
    spatialEvents,
    spatialEventsByPhase,
    draftMacroDirectives,
  };
}
