import { getChampionById } from '../data/champions.ts';
import {
  TOURNAMENT_DRAFT_SEQUENCE,
  cloneSeriesDraftState,
  createBlankDraftSteps,
  getSeriesScenarioById,
} from '../data/seriesScenarios.ts';
import type {
  CompletedSeriesGame,
  DraftStep,
  FearlessMode,
  Role,
  SeriesDraftState,
  SeriesFormat,
  SeriesPoolCell,
  SeriesPoolMatrix,
  Side,
  TeamScoutingDataset,
  UnavailablePoolSummary,
} from '../types/domain.ts';

export const PRO_DRAFT_SEQUENCE: readonly DraftStep[] = TOURNAMENT_DRAFT_SEQUENCE;

const ALL_ROLES: readonly Role[] = ['TOP', 'JGL', 'MID', 'BOT', 'SUP'];

export function createInitialSeriesState(options?: {
  format?: SeriesFormat;
  fearlessMode?: FearlessMode;
  ourSide?: Side;
  currentGame?: number;
  completedGames?: CompletedSeriesGame[];
}): SeriesDraftState {
  const completed = (options?.completedGames ?? []).map((g) => ({
    ...g,
    bluePicks: { ...g.bluePicks },
    redPicks: { ...g.redPicks },
    blueBans: [...g.blueBans],
    redBans: [...g.redBans],
  }));

  return {
    format: options?.format ?? 'BO5',
    fearlessMode: options?.fearlessMode ?? 'HARD',
    currentGame: options?.currentGame ?? completed.length + 1,
    ourSide: options?.ourSide ?? 'BLUE',
    completedGames: completed,
    steps: createBlankDraftSteps(),
    currentStepIndex: 0,
  };
}

export function getFearlessLockedChampions(
  state: SeriesDraftState,
  forSide: Side
): Set<string> {
  const locked = new Set<string>();
  if (state.fearlessMode === 'STANDARD') {
    return locked;
  }

  if (state.fearlessMode === 'HARD') {
    for (const game of state.completedGames) {
      for (const champId of Object.values(game.bluePicks)) {
        if (champId) locked.add(champId);
      }
      for (const champId of Object.values(game.redPicks)) {
        if (champId) locked.add(champId);
      }
    }
    return locked;
  }

  // SOFT Fearless: only champions previously drafted by the same team now on `forSide`
  const targetIsOurTeam = forSide === state.ourSide;
  for (const game of state.completedGames) {
    const teamWasBlue = targetIsOurTeam
      ? game.ourSide === 'BLUE'
      : game.ourSide === 'RED';
    const teamPicks = teamWasBlue ? game.bluePicks : game.redPicks;
    for (const champId of Object.values(teamPicks)) {
      if (champId) locked.add(champId);
    }
  }
  return locked;
}

export function getAllFearlessLockedChampions(state: SeriesDraftState): Set<string> {
  const locked = new Set<string>();
  if (state.fearlessMode === 'STANDARD') return locked;
  for (const id of getFearlessLockedChampions(state, 'BLUE')) locked.add(id);
  for (const id of getFearlessLockedChampions(state, 'RED')) locked.add(id);
  return locked;
}

export function getUnavailableChampionsForCurrentStep(
  state: SeriesDraftState
): UnavailablePoolSummary {
  const activeStep =
    state.currentStepIndex < state.steps.length
      ? state.steps[state.currentStepIndex]
      : null;

  const fearlessLocked = activeStep
    ? getFearlessLockedChampions(state, activeStep.side)
    : getAllFearlessLockedChampions(state);

  const currentBans = new Set<string>();
  const currentPicks = new Set<string>();

  for (const step of state.steps) {
    if (!step.championId) continue;
    if (step.actionType === 'BAN') currentBans.add(step.championId);
    else currentPicks.add(step.championId);
  }

  const allUnavailable = new Set<string>([
    ...fearlessLocked,
    ...currentBans,
    ...currentPicks,
  ]);

  return {
    fearlessLocked,
    currentBans,
    currentPicks,
    allUnavailable,
  };
}

function generateRolePermutations(roles: readonly Role[]): Role[][] {
  if (roles.length <= 1) return [[...roles]];
  const result: Role[][] = [];
  for (let i = 0; i < roles.length; i++) {
    const current = roles[i];
    const rest = [...roles.slice(0, i), ...roles.slice(i + 1)];
    for (const sub of generateRolePermutations(rest)) {
      result.push([current, ...sub]);
    }
  }
  return result;
}

const ALL_ROLE_PERMUTATIONS: readonly Role[][] = generateRolePermutations(ALL_ROLES);

function scoreChampionInRole(championId: string, role: Role): number {
  const champ = getChampionById(championId);
  if (!champ) return role === 'TOP' ? 0.1 : 0.05;
  const share = champ.flexShares[role];
  if (typeof share === 'number' && share > 0) {
    return share + (champ.primaryRole === role ? 0.15 : 0);
  }
  if (champ.roles.includes(role)) return 0.2;
  return 0.01;
}

