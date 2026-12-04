import { describe, expect, it, vi } from 'vitest';
import gridSampleRaw from '../public/sample-data/grid-series-sample.json?raw';
import csvSampleRaw from '../public/sample-data/scrim-telemetry-sample.csv?raw';
import {
  CHAMPIONS,
  CHAMPIONS_BY_ROLE,
  CHAMPION_MAP,
  DEFAULT_RECOMMENDATION_WEIGHTS,
  PRO_DRAFT_SEQUENCE,
  SCOUTING_PRESETS,
  SERIES_SCENARIOS,
  analyzeOpponentScouting,
  applyDraftAction,
  askByokTacticalAdvisor,
  chooseSparringBotAction,
  completeCurrentGameAndAdvance,
  computeSeriesPoolMatrix,
  createInitialSeriesState,
  evaluateTeamComp,
  generateCoachBrief,
  getAllFearlessLockedChampions,
  getChampionById,
  getFearlessLockedChampions,
  getScoutingPresetById,
  getTopRecommendations,
  getUnavailableChampionsForCurrentStep,
  loadSeriesScenario,
  parseScoutingInput,
  resetCurrentGameDraft,
  resolveChampionId,
  undoDraftAction,
} from '../src/engine/index.ts';
import type { RecommendationWeights, Role, SeriesDraftState } from '../src/engine/index.ts';

const ALL_ROLES: readonly Role[] = ['TOP', 'JGL', 'MID', 'BOT', 'SUP'];

describe('Champion Database Integrity', () => {
  it('contains exactly 65 unique champions with 13 per primary role and valid cross-references', () => {
    expect(CHAMPIONS).toHaveLength(65);

    const ids = new Set<string>();
    const monograms = new Set<string>();
    const primaryRoleCounts: Record<Role, number> = {
      TOP: 0,
      JGL: 0,
      MID: 0,
      BOT: 0,
      SUP: 0,
    };

    for (const champ of CHAMPIONS) {
      expect(ids.has(champ.id)).toBe(false);
      ids.add(champ.id);

      expect(monograms.has(champ.monogram)).toBe(false);
      monograms.add(champ.monogram);
      expect(champ.monogram.length).toBeGreaterThanOrEqual(2);
      expect(champ.monogram.length).toBeLessThanOrEqual(3);

      primaryRoleCounts[champ.primaryRole] += 1;
      expect(champ.roles).toContain(champ.primaryRole);

      const shareSum = Object.values(champ.flexShares).reduce(
        (acc, v) => acc + (v ?? 0),
        0
      );
      expect(shareSum).toBeCloseTo(1.0, 2);

      for (const synId of champ.synergiesWith) {
        expect(synId).not.toBe(champ.id);
        expect(CHAMPION_MAP.has(synId)).toBe(true);
      }
      for (const ctrId of champ.countersAgainst) {
        expect(ctrId).not.toBe(champ.id);
        expect(CHAMPION_MAP.has(ctrId)).toBe(true);
      }
    }

    for (const role of ALL_ROLES) {
      expect(primaryRoleCounts[role]).toBe(13);
      expect(CHAMPIONS_BY_ROLE[role].length).toBeGreaterThanOrEqual(13);
    }
  });

  it('resolves champion names, punctuation, and esports aliases cleanly', () => {
    expect(resolveChampionId("K'Sante")).toBe('ksante');
    expect(resolveChampionId('Lee Sin')).toBe('lee_sin');
    expect(resolveChampionId('Renata Glasc')).toBe('renata_glasc');
    expect(resolveChampionId('MonkeyKing')).toBe('wukong');
    expect(resolveChampionId('MF')).toBe('miss_fortune');
    expect(resolveChampionId('nonexistent_champion')).toBeUndefined();
  });
});

