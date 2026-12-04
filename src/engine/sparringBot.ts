import { CHAMPIONS } from '../data/champions.ts';
import {
  assignPartialPicksToRoles,
  getSidePicksAndBans,
  getUnavailableChampionsForCurrentStep,
} from './fearlessEngine.ts';
import {
  DEFAULT_RECOMMENDATION_WEIGHTS,
  getTopRecommendations,
} from './recommendationEngine.ts';
import type {
  CandidateRecommendation,
  MacroScoutingReport,
  RecommendationWeights,
  SeriesDraftState,
  TeamScoutingDataset,
} from '../types/domain.ts';

const OPPONENT_BOT_WEIGHTS: RecommendationWeights = {
  meta: 0.21,
  synergy: 0.18,
  counter: 0.18,
  macroFit: 0.21,
  poolPinch: 0.18,
  conservation: 0.04,
};

export function chooseSparringBotAction(
  state: SeriesDraftState,
  dataset: TeamScoutingDataset,
  report: MacroScoutingReport
): CandidateRecommendation | null {
  const step = state.steps[state.currentStepIndex];
  if (!step) return null;

  const isOpponentTurn = step.side !== state.ourSide;
  const weights = isOpponentTurn
    ? OPPONENT_BOT_WEIGHTS
    : DEFAULT_RECOMMENDATION_WEIGHTS;

  const recs = getTopRecommendations(state, dataset, report, weights, 5);
  if (recs.length > 0) {
    return recs[0];
  }

  // Deterministic legal fallback if all strict primary/flex role options were exhausted
  const { allUnavailable } = getUnavailableChampionsForCurrentStep(state);
  const fallback = CHAMPIONS.find((c) => !allUnavailable.has(c.id));
  if (!fallback) return null;

  const { picks } = getSidePicksAndBans(state, step.side);
  const { openRoles } = assignPartialPicksToRoles(picks);

  return {
    championId: fallback.id,
    championName: fallback.name,
    actionType: step.actionType,
    targetRole: openRoles[0] ?? fallback.primaryRole,
    rawScore: 50,
    minimaxScore: 50,
    projectedOpponentReply: null,
    expectedWinDeltaPct: 0,
    breakdown: {
      meta: 50,
      synergy: 50,
      counter: 50,
      macroFit: 50,
      poolPinch: 50,
      conservationPenalty: 0,
    },
    reasons: ['Emergency deep-pool fallback pick/ban'],
    flexAmbiguityNote: null,
  };
}
