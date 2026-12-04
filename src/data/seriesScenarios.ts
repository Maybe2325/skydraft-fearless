import type {
  CompletedSeriesGame,
  DraftStep,
  SeriesDraftState,
  SeriesScenarioPreset,
} from '../types/domain.ts';

export const TOURNAMENT_DRAFT_SEQUENCE: readonly DraftStep[] = [
  { index: 0, phase: 'BAN_1', side: 'BLUE', actionType: 'BAN', label: 'Blue Ban 1 (B1)' },
  { index: 1, phase: 'BAN_1', side: 'RED', actionType: 'BAN', label: 'Red Ban 1 (R1)' },
  { index: 2, phase: 'BAN_1', side: 'BLUE', actionType: 'BAN', label: 'Blue Ban 2 (B2)' },
  { index: 3, phase: 'BAN_1', side: 'RED', actionType: 'BAN', label: 'Red Ban 2 (R2)' },
  { index: 4, phase: 'BAN_1', side: 'BLUE', actionType: 'BAN', label: 'Blue Ban 3 (B3)' },
  { index: 5, phase: 'BAN_1', side: 'RED', actionType: 'BAN', label: 'Red Ban 3 (R3)' },
  { index: 6, phase: 'PICK_1', side: 'BLUE', actionType: 'PICK', label: 'Blue Pick 1 (B1)' },
  { index: 7, phase: 'PICK_1', side: 'RED', actionType: 'PICK', label: 'Red Pick 1 (R1)' },
  { index: 8, phase: 'PICK_1', side: 'RED', actionType: 'PICK', label: 'Red Pick 2 (R2)' },
  { index: 9, phase: 'PICK_1', side: 'BLUE', actionType: 'PICK', label: 'Blue Pick 2 (B2)' },
  { index: 10, phase: 'PICK_1', side: 'BLUE', actionType: 'PICK', label: 'Blue Pick 3 (B3)' },
  { index: 11, phase: 'PICK_1', side: 'RED', actionType: 'PICK', label: 'Red Pick 3 (R3)' },
  { index: 12, phase: 'BAN_2', side: 'RED', actionType: 'BAN', label: 'Red Ban 4 (R4)' },
  { index: 13, phase: 'BAN_2', side: 'BLUE', actionType: 'BAN', label: 'Blue Ban 4 (B4)' },
  { index: 14, phase: 'BAN_2', side: 'RED', actionType: 'BAN', label: 'Red Ban 5 (R5)' },
  { index: 15, phase: 'BAN_2', side: 'BLUE', actionType: 'BAN', label: 'Blue Ban 5 (B5)' },
  { index: 16, phase: 'PICK_2', side: 'RED', actionType: 'PICK', label: 'Red Pick 4 (R4)' },
  { index: 17, phase: 'PICK_2', side: 'BLUE', actionType: 'PICK', label: 'Blue Pick 4 (B4)' },
  { index: 18, phase: 'PICK_2', side: 'BLUE', actionType: 'PICK', label: 'Blue Pick 5 (B5)' },
  { index: 19, phase: 'PICK_2', side: 'RED', actionType: 'PICK', label: 'Red Pick 5 (R5)' },
];

export function createBlankDraftSteps(): Array<DraftStep & { championId: string | null }> {
  return TOURNAMENT_DRAFT_SEQUENCE.map((step) => ({
    ...step,
    championId: null,
  }));
}

const SERIES_GAME_1: CompletedSeriesGame = {
  gameNumber: 1,
  ourSide: 'BLUE',
  winner: 'OUR_TEAM',
  bluePicks: {
    TOP: 'ksante',
    JGL: 'skarner',
    MID: 'orianna',
    BOT: 'varus',
    SUP: 'rell',
  },
  redPicks: {
    TOP: 'rumble',
    JGL: 'vi',
    MID: 'azir',
    BOT: 'kalista',
    SUP: 'renata_glasc',
  },
  blueBans: ['ambessa', 'aurora', 'sejuani', 'kaisa', 'nautilus'],
  redBans: ['yone', 'maokai', 'ashe', 'gnar', 'rakan'],
  keyTakeaway:
    'Secured 5 Voidgrubs with Skarner-Orianna-Rell river wombo; opponent lost Rumble/Azir/Kalista/Renata S-tier priority.',
};

const SERIES_GAME_2: CompletedSeriesGame = {
  gameNumber: 2,
  ourSide: 'RED',
  winner: 'OPPONENT',
  bluePicks: {
    TOP: 'ambessa',
    JGL: 'sejuani',
    MID: 'aurora',
    BOT: 'kaisa',
    SUP: 'nautilus',
  },
  redPicks: {
    TOP: 'gnar',
    JGL: 'maokai',
    MID: 'yone',
    BOT: 'ashe',
    SUP: 'rakan',
  },
  blueBans: ['jax', 'taliyah', 'viego', 'braum', 'xayah'],
  redBans: ['renekton', 'lee_sin', 'ezreal', 'leona', 'ahri'],
  keyTakeaway:
    'Opponent executed Ambessa-Aurora-Kai\'Sa dive around top river; both Ambessa and Nautilus are now Fearless-locked.',
};