describe('Macro Scouting Engine & Shannon Entropy', () => {
  it('computes accurate Shannon entropy, objective rates, and side splits for Apex Horizon', () => {
    const apex = getScoutingPresetById('apex-horizon');
    expect(apex).toBeDefined();
    const report = analyzeOpponentScouting(apex!);

    expect(report.sampleSize).toBe(5);
    expect(report.junglePathing.dominantPattern).toBe('BOT_TO_TOP_FULL');
    expect(report.junglePathing.entropyBits).toBeCloseTo(1.371, 2);
    expect(report.junglePathing.normalizedEntropy).toBeCloseTo(0.59, 2);
    expect(report.junglePathing.predictabilityLabel).toBe('STRUCTURED');

    expect(report.objectives.voidgrubAvg).toBe(4.8);
    expect(report.objectives.voidgrubHighPriorityRate).toBe(1);
    expect(report.objectives.firstDragonRate).toBe(0.2);
    expect(report.objectives.heraldRate).toBe(0.8);
    expect(report.objectives.heraldPlatesAvg).toBe(2.6);
    expect(report.objectives.baronSetupLeadAvgSec).toBe(48);
    expect(report.objectives.crossMapTradeRate).toBe(0.8);

    expect(report.sideSplits.blueGames).toBe(3);
    expect(report.sideSplits.redGames).toBe(2);
    expect(report.sideSplits.redWinRate).toBe(1);
    expect(report.sideSplits.blueWinRate).toBeCloseTo(0.333, 2);

    expect(report.draftMacroDirectives.targetEarlyObjective).toBe('VOIDGRUBS_TOP');
    expect(report.spatialEventsByPhase.EARLY_0_6.length).toBeGreaterThan(0);
    expect(report.spatialEventsByPhase.MID_6_14.length).toBeGreaterThan(0);
    expect(report.spatialEventsByPhase.LATE_14_PLUS.length).toBeGreaterThan(0);
    for (const ev of report.spatialEvents) {
      expect(ev.x).toBeGreaterThanOrEqual(0);
      expect(ev.x).toBeLessThanOrEqual(100);
      expect(ev.y).toBeGreaterThanOrEqual(0);
      expect(ev.y).toBeLessThanOrEqual(100);
    }
  });

  it('detects maximum Shannon entropy (CHAOTIC) for Solaris Five across 4 distinct jungle paths', () => {
    const solaris = getScoutingPresetById('solaris-five');
    expect(solaris).toBeDefined();
    const report = analyzeOpponentScouting(solaris!);

    expect(report.junglePathing.entropyBits).toBeCloseTo(2.0, 3);
    expect(report.junglePathing.normalizedEntropy).toBeCloseTo(1.0, 3);
    expect(report.junglePathing.predictabilityLabel).toBe('CHAOTIC');
    expect(SCOUTING_PRESETS.reduce((acc, p) => acc + p.games.length, 0)).toBe(18);
  });

  it('increases Fearless Vulnerability Index (FVI) monotonically as top comfort picks are locked', () => {
    const apex = getScoutingPresetById('apex-horizon')!;
    const baseReport = analyzeOpponentScouting(apex, new Set());
    const oneLockReport = analyzeOpponentScouting(apex, new Set(['ksante']));
    const twoLockReport = analyzeOpponentScouting(apex, new Set(['ksante', 'rumble']));

    const getTopFvi = (r: ReturnType<typeof analyzeOpponentScouting>) =>
      r.fearlessVulnerability.find((f) => f.role === 'TOP')!;

    const baseTop = getTopFvi(baseReport);
    const oneTop = getTopFvi(oneLockReport);
    const twoTop = getTopFvi(twoLockReport);

    expect(oneTop.fviScore).toBeGreaterThan(baseTop.fviScore);
    expect(twoTop.fviScore).toBeGreaterThan(oneTop.fviScore);
    expect(twoTop.remainingComfortCount).toBe(baseTop.remainingComfortCount - 2);
    expect(twoTop.postPinchWinRate).toBeLessThanOrEqual(twoTop.baselineWinRate);
  });
});

