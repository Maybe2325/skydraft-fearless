export type Role = 'TOP' | 'JGL' | 'MID' | 'BOT' | 'SUP';

export type Side = 'BLUE' | 'RED';

export type SeriesFormat = 'BO3' | 'BO5';

export type FearlessMode = 'HARD' | 'SOFT' | 'STANDARD';

export type DamageType = 'AD' | 'AP' | 'MIXED' | 'TRUE';

export type CompArchetype =
  | 'DIVE'
  | 'FRONT_TO_BACK'
  | 'POKE_SIEGE'
  | 'PICK_SKIRMISH'
  | 'SPLIT_131';

export type MetaTier = 'S' | 'A' | 'B' | 'C';

export interface Champion {
  id: string;
  name: string;
  /** 2-3 uppercase tactical monogram (Riot-IP-safe identifier). */
  monogram: string;
  roles: Role[];
  primaryRole: Role;
  flexShares: Partial<Record<Role, number>>;
  damageType: DamageType;
  archetypes: CompArchetype[];
  metaTier: MetaTier;
  /** Competitive strength & priority metrics on a [0..100] scale. */
  basePower: number;
  earlyPriority: number;
  scalingScore: number;
  engageScore: number;
  peelScore: number;
  objectiveSpeed: number;
  waveclearScore: number;
  synergiesWith: string[];
  countersAgainst: string[];
  tacticalNote: string;
}

export type JunglePathPattern =
  | 'BOT_TO_TOP_FULL'
  | 'TOP_TO_BOT_FULL'
  | 'RAPTOR_INVADE_MID'
  | 'THREE_CAMP_BOT_GANK'
  | 'THREE_CAMP_TOP_GANK'
  | 'VERTICAL_TOPSIDE';

export type MapPhase = 'EARLY_0_6' | 'MID_6_14' | 'LATE_14_PLUS';

export type SpatialEventKind =
  | 'JUNGLE_PATH'
  | 'VISION_CLUSTER'
  | 'SKIRMISH_ZONE'
  | 'OBJECTIVE_SETUP';

/**
 * Normalized Summoner's Rift coordinates on [0..100, 0..100].
 * Origin (0,0) = Top-Left (Top Lane / Baron corner), (100,100) = Bottom-Right (Bot Lane / Dragon corner).
 * Blue Nexus ~ (8, 92), Red Nexus ~ (92, 8), Baron/Grub Pit ~ (33, 33), Dragon Pit ~ (67, 67).
 */
export interface MapSpatialEvent {
  id: string;
  x: number;
  y: number;
  endX?: number;
  endY?: number;
  phase: MapPhase;
  kind: SpatialEventKind;
  side: Side;
  intensity: number;
  label: string;
  timestampLabel: string;
}

export interface RoleTelemetryAt14 {
  gd14: number;
  xpd14: number;
  csd14: number;
  roamCount: number;
  soloKills: number;
  firstTowerParticipation: boolean;
}

export interface GameTelemetry {
  gameId: string;
  patch: string;
  opponentSide: Side;
  win: boolean;
  durationSec: number;
  junglePath: JunglePathPattern;
  voidgrubsTaken: number;
  firstDragonTaken: boolean;
  firstDragonTimeSec: number | null;
  heraldTaken: boolean;
  heraldPlates: number;
  baronSetupLeadSec: number;
  crossMapTradeSuccess: boolean;
  opponentPicks: Record<Role, string>;
  opponentBans: string[];
  ourPicks: Record<Role, string>;
  ourBans: string[];
  opponentRoleDeltasAt14: Record<Role, RoleTelemetryAt14>;
  spatialEvents: MapSpatialEvent[];
}

export interface ComfortPickStat {
  championId: string;
  games: number;
  wins: number;
  gd14Avg: number;
  kda: number;
}

export interface PlayerPoolProfile {
  role: Role;
  playerName: string;
  signatureStyle: string;
  comfortPicks: ComfortPickStat[];
}

export interface TeamScoutingDataset {
  id: string;
  opponentName: string;
  opponentShort: string;
  region: string;
  macroIdentityTag: string;
  summary: string;
  ourTeamName: string;
  ourRoster: PlayerPoolProfile[];
  opponentRoster: PlayerPoolProfile[];
  games: GameTelemetry[];
}

export interface JunglePathFrequency {
  pattern: JunglePathPattern;
  label: string;
  count: number;
  share: number;
  winRate: number;
}

export type PredictabilityLabel =
  | 'HIGHLY_PREDICTABLE'
  | 'STRUCTURED'
  | 'ADAPTIVE'
  | 'CHAOTIC';

export interface JunglePathEntropySummary {
  frequencies: JunglePathFrequency[];
  dominantPattern: JunglePathPattern;
  entropyBits: number;
  maxEntropyBits: number;
  normalizedEntropy: number;
  predictabilityLabel: PredictabilityLabel;
}

export interface ObjectiveRates {
  voidgrubAvg: number;
  voidgrubHighPriorityRate: number;
  firstDragonRate: number;
  firstDragonAvgTimeSec: number | null;
  heraldRate: number;
  heraldPlatesAvg: number;
  baronSetupLeadAvgSec: number;
  crossMapTradeRate: number;
}

export interface SideWinRates {
  totalGames: number;
  overallWinRate: number;
  blueGames: number;
  blueWins: number;
  blueWinRate: number;
  redGames: number;
  redWins: number;
  redWinRate: number;
}