export function assignPartialPicksToRoles(championIds: readonly string[]): {
  assigned: Partial<Record<Role, string>>;
  openRoles: Role[];
  assignedByChampion: Record<string, Role>;
} {
  const ids = championIds.slice(0, 5);
  if (ids.length === 0) {
    return {
      assigned: {},
      openRoles: [...ALL_ROLES],
      assignedByChampion: {},
    };
  }

  let bestScore = -1;
  let bestPerm: Role[] = [...ALL_ROLES];

  for (const perm of ALL_ROLE_PERMUTATIONS) {
    let score = 0;
    for (let i = 0; i < ids.length; i++) {
      score += scoreChampionInRole(ids[i], perm[i]);
    }
    if (score > bestScore) {
      bestScore = score;
      bestPerm = perm;
    }
  }

  const assigned: Partial<Record<Role, string>> = {};
  const assignedByChampion: Record<string, Role> = {};
  const occupied = new Set<Role>();

  for (let i = 0; i < ids.length; i++) {
    const role = bestPerm[i];
    assigned[role] = ids[i];
    assignedByChampion[ids[i]] = role;
    occupied.add(role);
  }

  const openRoles = ALL_ROLES.filter((r) => !occupied.has(r));
  return { assigned, openRoles, assignedByChampion };
}

export function assignPicksToRoles(championIds: readonly string[]): Record<Role, string> {
  const { assigned } = assignPartialPicksToRoles(championIds);
  const result = {} as Record<Role, string>;
  for (const role of ALL_ROLES) {
    result[role] = assigned[role] ?? '';
  }
  return result;
}

export function getSidePicksAndBans(
  state: SeriesDraftState,
  side: Side
): { picks: string[]; bans: string[] } {
  const picks: string[] = [];
  const bans: string[] = [];
  for (const step of state.steps) {
    if (step.side !== side || !step.championId) continue;
    if (step.actionType === 'PICK') picks.push(step.championId);
    else bans.push(step.championId);
  }
  return { picks, bans };
}

export function applyDraftAction(
  state: SeriesDraftState,
  championId: string
): SeriesDraftState {
  if (state.currentStepIndex >= state.steps.length) {
    throw new Error('Cannot apply draft action: all 20 draft steps are already complete.');
  }

  const champ = getChampionById(championId);
  if (!champ) {
    throw new Error(`Unknown champion ID "${championId}".`);
  }

  const { fearlessLocked, currentBans, allUnavailable } =
    getUnavailableChampionsForCurrentStep(state);

  if (allUnavailable.has(championId)) {
    const reason = fearlessLocked.has(championId)
      ? `locked under ${state.fearlessMode} Fearless rules`
      : currentBans.has(championId)
        ? 'already banned in this game'
        : 'already picked in this game';
    throw new Error(`Champion "${champ.name}" (${championId}) is unavailable (${reason}).`);
  }

  const next = cloneSeriesDraftState(state);
  next.steps[next.currentStepIndex] = {
    ...next.steps[next.currentStepIndex],
    championId,
  };
  next.currentStepIndex += 1;
  return next;
}

export function undoDraftAction(state: SeriesDraftState): SeriesDraftState {
  if (state.currentStepIndex <= 0) {
    return cloneSeriesDraftState(state);
  }
  const next = cloneSeriesDraftState(state);
  const targetIdx = next.currentStepIndex - 1;
  next.steps[targetIdx] = {
    ...next.steps[targetIdx],
    championId: null,
  };
  next.currentStepIndex = targetIdx;
  return next;
}

export function resetCurrentGameDraft(state: SeriesDraftState): SeriesDraftState {
  return {
    ...cloneSeriesDraftState(state),
    steps: createBlankDraftSteps(),
    currentStepIndex: 0,
  };
}

export function completeCurrentGameAndAdvance(
  state: SeriesDraftState,
  winner: 'OUR_TEAM' | 'OPPONENT',
  options?: { nextOurSide?: Side; keyTakeaway?: string }
): SeriesDraftState {
  if (state.currentStepIndex < state.steps.length || state.steps.some((s) => !s.championId)) {
    throw new Error('Cannot complete game before all 20 draft steps are filled.');
  }

  const blueData = getSidePicksAndBans(state, 'BLUE');
  const redData = getSidePicksAndBans(state, 'RED');

  const completedGame: CompletedSeriesGame = {
    gameNumber: state.currentGame,
    ourSide: state.ourSide,
    winner,
    bluePicks: assignPicksToRoles(blueData.picks),
    redPicks: assignPicksToRoles(redData.picks),
    blueBans: blueData.bans,
    redBans: redData.bans,
    keyTakeaway:
      options?.keyTakeaway ??
      `Game ${state.currentGame} completed (${winner === 'OUR_TEAM' ? 'Our Win' : 'Opponent Win'}).`,
  };

  const maxGames = state.format === 'BO3' ? 3 : 5;
  const completedGames = [
    ...state.completedGames.map((g) => ({
      ...g,
      bluePicks: { ...g.bluePicks },
      redPicks: { ...g.redPicks },
      blueBans: [...g.blueBans],
      redBans: [...g.redBans],
    })),
    completedGame,
  ];

  const nextGameNumber = Math.min(maxGames, state.currentGame + 1);

  return {
    format: state.format,
    fearlessMode: state.fearlessMode,
    currentGame: nextGameNumber,
    ourSide: options?.nextOurSide ?? state.ourSide,
    completedGames,
    steps: createBlankDraftSteps(),
    currentStepIndex: 0,
  };
}