describe('Fearless Draft Engine (Hard, Soft, Standard)', () => {
  it('follows the exact 20-step pro tournament Ban/Pick sequence', () => {
    expect(PRO_DRAFT_SEQUENCE).toHaveLength(20);
    const compact = PRO_DRAFT_SEQUENCE.map(
      (s) => `${s.side[0]}${s.actionType[0]}`
    ).join('-');
    expect(compact).toBe(
      'BB-RB-BB-RB-BB-RB-BP-RP-RP-BP-BP-RP-RB-BB-RB-BB-RP-BP-BP-RP'
    );
  });

  it('enforces 40 locked + 10 banned = 50 unavailable champions in Game 5 Hard Fearless', () => {
    let g5 = loadSeriesScenario('g5-silver-scrapes');
    expect(g5.currentGame).toBe(5);
    expect(g5.fearlessMode).toBe('HARD');
    expect(getAllFearlessLockedChampions(g5).size).toBe(40);
    expect(getFearlessLockedChampions(g5, 'BLUE').size).toBe(40);
    expect(getFearlessLockedChampions(g5, 'RED').size).toBe(40);

    const g5Bans = [
      'jayce',
      'camille',
      'ornn',
      'kennen',
      'gwen',
      'zyra',
      'brand',
      'xin_zhao',
      'wukong',
      'ivern',
    ];
    // Apply Ban Phase 1 (indices 0..5)
    for (let i = 0; i < 6; i++) {
      g5 = applyDraftAction(g5, g5Bans[i]);
    }
    // Apply Pick Phase 1 (indices 6..11)
    const p1 = ['sylas', 'hwei', 'tristana', 'twisted_fate', 'leblanc', 'caitlyn'];
    for (const id of p1) {
      g5 = applyDraftAction(g5, id);
    }
    // Apply Ban Phase 2 (indices 12..15)
    for (let i = 6; i < 10; i++) {
      g5 = applyDraftAction(g5, g5Bans[i]);
    }

    const summary = getUnavailableChampionsForCurrentStep(g5);
    expect(summary.fearlessLocked.size).toBe(40);
    expect(summary.currentBans.size).toBe(10);
    expect(summary.currentPicks.size).toBe(6);
    expect(summary.allUnavailable.size).toBe(56);

    // Rejects Fearless-locked pick
    expect(() => applyDraftAction(g5, 'ksante')).toThrow();
    // Rejects currently banned pick
    expect(() => applyDraftAction(g5, 'jayce')).toThrow();
  });

  it('tracks team-specific locks under Soft Fearless across side swaps and 0 cross-game locks in Standard', () => {
    const hardG5 = loadSeriesScenario('g5-silver-scrapes');
    const softG5: SeriesDraftState = { ...hardG5, fearlessMode: 'SOFT' };

    const blueLocks = getFearlessLockedChampions(softG5, 'BLUE');
    const redLocks = getFearlessLockedChampions(softG5, 'RED');

    // In g5-silver-scrapes, our team (currently BLUE) picked 20 distinct champs across Games 1-4;
    // Opponent (currently RED) picked 20 distinct champs across Games 1-4.
    expect(blueLocks.size).toBe(20);
    expect(redLocks.size).toBe(20);

    // In Game 1, opponent (Red) picked 'rumble', while our team (Blue) picked 'ksante'.
    // Under SOFT Fearless, our team CAN pick 'rumble' in Game 5, but CANNOT pick 'ksante'.
    expect(blueLocks.has('ksante')).toBe(true);
    expect(blueLocks.has('rumble')).toBe(false);
    expect(redLocks.has('rumble')).toBe(true);
    expect(redLocks.has('ksante')).toBe(false);

    const stdG5: SeriesDraftState = { ...hardG5, fearlessMode: 'STANDARD' };
    expect(getFearlessLockedChampions(stdG5, 'BLUE').size).toBe(0);
    expect(getFearlessLockedChampions(stdG5, 'RED').size).toBe(0);
  });

  it('supports undo, reset, game completion advancement, and series pool matrix cliff tracking', () => {
    const apex = getScoutingPresetById('apex-horizon')!;
    let state = createInitialSeriesState({
      format: 'BO5',
      fearlessMode: 'HARD',
      ourSide: 'BLUE',
    });

    state = applyDraftAction(state, 'rumble');
    expect(state.currentStepIndex).toBe(1);
    state = undoDraftAction(state);
    expect(state.currentStepIndex).toBe(0);
    expect(state.steps[0].championId).toBeNull();

    // Auto-play Game 1 completely
    for (let i = 0; i < 20; i++) {
      const { allUnavailable } = getUnavailableChampionsForCurrentStep(state);
      const report = analyzeOpponentScouting(apex, allUnavailable);
      const action = chooseSparringBotAction(state, apex, report);
      expect(action).not.toBeNull();
      state = applyDraftAction(state, action!.championId);
    }

    const g2State = completeCurrentGameAndAdvance(state, 'OUR_TEAM', {
      nextOurSide: 'RED',
    });
    expect(g2State.currentGame).toBe(2);
    expect(g2State.ourSide).toBe('RED');
    expect(g2State.completedGames).toHaveLength(1);
    expect(getAllFearlessLockedChampions(g2State).size).toBe(10);

    const resetState = resetCurrentGameDraft(applyDraftAction(g2State, 'jayce'));
    expect(resetState.currentStepIndex).toBe(0);
    expect(resetState.completedGames).toHaveLength(1);

    const g4 = loadSeriesScenario('g4-match-point');
    const matrix = computeSeriesPoolMatrix(g4, apex, 'OPPONENT');
    expect(matrix.games).toEqual([1, 2, 3, 4, 5]);
    expect(matrix.firstCliffGameByRole.TOP).not.toBeNull();
    const g4TopCell = matrix.cells.find((c) => c.role === 'TOP' && c.gameNumber === 4);
    expect(g4TopCell?.cliffRisk).toBe('CRITICAL');
  });
});

