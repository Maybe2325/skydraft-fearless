export type {
  ByokAdvisorConfig,
  ByokAdvisorResult,
  CandidateRecommendation,
  Champion,
  CoachBrief,
  ComfortPickStat,
  CompArchetype,
  CompDiagnostics,
  CompletedSeriesGame,
  DamageType,
  DraftActionType,
  DraftMacroDirectives,
  DraftPhase,
  DraftStep,
  FearlessMode,
  GameTelemetry,
  JunglePathEntropySummary,
  JunglePathFrequency,
  JunglePathPattern,
  MacroScoutingReport,
  MapPhase,
  MapSpatialEvent,
  MetaTier,
  ObjectiveRates,
  ParseScoutingResult,
  PinchTargetInfo,
  PlayerFearlessVulnerability,
  PlayerPoolProfile,
  PredictabilityLabel,
  ProjectedOpponentReply,
  RecommendationWeights,
  Role,
  RolePriorityTelemetry,
  RoleTelemetryAt14,
  ScoutingInputFormat,
  SeriesDraftState,
  SeriesFormat,
  SeriesPoolCell,
  SeriesPoolMatrix,
  SeriesScenarioPreset,
  Side,
  SideWinRates,
  SpatialEventKind,
  TeamScoutingDataset,
  UnavailablePoolSummary,
} from '../types/domain.ts';

export {
  CHAMPION_MAP,
  CHAMPIONS,
  CHAMPIONS_BY_ROLE,
  getChampionById,
  resolveChampionId,
} from '../data/champions.ts';

export {
  CLOUD9_BLUE_ROSTER,
  SCOUTING_PRESETS,
  getScoutingPresetById,
} from '../data/scoutingPresets.ts';

export {
  SERIES_SCENARIOS,
  TOURNAMENT_DRAFT_SEQUENCE,
  cloneSeriesDraftState,
  createBlankDraftSteps,
  getSeriesScenarioById,
} from '../data/seriesScenarios.ts';

export {
  JUNGLE_PATH_LABELS,
  analyzeOpponentScouting,
  filterSpatialEventsByPhase,
} from './scoutingEngine.ts';

export { parseScoutingInput } from './gridParser.ts';

export {
  PRO_DRAFT_SEQUENCE,
  applyDraftAction,
  assignPartialPicksToRoles,
  assignPicksToRoles,
  completeCurrentGameAndAdvance,
  computeSeriesPoolMatrix,
  createInitialSeriesState,
  getAllFearlessLockedChampions,
  getFearlessLockedChampions,
  getSidePicksAndBans,
  getUnavailableChampionsForCurrentStep,
  loadSeriesScenario,
  resetCurrentGameDraft,
  undoDraftAction,
} from './fearlessEngine.ts';

export {
  DEFAULT_RECOMMENDATION_WEIGHTS,
  evaluateTeamComp,
  getAllAvailableRoles,
  getTopRecommendations,
} from './recommendationEngine.ts';

export { chooseSparringBotAction } from './sparringBot.ts';

export { generateCoachBrief } from './briefGenerator.ts';

export { askByokTacticalAdvisor } from './byokClient.ts';