const SERIES_GAME_3: CompletedSeriesGame = {
  gameNumber: 3,
  ourSide: 'BLUE',
  winner: 'OUR_TEAM',
  bluePicks: {
    TOP: 'jax',
    JGL: 'viego',
    MID: 'taliyah',
    BOT: 'xayah',
    SUP: 'braum',
  },
  redPicks: {
    TOP: 'renekton',
    JGL: 'lee_sin',
    MID: 'ahri',
    BOT: 'ezreal',
    SUP: 'leona',
  },
  blueBans: ['aatrox', 'nocturne', 'syndra', 'jhin', 'alistar'],
  redBans: ['gragas', 'nidalee', 'corki', 'miss_fortune', 'poppy'],
  keyTakeaway:
    'Braum-Xayah neutralized enemy Lee/Renekton dive; 30 unique champions locked entering Game 4 with opponent TOP/SUP hitting pool cliff.',
};

const SERIES_GAME_4: CompletedSeriesGame = {
  gameNumber: 4,
  ourSide: 'RED',
  winner: 'OPPONENT',
  bluePicks: {
    TOP: 'aatrox',
    JGL: 'nocturne',
    MID: 'syndra',
    BOT: 'jhin',
    SUP: 'alistar',
  },
  redPicks: {
    TOP: 'gragas',
    JGL: 'nidalee',
    MID: 'corki',
    BOT: 'miss_fortune',
    SUP: 'poppy',
  },
  blueBans: ['jayce', 'zyra', 'hwei', 'caitlyn', 'neeko'],
  redBans: ['ornn', 'xin_zhao', 'sylas', 'smolder', 'bard'],
  keyTakeaway:
    'Nocturne-Syndra pick execution forced Silver Scrapes Game 5 with 40 Hard Fearless locks across the series.',
};

function cloneCompletedGame(game: CompletedSeriesGame): CompletedSeriesGame {
  return {
    ...game,
    bluePicks: { ...game.bluePicks },
    redPicks: { ...game.redPicks },
    blueBans: [...game.blueBans],
    redBans: [...game.redBans],
  };
}

export function cloneSeriesDraftState(state: SeriesDraftState): SeriesDraftState {
  return {
    ...state,
    completedGames: state.completedGames.map(cloneCompletedGame),
    steps: state.steps.map((s) => ({ ...s })),
  };
}

export const SERIES_SCENARIOS: readonly SeriesScenarioPreset[] = [
  {
    id: 'g1-fresh',
    name: 'Game 1 Fresh Opener',
    subtitle: 'Bo5 Hard Fearless · 0 Fearless locks · Blue side priority open',
    recommendedDatasetId: 'apex-horizon',
    state: {
      format: 'BO5',
      fearlessMode: 'HARD',
      currentGame: 1,
      ourSide: 'BLUE',
      completedGames: [],
      steps: createBlankDraftSteps(),
      currentStepIndex: 0,
    },
  },
  {
    id: 'g2-counter-adjust',
    name: 'Game 2 Red-Side Counter Prep',
    subtitle: 'Bo5 Hard Fearless · 10 Fearless locks · Red R5 counterpick leverage',
    recommendedDatasetId: 'apex-horizon',
    state: {
      format: 'BO5',
      fearlessMode: 'HARD',
      currentGame: 2,
      ourSide: 'RED',
      completedGames: [SERIES_GAME_1],
      steps: createBlankDraftSteps(),
      currentStepIndex: 0,
    },
  },
  {
    id: 'g4-match-point',
    name: 'Game 4 Match Point Crucible',
    subtitle: 'Bo5 Hard Fearless · 30 Fearless locks · Opponent TOP/SUP hitting pool cliff',
    recommendedDatasetId: 'apex-horizon',
    state: {
      format: 'BO5',
      fearlessMode: 'HARD',
      currentGame: 4,
      ourSide: 'BLUE',
      completedGames: [SERIES_GAME_1, SERIES_GAME_2, SERIES_GAME_3],
      steps: createBlankDraftSteps(),
      currentStepIndex: 0,
    },
  },
  {
    id: 'g5-silver-scrapes',
    name: 'Game 5 Silver Scrapes Decider',
    subtitle: 'Bo5 Hard Fearless · 40 Fearless locks · Deep-pool adaptation & B-tier pivots',
    recommendedDatasetId: 'apex-horizon',
    state: {
      format: 'BO5',
      fearlessMode: 'HARD',
      currentGame: 5,
      ourSide: 'BLUE',
      completedGames: [SERIES_GAME_1, SERIES_GAME_2, SERIES_GAME_3, SERIES_GAME_4],
      steps: createBlankDraftSteps(),
      currentStepIndex: 0,
    },
  },
];

export function getSeriesScenarioById(id: string): SeriesScenarioPreset | undefined {
  return SERIES_SCENARIOS.find((s) => s.id === id);
}