describe('2-Ply Minimax Recommendations & Sparring Bot', () => {
  it('completes an entire 20-step Game 5 Hard Fearless draft via Sparring Bot without illegal picks', () => {
    const apex = getScoutingPresetById('apex-horizon')!;
    let state = loadSeriesScenario('g5-silver-scrapes');
    const preLocked = getAllFearlessLockedChampions(state);
    const chosenIds = new Set<string>();

    for (let step = 0; step < 20; step++) {
      const { allUnavailable } = getUnavailableChampionsForCurrentStep(state);
      const report = analyzeOpponentScouting(apex, allUnavailable);
      const pick = chooseSparringBotAction(state, apex, report);
      expect(pick).not.toBeNull();
      expect(preLocked.has(pick!.championId)).toBe(false);
      expect(chosenIds.has(pick!.championId)).toBe(false);
      chosenIds.add(pick!.championId);
      state = applyDraftAction(state, pick!.championId);
    }

    expect(state.currentStepIndex).toBe(20);
    expect(chosenIds.size).toBe(20);
  });

  it('produces 2-ply minimax lookahead replies and responds to RecommendationWeights changes', () => {
    const apex = getScoutingPresetById('apex-horizon')!;
    const g1 = loadSeriesScenario('g1-fresh');
    const reportG1 = analyzeOpponentScouting(apex);

    const defaultRecs = getTopRecommendations(
      g1,
      apex,
      reportG1,
      DEFAULT_RECOMMENDATION_WEIGHTS,
      8
    );
    expect(defaultRecs.length).toBeGreaterThanOrEqual(5);
    expect(defaultRecs[0].projectedOpponentReply).not.toBeNull();
    expect(defaultRecs[0].minimaxScore).toBeGreaterThan(0);

    // Advance to first Pick step (index 6, Blue Pick 1) to test conservation penalty & macro weights
    let pickPhase = g1;
    const sampleBans = ['ahri', 'syndra', 'leblanc', 'caitlyn', 'jinx', 'lulu'];
    for (const ban of sampleBans) {
      pickPhase = applyDraftAction(pickPhase, ban);
    }

    const pickRecsDefault = getTopRecommendations(
      pickPhase,
      apex,
      reportG1,
      DEFAULT_RECOMMENDATION_WEIGHTS,
      25
    );
    const sTierPick = pickRecsDefault.find((r) => r.championId === 'ksante');
    expect(sTierPick).toBeDefined();
    expect(sTierPick!.breakdown.conservationPenalty).toBeGreaterThan(0);

    // Heavy conservation weight in Game 1 should drop S-tier ace score compared to B/A picks
    const conserveWeights: RecommendationWeights = {
      meta: 0.1,
      synergy: 0.1,
      counter: 0.1,
      macroFit: 0.1,
      poolPinch: 0.05,
      conservation: 0.55,
    };
    const conserveRecs = getTopRecommendations(
      pickPhase,
      apex,
      reportG1,
      conserveWeights,
      65
    );
    const sTierUnderConserve = conserveRecs.find((r) => r.championId === 'ksante');
    expect(sTierUnderConserve).toBeDefined();
    expect(sTierUnderConserve!.rawScore).toBeLessThan(sTierPick!.rawScore);
    expect(getChampionById(conserveRecs[0].championId)?.metaTier).not.toBe('S');

    // Heavy poolPinch weight should surface opponent's top comfort targets on Ban 1
    const pinchWeights: RecommendationWeights = {
      meta: 0.05,
      synergy: 0.05,
      counter: 0.05,
      macroFit: 0.05,
      poolPinch: 0.78,
      conservation: 0.02,
    };
    const pinchBans = getTopRecommendations(g1, apex, reportG1, pinchWeights, 5);
    expect(pinchBans[0].breakdown.poolPinch).toBeGreaterThan(75);

    // Heavy macroFit weight against Ironclad Gaming (DRAGON_BOT) prioritizes bot-river prio picks
    const ironclad = getScoutingPresetById('ironclad-gaming')!;
    const reportIcg = analyzeOpponentScouting(ironclad);
    const macroWeights: RecommendationWeights = {
      meta: 0.05,
      synergy: 0.05,
      counter: 0.05,
      macroFit: 0.75,
      poolPinch: 0.05,
      conservation: 0.05,
    };
    const icgRecs = getTopRecommendations(pickPhase, ironclad, reportIcg, macroWeights, 5);
    expect(icgRecs[0].breakdown.macroFit).toBeGreaterThan(65);
    expect(getChampionById(icgRecs[0].championId)).toBeDefined();
  });

  it('evaluates composition diagnostics and surfaces damage/engage warnings', () => {
    const fullAdNoEngage = evaluateTeamComp(['jayce', 'viego', 'tristana', 'caitlyn', 'pantheon']);
    expect(fullAdNoEngage.adShare).toBe(1);
    expect(fullAdNoEngage.apShare).toBe(0);
    expect(fullAdNoEngage.warnings.some((w) => w.includes('Heavy AD'))).toBe(true);

    const balanced = evaluateTeamComp(['ksante', 'skarner', 'orianna', 'varus', 'rell']);
    expect(balanced.adShare + balanced.apShare + balanced.mixedTrueShare).toBeCloseTo(1, 3);
    expect(balanced.engageRating).toBeGreaterThan(75);
    expect(balanced.warnings).toHaveLength(0);
  });
});