export function loadSeriesScenario(scenarioId: string): SeriesDraftState {
  const found = getSeriesScenarioById(scenarioId);
  if (!found) {
    throw new Error(`Unknown series scenario "${scenarioId}".`);
  }
  return cloneSeriesDraftState(found.state);
}

export function computeSeriesPoolMatrix(
  state: SeriesDraftState,
  dataset: TeamScoutingDataset,
  targetTeam: 'OPPONENT' | 'OUR_TEAM' = 'OPPONENT'
): SeriesPoolMatrix {
  const maxGames = state.format === 'BO3' ? 3 : 5;
  const games = Array.from({ length: maxGames }, (_, i) => i + 1);
  const roster =
    targetTeam === 'OPPONENT' ? dataset.opponentRoster : dataset.ourRoster;
  const teamLabel =
    targetTeam === 'OPPONENT' ? dataset.opponentName : dataset.ourTeamName;

  const cells: SeriesPoolCell[] = [];
  const firstCliffGameByRole = {} as Record<Role, number | null>;

  const livePicksOrBans = new Set<string>();
  for (const step of state.steps) {
    if (step.championId) livePicksOrBans.add(step.championId);
  }

  for (const role of ALL_ROLES) {
    const player = roster.find((p) => p.role === role);
    const comfortPoolIds = (player?.comfortPicks ?? [])
      .filter((c) => {
        const ch = getChampionById(c.championId);
        return c.games >= 2 || ch?.metaTier === 'S' || ch?.metaTier === 'A';
      })
      .map((c) => c.championId);

    const totalComfortSOrA = comfortPoolIds.length;
    firstCliffGameByRole[role] = null;

    for (const gameNumber of games) {
      let lockedEnteringGame: Set<string>;

      if (state.fearlessMode === 'STANDARD') {
        lockedEnteringGame = new Set<string>();
      } else {
        const relevantCompleted = state.completedGames.slice(
          0,
          Math.min(state.completedGames.length, gameNumber - 1)
        );
        const simulatedState: SeriesDraftState = {
          ...state,
          completedGames: relevantCompleted,
        };
        const targetSideForTeam =
          targetTeam === 'OUR_TEAM'
            ? state.ourSide
            : state.ourSide === 'BLUE'
              ? 'RED'
              : 'BLUE';
        lockedEnteringGame = getFearlessLockedChampions(
          simulatedState,
          targetSideForTeam
        );

        // Include live drafted picks/bans if examining the active current game
        if (gameNumber === state.currentGame) {
          for (const id of livePicksOrBans) {
            lockedEnteringGame.add(id);
          }
        }
      }

      let remainingIds = comfortPoolIds.filter((id) => !lockedEnteringGame.has(id));

      // Project forward depletion for future games beyond currentGame
      if (gameNumber > state.currentGame && state.fearlessMode !== 'STANDARD') {
        const futureGamesCount = gameNumber - state.currentGame;
        let projectedLocks = 0;
        for (let stepIdx = 0; stepIdx < futureGamesCount; stepIdx++) {
          if (state.fearlessMode === 'HARD') {
            projectedLocks += (state.currentGame + stepIdx) % 2 === 1 ? 1 : 2;
          } else {
            projectedLocks += 1;
          }
        }
        // Account for live picks already burned in currentGame before simulating ahead
        const liveLockedRemaining = remainingIds.filter(
          (id) => !livePicksOrBans.has(id)
        );
        remainingIds = liveLockedRemaining.slice(
          Math.min(projectedLocks, liveLockedRemaining.length)
        );
      }

      const remainingCount = remainingIds.length;
      const cliffRisk: SeriesPoolCell['cliffRisk'] =
        remainingCount <= 1
          ? 'CRITICAL'
          : remainingCount === 2
            ? 'MODERATE'
            : 'LOW';

      if (cliffRisk === 'CRITICAL' && firstCliffGameByRole[role] === null) {
        firstCliffGameByRole[role] = gameNumber;
      }

      cells.push({
        role,
        gameNumber,
        remainingComfortSOrA: remainingCount,
        totalComfortSOrA,
        remainingComfortIds: remainingIds,
        cliffRisk,
      });
    }
  }

  return {
    teamLabel,
    fearlessMode: state.fearlessMode,
    format: state.format,
    roles: [...ALL_ROLES],
    games,
    cells,
    firstCliffGameByRole,
  };
}
