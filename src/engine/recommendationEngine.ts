import { CHAMPIONS, getChampionById } from '../data/champions.ts';
import {
  applyDraftAction,
  assignPartialPicksToRoles,
  getSidePicksAndBans,
  getUnavailableChampionsForCurrentStep,
} from './fearlessEngine.ts';
import type {
  CandidateRecommendation,
  Champion,
  CompArchetype,
  CompDiagnostics,
  MacroScoutingReport,
  PlayerPoolProfile,
  ProjectedOpponentReply,
  RecommendationWeights,
  Role,
  SeriesDraftState,
  TeamScoutingDataset,
} from '../types/domain.ts';

export const DEFAULT_RECOMMENDATION_WEIGHTS: RecommendationWeights = {
  meta: 0.22,
  synergy: 0.20,
  counter: 0.20,
  macroFit: 0.18,
  poolPinch: 0.14,
  conservation: 0.06,
};

const ALL_ROLES: readonly Role[] = ['TOP', 'JGL', 'MID', 'BOT', 'SUP'];

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function roundTo(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function evaluateTeamComp(championIds: readonly string[]): CompDiagnostics {
  const champs = championIds
    .map((id) => getChampionById(id))
    .filter((c): c is Champion => Boolean(c));

  if (champs.length === 0) {
    return {
      adShare: 0,
      apShare: 0,
      mixedTrueShare: 0,
      engageRating: 0,
      peelRating: 0,
      earlyPrioRating: 0,
      scalingRating: 0,
      waveclearRating: 0,
      dominantArchetype: 'FRONT_TO_BACK',
      warnings: [],
    };
  }

  let adCount = 0;
  let apCount = 0;
  let mixedTrueCount = 0;
  let engageSum = 0;
  let peelSum = 0;
  let earlySum = 0;
  let scalingSum = 0;
  let waveclearSum = 0;

  const archCounts = new Map<CompArchetype, number>();

  for (const c of champs) {
    if (c.damageType === 'AD') adCount += 1;
    else if (c.damageType === 'AP') apCount += 1;
    else mixedTrueCount += 1;

    engageSum += c.engageScore;
    peelSum += c.peelScore;
    earlySum += c.earlyPriority;
    scalingSum += c.scalingScore;
    waveclearSum += c.waveclearScore;

    c.archetypes.forEach((arch, idx) => {
      const w = idx === 0 ? 1.0 : 0.45;
      archCounts.set(arch, (archCounts.get(arch) ?? 0) + w);
    });
  }

  const n = champs.length;
  const adShare = roundTo(adCount / n, 3);
  const apShare = roundTo(apCount / n, 3);
  const mixedTrueShare = roundTo(mixedTrueCount / n, 3);

  const engageRating = roundTo(engageSum / n, 1);
  const peelRating = roundTo(peelSum / n, 1);
  const earlyPrioRating = roundTo(earlySum / n, 1);
  const scalingRating = roundTo(scalingSum / n, 1);
  const waveclearRating = roundTo(waveclearSum / n, 1);

  const dominantArchetype =
    [...archCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'FRONT_TO_BACK';

  const warnings: string[] = [];
  if (n >= 3 && adShare >= 0.75) {
    warnings.push('Heavy AD profile (>75% AD) — vulnerable to early Steelcaps & Armor stacking.');
  }
  if (n >= 3 && apShare >= 0.75) {
    warnings.push('Heavy AP profile (>75% AP) — vulnerable to Kaenic Rookern & Force of Nature.');
  }
  if (n >= 3 && engageRating < 48) {
    warnings.push('Low hard engage (<48) — lacks reliable primary pit initiation.');
  }
  if (n >= 3 && peelRating < 48) {
    warnings.push('Low backline peel (<48) — carries exposed to flank & dive threats.');
  }
  if (n >= 3 && waveclearRating < 55) {
    warnings.push('Low waveclear (<55) — vulnerable to Baron siege defense & stall breaks.');
  }
  if (n >= 3 && earlyPrioRating < 62) {
    warnings.push('Low early priority (<62) — risk of conceding 6:00 Voidgrubs and plates.');
  }

  return {
    adShare,
    apShare,
    mixedTrueShare,
    engageRating,
    peelRating,
    earlyPrioRating,
    scalingRating,
    waveclearRating,
    dominantArchetype,
    warnings,
  };
}

function getFlexDistributionForPickedEnemy(
  champ: Champion,
  openRoles: readonly Role[],
  fallbackAssignedRole: Role
): Partial<Record<Role, number>> {
  const relevantRoles = champ.roles.filter(
    (r) => openRoles.includes(r) || r === fallbackAssignedRole
  );
  if (relevantRoles.length <= 1) {
    return { [fallbackAssignedRole]: 1.0 };
  }
  const rawWeights: Array<[Role, number]> = relevantRoles.map((r) => [
    r,
    champ.flexShares[r] ?? 0.25,
  ]);
  const sum = rawWeights.reduce((acc, [, w]) => acc + w, 0) || 1;
  const dist: Partial<Record<Role, number>> = {};
  for (const [r, w] of rawWeights) {
    dist[r] = w / sum;
  }
  return dist;
}

function chooseTargetRole(
  champ: Champion,
  candidateRoles: readonly Role[],
  actionType: 'PICK' | 'BAN',
  report: MacroScoutingReport
): Role {
  const validRoles = champ.roles.filter((r) => candidateRoles.includes(r));
  const pool = validRoles.length > 0 ? validRoles : champ.roles;

  if (actionType === 'BAN') {
    // Prefer the open enemy role where this champion has highest FVI pinch pressure or flex share
    let bestRole = pool[0];
    let bestWeight = -1;
    for (const r of pool) {
      const fvi = report.fearlessVulnerability.find((f) => f.role === r);
      const isComfort = fvi?.topPinchTargets.some(
        (t) => t.championId === champ.id && !t.isLocked
      );
      const share = champ.flexShares[r] ?? 0.25;
      const weight = share * 50 + (isComfort ? (fvi?.fviScore ?? 50) : 0);
      if (weight > bestWeight) {
        bestWeight = weight;
        bestRole = r;
      }
    }
    return bestRole;
  }

  // PICK: prefer open role with highest flexShare
  let bestRole = pool[0];
  let bestShare = -1;
  for (const r of pool) {
    const share = champ.flexShares[r] ?? 0.25;
    if (share > bestShare) {
      bestShare = share;
      bestRole = r;
    }
  }
  return bestRole;
}

function getRosterComfortMatch(
  roster: readonly PlayerPoolProfile[],
  role: Role,
  championId: string
): { isComfort: boolean; rankIndex: number; games: number; winRate: number } {
  const profile = roster.find((p) => p.role === role);
  if (!profile) {
    return { isComfort: false, rankIndex: -1, games: 0, winRate: 0.5 };
  }
  const sorted = [...profile.comfortPicks].sort((a, b) => b.games - a.games);
  const idx = sorted.findIndex((c) => c.championId === championId);
  if (idx === -1) {
    return { isComfort: false, rankIndex: -1, games: 0, winRate: 0.5 };
  }
  const entry = sorted[idx];
  return {
    isComfort: true,
    rankIndex: idx,
    games: entry.games,
    winRate: entry.games > 0 ? entry.wins / entry.games : 0.5,
  };
}

interface InternalCandidateEval {
  champion: Champion;
  actionType: 'PICK' | 'BAN';
  targetRole: Role;
  rawScore: number;
  breakdown: CandidateRecommendation['breakdown'];
  reasons: string[];
  flexAmbiguityNote: string | null;
}

function evaluateSingleCandidate(
  champ: Champion,
  actionType: 'PICK' | 'BAN',
  actingIsOurTeam: boolean,
  actingPicks: readonly string[],
  otherPicks: readonly string[],
  actingOpenRoles: readonly Role[],
  otherOpenRoles: readonly Role[],
  otherAssignedByChamp: Record<string, Role>,
  state: SeriesDraftState,
  dataset: TeamScoutingDataset,
  report: MacroScoutingReport,
  weights: RecommendationWeights
): InternalCandidateEval {
  const targetRole = chooseTargetRole(
    champ,
    actionType === 'PICK' ? actingOpenRoles : otherOpenRoles,
    actionType,
    report
  );

  const reasons: string[] = [];
  let flexAmbiguityNote: string | null = null;

  // 1. META SCORE
  const tierBonus =
    champ.metaTier === 'S'
      ? 9
      : champ.metaTier === 'A'
        ? 4
        : champ.metaTier === 'B'
          ? -2
          : -8;
  const flexBonus = champ.roles.length > 1 ? 4 : 0;
  const meta = roundTo(clamp(champ.basePower + tierBonus + flexBonus - 4, 20, 99), 1);

  if (champ.roles.length > 1) {
    const flexList = champ.roles
      .map((r) => `${r} ${Math.round((champ.flexShares[r] ?? 0.25) * 100)}%`)
      .join(' / ');
    flexAmbiguityNote = `Multi-role flex (${flexList}) preserves draft ambiguity`;
  }

  // 2. SYNERGY SCORE
  let synergy = 45;
  const actingDiag = evaluateTeamComp(actingPicks);
  const otherDiag = evaluateTeamComp(otherPicks);

  if (actionType === 'PICK') {
    let directHits = 0;
    for (const allyId of actingPicks) {
      const ally = getChampionById(allyId);
      if (
        champ.synergiesWith.includes(allyId) ||
        ally?.synergiesWith.includes(champ.id)
      ) {
        directHits += 1;
        synergy += 17;
        if (ally && directHits <= 2) {
          reasons.push(`Direct synergy with ${ally.name} (${ally.primaryRole})`);
        }
      }
    }

    // Damage profile balancing
    if (actingPicks.length >= 1) {
      if (actingDiag.adShare >= 0.65 && champ.damageType === 'AP') {
        synergy += 15;
        reasons.push('Balances AP threat into AD-leaning comp');
      } else if (actingDiag.apShare >= 0.65 && champ.damageType === 'AD') {
        synergy += 15;
        reasons.push('Adds primary AD DPS into AP-leaning comp');
      } else if (
        (actingDiag.adShare >= 0.8 && champ.damageType === 'AD') ||
        (actingDiag.apShare >= 0.8 && champ.damageType === 'AP')
      ) {
        synergy -= 12;
      }

      if (champ.archetypes.includes(actingDiag.dominantArchetype)) {
        synergy += 10;
      }
      if (actingDiag.engageRating < 54 && champ.engageScore >= 78) {
        synergy += 11;
      }
      if (actingDiag.peelRating < 52 && champ.peelScore >= 78) {
        synergy += 9;
      }
    }

    const rosterToCheck = actingIsOurTeam ? dataset.ourRoster : dataset.opponentRoster;
    const comfort = getRosterComfortMatch(rosterToCheck, targetRole, champ.id);
    if (comfort.isComfort) {
      synergy += comfort.rankIndex <= 1 ? 12 : 7;
    }
  } else {
    // BAN: deny high-synergy pairs for enemy's existing picks
    let deniedPairs = 0;
    for (const enemyId of otherPicks) {
      const enemy = getChampionById(enemyId);
      if (
        champ.synergiesWith.includes(enemyId) ||
        enemy?.synergiesWith.includes(champ.id)
      ) {
        deniedPairs += 1;
        synergy += 21;
        if (enemy && deniedPairs <= 2) {
          reasons.push(`Breaks ${enemy.name} + ${champ.name} core combo`);
        }
      }
    }
    if (otherPicks.length >= 1 && otherDiag.engageRating < 55 && champ.engageScore >= 82) {
      synergy += 12;
    }
    if (otherPicks.length >= 1 && otherDiag.apShare < 0.25 && champ.damageType === 'AP') {
      synergy += 10;
    }
  }
  synergy = roundTo(clamp(synergy, 15, 99), 1);

  // 3. COUNTER SCORE (with probabilistic flex-role disambiguation)
  let counter = 48;
  if (actionType === 'PICK') {
    for (const enemyId of otherPicks) {
      const enemy = getChampionById(enemyId);
      if (!enemy) continue;
      const assignedRole = otherAssignedByChamp[enemyId] ?? enemy.primaryRole;
      const flexDist = getFlexDistributionForPickedEnemy(
        enemy,
        otherOpenRoles,
        assignedRole
      );
      const laneProb = flexDist[targetRole] ?? 0;
      const weightFactor = 0.65 + 0.6 * laneProb;

      if (champ.countersAgainst.includes(enemyId)) {
        counter += 22 * weightFactor;
        reasons.push(
          laneProb >= 0.45
            ? `Direct lane counter vs ${enemy.name} (${Math.round(laneProb * 100)}% ${targetRole})`
            : `Skirmish/kit counter into ${enemy.name}`
        );
      }
      if (enemy.countersAgainst.includes(champ.id)) {
        counter -= 19 * weightFactor;
      }

      // Note enemy flex ambiguity if they can dodge lane counter
      if (enemy.roles.length > 1 && laneProb > 0.2 && laneProb < 0.85) {
        const altRoles = enemy.roles
          .filter((r) => (flexDist[r] ?? 0) >= 0.2)
          .map((r) => `${r} ${Math.round((flexDist[r] ?? 0) * 100)}%`)
          .join(' / ');
        flexAmbiguityNote = `Enemy ${enemy.name} flex (${altRoles}) may swap matchup`;
      }
    }

    if (otherPicks.length >= 1) {
      if (otherDiag.dominantArchetype === 'DIVE' && champ.peelScore >= 78) {
        counter += 15;
        reasons.push(`Anti-dive peel (${champ.peelScore}) blunts enemy dive`);
      } else if (otherDiag.dominantArchetype === 'POKE_SIEGE' && champ.engageScore >= 82) {
        counter += 15;
        reasons.push(`Hard engage (${champ.engageScore}) punishes enemy poke siege`);
      } else if (otherDiag.dominantArchetype === 'FRONT_TO_BACK' && champ.scalingScore >= 86) {
        counter += 10;
      }
    }
  } else {
    // BAN: prevent enemy from picking hard counters into our picks
    for (const allyId of actingPicks) {
      const ally = getChampionById(allyId);
      if (!ally) continue;
      if (champ.countersAgainst.includes(allyId)) {
        counter += 22;
        reasons.push(`Protects ${ally.name} from direct ${champ.name} counter`);
      }
      if (ally.countersAgainst.includes(champ.id)) {
        counter -= 8;
      }
    }
    if (actingDiag.dominantArchetype === 'DIVE' && champ.peelScore >= 84) {
      counter += 14;
    }
    if (actingDiag.dominantArchetype === 'POKE_SIEGE' && champ.engageScore >= 84) {
      counter += 14;
    }
  }
  counter = roundTo(clamp(counter, 10, 99), 1);

  // 4. MACRO FIT SCORE (driven by report.draftMacroDirectives)
  let macroFit = 44;
  const directives = report.draftMacroDirectives;

  if (actionType === 'PICK') {
    if (directives.preferEarlyLanePrioRoles.includes(targetRole)) {
      macroFit += (champ.earlyPriority - 58) * 0.55;
    }
    if (directives.targetEarlyObjective === 'VOIDGRUBS_TOP') {
      if (targetRole === 'TOP' || targetRole === 'JGL' || targetRole === 'MID') {
        macroFit += (champ.earlyPriority - 60) * 0.45 + (champ.objectiveSpeed - 60) * 0.3;
        if (champ.earlyPriority >= 82) {
          reasons.push(
            `Contests Voidgrubs (${report.objectives.voidgrubAvg}/6 enemy avg) with ${champ.earlyPriority} early prio`
          );
        }
      }
    } else if (directives.targetEarlyObjective === 'DRAGON_BOT') {
      if (targetRole === 'BOT' || targetRole === 'SUP' || targetRole === 'JGL') {
        macroFit += (champ.earlyPriority - 60) * 0.45 + (champ.objectiveSpeed - 60) * 0.25;
        if (champ.earlyPriority >= 82) {
          reasons.push(
            `Matches Dragon-bot tempo (${Math.round(report.objectives.firstDragonRate * 100)}% enemy 1st drag)`
          );
        }
      }
    } else {
      macroFit += (champ.objectiveSpeed - 60) * 0.25 + (champ.waveclearScore - 60) * 0.25;
    }

    const prefIdx = directives.preferArchetypes.indexOf(champ.archetypes[0]);
    if (prefIdx === 0) macroFit += 18;
    else if (prefIdx > 0 || champ.archetypes.some((a) => directives.preferArchetypes.includes(a))) {
      macroFit += 11;
    }
    if (
      directives.denyArchetypes.includes(champ.archetypes[0]) &&
      !champ.archetypes.some((a) => directives.preferArchetypes.includes(a))
    ) {
      macroFit -= 6;
    }
  } else {
    // BAN: deny enemy macro win conditions
    if (directives.denyArchetypes.includes(champ.archetypes[0])) {
      macroFit += 18;
      reasons.push(`Denies opponent's ${directives.denyArchetypes[0]} macro identity`);
    }
    if (directives.targetEarlyObjective === 'VOIDGRUBS_TOP' && (targetRole === 'TOP' || targetRole === 'JGL' || targetRole === 'SUP')) {
      macroFit += (champ.earlyPriority - 55) * 0.45 + (champ.engageScore - 60) * 0.25;
    } else if (directives.targetEarlyObjective === 'DRAGON_BOT' && (targetRole === 'BOT' || targetRole === 'SUP' || targetRole === 'JGL')) {
      macroFit += (champ.earlyPriority - 55) * 0.45 + (champ.engageScore - 60) * 0.25;
    }
    if (directives.preferEarlyLanePrioRoles.includes(targetRole)) {
      macroFit += 8;
    }
  }
  macroFit = roundTo(clamp(macroFit, 15, 99), 1);

  // 5. POOL PINCH SCORE (driven by Fearless Vulnerability Index)
  let poolPinch = 26;
  const relevantPinchRoles = champ.roles.filter((r) =>
    actionType === 'BAN' ? otherOpenRoles.includes(r) : actingOpenRoles.includes(r) || r === targetRole
  );
  const rolesToInspect = relevantPinchRoles.length > 0 ? relevantPinchRoles : [targetRole];

  let bestPinchScore = 26;
  let bestPinchReason: string | null = null;

  for (const r of rolesToInspect) {
    const fviInfo = report.fearlessVulnerability.find((f) => f.role === r);
    if (!fviInfo) continue;

    if (actingIsOurTeam) {
      const targetMatch = fviInfo.topPinchTargets.find(
        (t) => t.championId === champ.id && !t.isLocked
      );
      if (targetMatch) {
        const cliffBoost =
          fviInfo.poolCliffAfterLocks <= 1
            ? 14
            : fviInfo.poolCliffAfterLocks === 2
              ? 8
              : 2;
        const candidatePinch =
          48 +
          fviInfo.fviScore * 0.36 +
          targetMatch.winRate * 14 +
          cliffBoost +
          (actionType === 'BAN' ? 4 : 0);
        if (candidatePinch > bestPinchScore) {
          bestPinchScore = candidatePinch;
          bestPinchReason = `${actionType === 'BAN' ? 'Bans' : 'Steals'} ${fviInfo.playerName}'s top comfort (${targetMatch.games}g, ${Math.round(targetMatch.winRate * 100)}% WR, FVI ${fviInfo.fviScore})`;
        }
      } else if (fviInfo.pinchPriorityRank <= 2 && actionType === 'BAN') {
        const rolePressure = 34 + fviInfo.fviScore * 0.22;
        if (rolePressure > bestPinchScore) {
          bestPinchScore = rolePressure;
        }
      }
    } else {
      // Opponent's perspective: securing their own comfort picks or pinching Cloud9 Blue
      const oppComfort = getRosterComfortMatch(dataset.opponentRoster, r, champ.id);
      if (actionType === 'PICK' && oppComfort.isComfort) {
        const selfComfortScore = 52 + fviInfo.fviScore * 0.25 + oppComfort.winRate * 18;
        if (selfComfortScore > bestPinchScore) bestPinchScore = selfComfortScore;
      } else if (actionType === 'BAN') {
        const ourComfort = getRosterComfortMatch(dataset.ourRoster, r, champ.id);
        if (ourComfort.isComfort) {
          const pinchOurScore = 50 + ourComfort.winRate * 22 + (ourComfort.rankIndex === 0 ? 15 : 5);
          if (pinchOurScore > bestPinchScore) bestPinchScore = pinchOurScore;
        }
      }
    }
  }

  poolPinch = roundTo(clamp(bestPinchScore, 15, 99), 1);
  if (bestPinchReason) reasons.push(bestPinchReason);

  // 6. CONSERVATION PENALTY (Bo5 Hard/Soft early game S-tier scarcity protection)
  let conservationPenalty = 0;
  if (
    actionType === 'PICK' &&
    state.fearlessMode !== 'STANDARD' &&
    state.format === 'BO5' &&
    state.currentGame <= 3
  ) {
    const gameDecay =
      state.currentGame === 1 ? 1.0 : state.currentGame === 2 ? 0.65 : 0.3;
    const tierPenalty =
      champ.metaTier === 'S' ? 46 : champ.metaTier === 'A' ? 18 : 0;
    const rosterForConservation = actingIsOurTeam
      ? dataset.ourRoster
      : dataset.opponentRoster;
    const ownComfort = getRosterComfortMatch(rosterForConservation, targetRole, champ.id);
    const aceScarcityBonus =
      ownComfort.isComfort && ownComfort.rankIndex <= 1 ? 24 : 0;

    conservationPenalty = roundTo(
      clamp((tierPenalty + aceScarcityBonus) * gameDecay, 0, 90),
      1
    );

    if (conservationPenalty >= 38) {
      reasons.push(
        `Bo5 Game ${state.currentGame} conservation warning (${conservationPenalty} penalty on S-tier/ace burn)`
      );
    }
  }

  // Combine using dynamic weights
  const posWeightSum = Math.max(
    0.01,
    weights.meta + weights.synergy + weights.counter + weights.macroFit + weights.poolPinch
  );
  const weightedPositive =
    (weights.meta * meta +
      weights.synergy * synergy +
      weights.counter * counter +
      weights.macroFit * macroFit +
      weights.poolPinch * poolPinch) /
    posWeightSum;

  const conservationDeduction = weights.conservation * conservationPenalty * 1.1;
  const rawScore = roundTo(clamp(weightedPositive - conservationDeduction, 1, 99), 2);

  if (reasons.length === 0) {
    reasons.push(
      `${champ.metaTier}-tier ${targetRole} value (${champ.basePower} base power; ${champ.tacticalNote.split('.')[0]})`
    );
  }

  return {
    champion: champ,
    actionType,
    targetRole,
    rawScore,
    breakdown: {
      meta,
      synergy,
      counter,
      macroFit,
      poolPinch,
      conservationPenalty,
    },
    reasons: reasons.slice(0, 4),
    flexAmbiguityNote,
  };
}

function buildAllLegalEvaluations(
  state: SeriesDraftState,
  dataset: TeamScoutingDataset,
  report: MacroScoutingReport,
  weights: RecommendationWeights
): InternalCandidateEval[] {
  const step = state.steps[state.currentStepIndex];
  if (!step) return [];

  const actingSide = step.side;
  const otherSide = actingSide === 'BLUE' ? 'RED' : 'BLUE';
  const actingIsOurTeam = actingSide === state.ourSide;

  const actingPicks = getSidePicksAndBans(state, actingSide).picks;
  const otherPicks = getSidePicksAndBans(state, otherSide).picks;

  const actingAssign = assignPartialPicksToRoles(actingPicks);
  const otherAssign = assignPartialPicksToRoles(otherPicks);

  const { allUnavailable } = getUnavailableChampionsForCurrentStep(state);

  const candidates: InternalCandidateEval[] = [];
  for (const champ of CHAMPIONS) {
    if (allUnavailable.has(champ.id)) continue;

    if (step.actionType === 'PICK') {
      const fitsOpenRole = champ.roles.some((r) => actingAssign.openRoles.includes(r));
      if (!fitsOpenRole) continue;
    } else {
      // BAN: skip champions whose roles are all completely locked by opponent (unless no other candidates)
      const fitsEnemyOpenRole = champ.roles.some((r) => otherAssign.openRoles.includes(r));
      if (!fitsEnemyOpenRole && otherAssign.openRoles.length > 0) continue;
    }

    candidates.push(
      evaluateSingleCandidate(
        champ,
        step.actionType,
        actingIsOurTeam,
        actingPicks,
        otherPicks,
        actingAssign.openRoles,
        otherAssign.openRoles,
        otherAssign.assignedByChampion,
        state,
        dataset,
        report,
        weights
      )
    );
  }

  candidates.sort((a, b) => {
    if (b.rawScore !== a.rawScore) return b.rawScore - a.rawScore;
    return a.champion.id.localeCompare(b.champion.id);
  });

  return candidates;
}

export function getTopRecommendations(
  state: SeriesDraftState,
  dataset: TeamScoutingDataset,
  report: MacroScoutingReport,
  weights: RecommendationWeights = DEFAULT_RECOMMENDATION_WEIGHTS,
  topK = 5
): CandidateRecommendation[] {
  const currentStep = state.steps[state.currentStepIndex];
  if (!currentStep) return [];

  const actingSide = currentStep.side;
  const otherSide = actingSide === 'BLUE' ? 'RED' : 'BLUE';

  const greedyCandidates = buildAllLegalEvaluations(state, dataset, report, weights);
  const top10 = greedyCandidates.slice(0, Math.max(10, topK));

  const finalRecs: CandidateRecommendation[] = top10.map((cand) => {
    const nextState = applyDraftAction(state, cand.champion.id);

    let minimaxScore = cand.rawScore;
    let projectedOpponentReply: ProjectedOpponentReply | null = null;

    if (nextState.currentStepIndex < nextState.steps.length) {
      const nextStep = nextState.steps[nextState.currentStepIndex];

      if (nextStep.side === otherSide) {
        // Opponent replies immediately on ply 2: find worst-case top-6 reply
        const oppReplies = buildAllLegalEvaluations(
          nextState,
          dataset,
          report,
          weights
        ).slice(0, 6);

        const bestOppReply = oppReplies[0];
        if (bestOppReply) {
          const threatDelta = bestOppReply.rawScore - 60;
          const penalty = clamp(threatDelta * 0.24, -3, 12);
          minimaxScore = roundTo(clamp(cand.rawScore - penalty, 1, 99), 2);
          projectedOpponentReply = {
            championId: bestOppReply.champion.id,
            championName: bestOppReply.champion.name,
            impactNote: `${bestOppReply.actionType} ${bestOppReply.targetRole} (${bestOppReply.rawScore.toFixed(1)}): ${bestOppReply.reasons[0] ?? 'Best available response'}`,
          };
        }
      } else {
        // Acting side holds consecutive turn (e.g. R1->R2 or B2->B3): check follow-up & upcoming enemy response
        const followUps = buildAllLegalEvaluations(
          nextState,
          dataset,
          report,
          weights
        ).slice(0, 3);
        const bestFollow = followUps[0];
        if (bestFollow) {
          const afterTwo = applyDraftAction(nextState, bestFollow.champion.id);
          const upcomingOtherStepIdx = afterTwo.steps.findIndex(
            (s, idx) => idx >= afterTwo.currentStepIndex && s.side === otherSide
          );
          if (upcomingOtherStepIdx !== -1) {
            const lookState: SeriesDraftState = {
              ...afterTwo,
              currentStepIndex: upcomingOtherStepIdx,
            };
            const oppReplies = buildAllLegalEvaluations(
              lookState,
              dataset,
              report,
              weights
            ).slice(0, 6);
            const bestOppReply = oppReplies[0];
            if (bestOppReply) {
              const followBonus = clamp((bestFollow.rawScore - 60) * 0.1, 0, 3.5);
              const threatPenalty = clamp((bestOppReply.rawScore - 62) * 0.16, -2, 8);
              minimaxScore = roundTo(
                clamp(cand.rawScore + followBonus - threatPenalty, 1, 99),
                2
              );
              projectedOpponentReply = {
                championId: bestOppReply.champion.id,
                championName: bestOppReply.champion.name,
                impactNote: `Follows after ${bestFollow.champion.name} with ${bestOppReply.actionType} ${bestOppReply.targetRole}`,
              };
            }
          }
        }
      }
    }

    const expectedWinDeltaPct = roundTo((minimaxScore - 54) / 11, 2);

    return {
      championId: cand.champion.id,
      championName: cand.champion.name,
      actionType: cand.actionType,
      targetRole: cand.targetRole,
      rawScore: cand.rawScore,
      minimaxScore,
      projectedOpponentReply,
      expectedWinDeltaPct,
      breakdown: cand.breakdown,
      reasons: cand.reasons,
      flexAmbiguityNote: cand.flexAmbiguityNote,
    };
  });

  finalRecs.sort((a, b) => {
    if (b.minimaxScore !== a.minimaxScore) return b.minimaxScore - a.minimaxScore;
    if (b.rawScore !== a.rawScore) return b.rawScore - a.rawScore;
    return a.championId.localeCompare(b.championId);
  });

  return finalRecs.slice(0, Math.max(1, topK));
}

export function getAllAvailableRoles(): readonly Role[] {
  return ALL_ROLES;
}