describe('GRID JSON, SkyDraft JSON & CSV Telemetry Ingestion', () => {
  it('parses public/sample-data/grid-series-sample.json cleanly into a valid MacroScoutingReport', () => {
    const parsed = parseScoutingInput(gridSampleRaw, 'grid-series-sample.json');

    expect(parsed.ok).toBe(true);
    expect(parsed.formatDetected).toBe('GRID_SERIES_JSON');
    expect(parsed.errors).toHaveLength(0);
    expect(parsed.dataset?.opponentName).toBe('Obsidian Pulse');
    expect(parsed.dataset?.games).toHaveLength(3);

    const report = analyzeOpponentScouting(parsed.dataset!);
    expect(report.sampleSize).toBe(3);
    expect(report.objectives.voidgrubAvg).toBe(5);
  });

  it('parses public/sample-data/scrim-telemetry-sample.csv cleanly', () => {
    const parsed = parseScoutingInput(csvSampleRaw, 'scrim-telemetry-sample.csv');

    expect(parsed.ok).toBe(true);
    expect(parsed.formatDetected).toBe('TELEMETRY_CSV');
    expect(parsed.errors).toHaveLength(0);
    expect(parsed.dataset?.opponentName).toBe('Crimson Tempest');
    expect(parsed.dataset?.games).toHaveLength(4);
    expect(parsed.warnings).toHaveLength(0);
  });

  it('round-trips native SkyDraft JSON and gracefully handles invalid inputs', () => {
    const vanguard = getScoutingPresetById('vanguard-red')!;
    const roundTrip = parseScoutingInput(JSON.stringify(vanguard), 'vanguard.json');
    expect(roundTrip.ok).toBe(true);
    expect(roundTrip.formatDetected).toBe('SKYDRAFT_JSON');
    expect(roundTrip.dataset?.games).toHaveLength(5);

    const emptyRes = parseScoutingInput('   ');
    expect(emptyRes.ok).toBe(false);
    expect(emptyRes.errors.length).toBeGreaterThan(0);

    const badJson = parseScoutingInput('{ invalid json');
    expect(badJson.ok).toBe(false);
    expect(badJson.errors[0]).toContain('Malformed JSON');

    const badCsv = parseScoutingInput('col_a,col_b\n1,2');
    expect(badCsv.ok).toBe(false);
    expect(badCsv.formatDetected).toBe('TELEMETRY_CSV');
  });
});