export interface RolePriorityTelemetry {
  role: Role;
  avgGd14: number;
  avgXpd14: number;
  avgCsd14: number;
  avgRoams: number;
  soloKillRate: number;
  firstTowerParticipationRate: number;
  priorityRank: number;
  resourceShareLabel: 'STRONG_SIDE' | 'NEUTRAL' | 'WEAK_SIDE';
}

export interface PinchTargetInfo {
  championId: string;
  championName: string;
  games: number;
  winRate: number;
  isLocked: boolean;
}

export interface PlayerFearlessVulnerability {
  role: Role;
  playerName: string;
  signatureStyle: string;
  fviScore: number;
  baselineWinRate: number;
  postPinchWinRate: number;
  poolCliffAfterLocks: number;
  remainingComfortCount: number;
  totalComfortCount: number;
  pinchPriorityRank: number;
  topPinchTargets: PinchTargetInfo[];
}

export interface DraftMacroDirectives {
  targetEarlyObjective: 'VOIDGRUBS_TOP' | 'DRAGON_BOT' | 'BALANCED';
  punishJunglePath: JunglePathPattern;
  preferEarlyLanePrioRoles: Role[];
  preferArchetypes: CompArchetype[];
  denyArchetypes: CompArchetype[];
  topPinchRoles: Role[];
  macroSummaryNotes: string[];
}

export interface MacroScoutingReport {
  datasetId: string;
  opponentName: string;
  sampleSize: number;
  unavailableCount: number;
  junglePathing: JunglePathEntropySummary;
  objectives: ObjectiveRates;
  sideSplits: SideWinRates;
  roleTelemetry: RolePriorityTelemetry[];
  fearlessVulnerability: PlayerFearlessVulnerability[];
  spatialEvents: MapSpatialEvent[];
  spatialEventsByPhase: Record<MapPhase, MapSpatialEvent[]>;
  draftMacroDirectives: DraftMacroDirectives;
}

export type DraftPhase = 'BAN_1' | 'PICK_1' | 'BAN_2' | 'PICK_2';

export type DraftActionType = 'BAN' | 'PICK';

export interface DraftStep {
  index: number;
  phase: DraftPhase;
  side: Side;
  actionType: DraftActionType;
  label: string;
}

export interface CompletedSeriesGame {
  gameNumber: number;
  ourSide: Side;
  winner: 'OUR_TEAM' | 'OPPONENT';
  bluePicks: Record<Role, string>;
  redPicks: Record<Role, string>;
  blueBans: string[];
  redBans: string[];
  keyTakeaway: string;
}

export interface SeriesDraftState {
  format: SeriesFormat;
  fearlessMode: FearlessMode;
  currentGame: number;
  ourSide: Side;
  completedGames: CompletedSeriesGame[];
  steps: Array<DraftStep & { championId: string | null }>;
  currentStepIndex: number;
}

export interface UnavailablePoolSummary {
  fearlessLocked: Set<string>;
  currentBans: Set<string>;
  currentPicks: Set<string>;
  allUnavailable: Set<string>;
}

export interface RecommendationWeights {
  meta: number;
  synergy: number;
  counter: number;
  macroFit: number;
  poolPinch: number;
  conservation: number;
}

export interface ProjectedOpponentReply {
  championId: string;
  championName: string;
  impactNote: string;
}

export interface CandidateRecommendation {
  championId: string;
  championName: string;
  actionType: DraftActionType;
  targetRole: Role;
  rawScore: number;
  minimaxScore: number;
  projectedOpponentReply: ProjectedOpponentReply | null;
  expectedWinDeltaPct: number;
  breakdown: {
    meta: number;
    synergy: number;
    counter: number;
    macroFit: number;
    poolPinch: number;
    conservationPenalty: number;
  };
  reasons: string[];
  flexAmbiguityNote: string | null;
}

export interface CompDiagnostics {
  adShare: number;
  apShare: number;
  mixedTrueShare: number;
  engageRating: number;
  peelRating: number;
  earlyPrioRating: number;
  scalingRating: number;
  waveclearRating: number;
  dominantArchetype: CompArchetype;
  warnings: string[];
}

export interface SeriesPoolCell {
  role: Role;
  gameNumber: number;
  remainingComfortSOrA: number;
  totalComfortSOrA: number;
  remainingComfortIds: string[];
  cliffRisk: 'LOW' | 'MODERATE' | 'CRITICAL';
}

export interface SeriesPoolMatrix {
  teamLabel: string;
  fearlessMode: FearlessMode;
  format: SeriesFormat;
  roles: Role[];
  games: number[];
  cells: SeriesPoolCell[];
  firstCliffGameByRole: Record<Role, number | null>;
}

export interface SeriesScenarioPreset {
  id: string;
  name: string;
  subtitle: string;
  recommendedDatasetId: string;
  state: SeriesDraftState;
}

export type ScoutingInputFormat =
  | 'GRID_SERIES_JSON'
  | 'SKYDRAFT_JSON'
  | 'TELEMETRY_CSV'
  | 'UNKNOWN';

export interface ParseScoutingResult {
  ok: boolean;
  formatDetected: ScoutingInputFormat;
  dataset?: TeamScoutingDataset;
  errors: string[];
  warnings: string[];
}

export interface CoachBrief {
  title: string;
  markdown: string;
  executiveBullets: string[];
  priorityBans: string[];
  priorityPicks: string[];
  gameByGamePinchPlan: string[];
}

export interface ByokAdvisorConfig {
  endpoint: string;
  apiKey: string;
  model: string;
}

export interface ByokAdvisorResult {
  ok: boolean;
  answer: string;
  error?: string;
}