describe('Coach Brief Generator & BYOK Tactical Advisor Client', () => {
  it('generates a Markdown coach brief containing computed metrics and series pinch plan', () => {
    const apex = getScoutingPresetById('apex-horizon')!;
    const g4 = loadSeriesScenario('g4-match-point');
    const { allUnavailable } = getUnavailableChampionsForCurrentStep(g4);
    const report = analyzeOpponentScouting(apex, allUnavailable);
    const recs = getTopRecommendations(g4, apex, report, DEFAULT_RECOMMENDATION_WEIGHTS, 5);
    const brief = generateCoachBrief(apex, report, g4, recs);

    expect(brief.title).toContain('Apex Horizon');
    expect(brief.title).toContain('Game 4');
    expect(brief.markdown).toContain('4.8/6 Voidgrub avg');
    expect(brief.markdown).toContain(String(report.junglePathing.entropyBits));
    expect(brief.executiveBullets.length).toBeGreaterThanOrEqual(4);
    expect(brief.priorityBans.length).toBeGreaterThan(0);
    expect(brief.gameByGamePinchPlan).toHaveLength(5);
  });

  it('validates BYOK config cleanly and handles HTTP error responses without throwing', async () => {
    const missingKey = await askByokTacticalAdvisor(
      { endpoint: 'https://api.openai.com/v1', apiKey: '', model: 'gpt-4o-mini' },
      'What should we ban on B4?',
      'Summary'
    );
    expect(missingKey.ok).toBe(false);
    expect(missingKey.error).toContain('API key');

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { message: 'Invalid API key' } }), {
        status: 401,
        statusText: 'Unauthorized',
      })
    );

    const authErr = await askByokTacticalAdvisor(
      { endpoint: 'https://api.openai.com/v1', apiKey: 'sk-test', model: 'gpt-4o-mini' },
      'What should we ban on B4?',
      'Summary'
    );
    expect(authErr.ok).toBe(false);
    expect(authErr.error).toContain('401');

    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: 'Ban Renekton and contest Voidgrubs.' } }],
        }),
        { status: 200 }
      )
    );

    const success = await askByokTacticalAdvisor(
      { endpoint: 'https://api.openai.com/v1', apiKey: 'sk-test', model: 'gpt-4o-mini' },
      'What should we ban on B4?',
      'Summary'
    );
    expect(success.ok).toBe(true);
    expect(success.answer).toContain('Voidgrubs');

    fetchSpy.mockRestore();
  });
});

// Unused scenario array check
it('exposes all 4 instant series scenarios cleanly', () => {
  expect(SERIES_SCENARIOS.map((s) => s.id)).toEqual([
    'g1-fresh',
    'g2-counter-adjust',
    'g4-match-point',
    'g5-silver-scrapes',
  ]);
});
