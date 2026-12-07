import './styles/index.css';
import {
  DEFAULT_RECOMMENDATION_WEIGHTS,
  SCOUTING_PRESETS,
  SERIES_SCENARIOS,
  analyzeOpponentScouting,
  applyDraftAction,
  askByokTacticalAdvisor,
  chooseSparringBotAction,
  completeCurrentGameAndAdvance,
  generateCoachBrief,
  getTopRecommendations,
  getUnavailableChampionsForCurrentStep,
  loadSeriesScenario,
  parseScoutingInput,
  resetCurrentGameDraft,
  undoDraftAction,
  type ByokAdvisorConfig,
  type FearlessMode,
  type MacroScoutingReport,
  type RecommendationWeights,
  type SeriesDraftState,
  type SeriesFormat,
  type TeamScoutingDataset,
} from './engine/index.ts';
import {
  renderCoachBriefView,
  type CoachBriefUiState,
} from './components/coachBriefView.ts';
import {
  renderDraftLabView,
  type DraftLabUiState,
} from './components/draftLabView.ts';
import { renderPoolMatrixView } from './components/poolMatrixView.ts';
import type { RiftPhaseFilter } from './components/riftMapSvg.ts';
import { escapeHtml } from './components/roleIcons.ts';
import { renderScoutingView } from './components/scoutingView.ts';

type WorkbenchTab = 'scouting' | 'draft-lab' | 'pool-matrix' | 'coach-brief';

const BYOK_STORAGE_KEY = 'skydraft.byok.v1';

function loadByokFromSession(): ByokAdvisorConfig {
  const defaults: ByokAdvisorConfig = {
    endpoint: 'https://api.openai.com/v1',
    apiKey: '',
    model: 'gpt-4o-mini',
  };
  try {
    const raw = window.sessionStorage.getItem(BYOK_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<ByokAdvisorConfig>;
    return {
      endpoint: typeof parsed.endpoint === 'string' ? parsed.endpoint : defaults.endpoint,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : defaults.apiKey,
      model: typeof parsed.model === 'string' ? parsed.model : defaults.model,
    };
  } catch {
    return defaults;
  }
}

function saveByokToSession(config: ByokAdvisorConfig): void {
  try {
    window.sessionStorage.setItem(BYOK_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

interface AppState {
  activeTab: WorkbenchTab;
  datasets: TeamScoutingDataset[];
  selectedDatasetId: string;
  selectedScenarioId: string;
  seriesState: SeriesDraftState;
  weights: RecommendationWeights;
  riftPhaseFilter: RiftPhaseFilter;
  selectedEventId: string | null;
  draftLabUi: DraftLabUiState;
  coachBriefUi: CoachBriefUiState;
}

const initialScenarioId = SERIES_SCENARIOS[0]?.id ?? 'g1-fresh';

const appState: AppState = {
  activeTab: 'scouting',
  datasets: [...SCOUTING_PRESETS],
  selectedDatasetId: SCOUTING_PRESETS[0]?.id ?? 'apex-horizon',
  selectedScenarioId: initialScenarioId,
  seriesState: loadSeriesScenario(initialScenarioId),
  weights: { ...DEFAULT_RECOMMENDATION_WEIGHTS },
  riftPhaseFilter: 'ALL',
  selectedEventId: null,
  draftLabUi: {
    roleFilter: 'ALL',
    searchQuery: '',
    hideUnavailable: false,
    sparringBotEnabled: true,
    lastBotMessage: null,
  },
  coachBriefUi: {
    importPayloadText: '',
    importFileName: null,
    lastParseResult: null,
    byokConfig: loadByokFromSession(),
    byokQuestion: '',
    byokResult: null,
    byokLoading: false,
  },
};

function getActiveDataset(): TeamScoutingDataset {
  return (
    appState.datasets.find((d) => d.id === appState.selectedDatasetId) ??
    appState.datasets[0]
  );
}

function getActiveReport(): MacroScoutingReport {
  const dataset = getActiveDataset();
  const { allUnavailable } = getUnavailableChampionsForCurrentStep(appState.seriesState);
  return analyzeOpponentScouting(dataset, allUnavailable);
}

function mountShell(root: HTMLElement): void {
  root.innerHTML = `
    <div class="workbench-shell">
      <header class="workbench-header no-print">
        <div class="brand-cluster">
          <div class="brand-mark" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 32 32" fill="none">
              <rect width="32" height="32" rx="6" fill="hsl(214, 24%, 13%)" stroke="hsla(210, 24%, 88%, 0.14)" />
              <path d="M16 5L26 24L16 19.5L6 24L16 5Z" fill="hsl(197, 100%, 47%)" />
              <path d="M16 10.5L21 20L16 17.5L11 20L16 10.5Z" fill="hsl(214, 24%, 10%)" />
            </svg>
          </div>
          <div class="brand-text">
            <h1 class="brand-title">SkyDraft</h1>
            <p class="brand-subtitle">Macro Scouting &amp; Multi-Game Fearless Draft Workbench</p>
          </div>
        </div>

        <div class="header-controls">
          <div class="control-group">
            <label for="select-opponent-dataset" class="control-label">Opponent</label>
            <select id="select-opponent-dataset" class="select-input"></select>
          </div>

          <div class="control-group">
            <label for="select-series-scenario" class="control-label">Scenario</label>
            <select id="select-series-scenario" class="select-input"></select>
          </div>

          <div class="control-group">
            <label for="select-series-format" class="control-label">Format</label>
            <select id="select-series-format" class="select-input mono-num">
              <option value="BO5">BO5</option>
              <option value="BO3">BO3</option>
            </select>
          </div>

          <div class="control-group">
            <label for="select-fearless-mode" class="control-label">Ruleset</label>
            <select id="select-fearless-mode" class="select-input">
              <option value="HARD">Hard Fearless</option>
              <option value="SOFT">Soft Fearless</option>
              <option value="STANDARD">Standard</option>
            </select>
          </div>

          <button type="button" id="btn-toggle-our-side" class="btn-side-toggle mono-num">
            Our Side: BLUE
          </button>

          <div id="badge-unavailable-summary" class="unavailable-pill mono-num" title="Active Fearless locks, bans, and picks in current draft step">
            0 Fearless · 0 Ban · 0 Pick (0 Locked)
          </div>
        </div>
      </header>

      <nav class="workbench-tabs no-print" aria-label="Workbench Views">
        <button type="button" id="tab-scouting" class="tab-btn" role="tab" aria-controls="panel-scouting">
          <span class="tab-kbd mono-num">1</span> Macro Scouting
        </button>
        <button type="button" id="tab-draft-lab" class="tab-btn" role="tab" aria-controls="panel-draft-lab">
          <span class="tab-kbd mono-num">2</span> Fearless Draft Lab
        </button>
        <button type="button" id="tab-pool-matrix" class="tab-btn" role="tab" aria-controls="panel-pool-matrix">
          <span class="tab-kbd mono-num">3</span> Series Pool Matrix
        </button>
        <button type="button" id="tab-coach-brief" class="tab-btn" role="tab" aria-controls="panel-coach-brief">
          <span class="tab-kbd mono-num">4</span> Coach Brief &amp; Data I/O
        </button>
      </nav>

      <main class="workbench-main">
        <section id="panel-scouting" class="tab-panel" role="tabpanel" aria-labelledby="tab-scouting"></section>
        <section id="panel-draft-lab" class="tab-panel" role="tabpanel" aria-labelledby="tab-draft-lab" hidden></section>
        <section id="panel-pool-matrix" class="tab-panel" role="tabpanel" aria-labelledby="tab-pool-matrix" hidden></section>
        <section id="panel-coach-brief" class="tab-panel" role="tabpanel" aria-labelledby="tab-coach-brief" hidden></section>
      </main>

      <footer class="workbench-footer no-print">
        <p class="legal-notice">
          SkyDraft isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
        </p>
        <p class="footer-meta mono-num">
          SkyDraft · MIT License · 100% Client-Side Deterministic Engine
        </p>
      </footer>
    </div>
  `;
}

function syncHeaderAndTabs(): void {
  const oppSelect = document.querySelector<HTMLSelectElement>('#select-opponent-dataset');
  if (oppSelect) {
    oppSelect.innerHTML = appState.datasets
      .map(
        (d) =>
          `<option value="${escapeHtml(d.id)}">${escapeHtml(d.opponentName)} (${escapeHtml(d.region)})</option>`
      )
      .join('');
    oppSelect.value = appState.selectedDatasetId;
  }

  const scenSelect = document.querySelector<HTMLSelectElement>('#select-series-scenario');
  if (scenSelect) {
    const customOption =
      appState.selectedScenarioId === 'custom'
        ? `<option value="custom">Custom / Live Series (G${appState.seriesState.currentGame})</option>`
        : '';
    scenSelect.innerHTML =
      SERIES_SCENARIOS.map(
        (s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`
      ).join('') + customOption;
    scenSelect.value = appState.selectedScenarioId;
  }

  const formatSelect = document.querySelector<HTMLSelectElement>('#select-series-format');
  if (formatSelect) formatSelect.value = appState.seriesState.format;

  const modeSelect = document.querySelector<HTMLSelectElement>('#select-fearless-mode');
  if (modeSelect) modeSelect.value = appState.seriesState.fearlessMode;

  const sideBtn = document.querySelector<HTMLButtonElement>('#btn-toggle-our-side');
  if (sideBtn) {
    sideBtn.textContent = `Our Side: ${appState.seriesState.ourSide}`;
    sideBtn.classList.toggle('is-blue', appState.seriesState.ourSide === 'BLUE');
    sideBtn.classList.toggle('is-red', appState.seriesState.ourSide === 'RED');
  }

  const badge = document.querySelector<HTMLElement>('#badge-unavailable-summary');
  if (badge) {
    const { fearlessLocked, currentBans, currentPicks, allUnavailable } =
      getUnavailableChampionsForCurrentStep(appState.seriesState);
    badge.textContent = `${fearlessLocked.size} Fearless · ${currentBans.size} Ban · ${currentPicks.size} Pick (${allUnavailable.size} Locked)`;
  }

  const tabs: WorkbenchTab[] = ['scouting', 'draft-lab', 'pool-matrix', 'coach-brief'];
  tabs.forEach((t) => {
    const btn = document.querySelector<HTMLButtonElement>(`#tab-${t}`);
    const panel = document.querySelector<HTMLElement>(`#panel-${t}`);
    const isActive = appState.activeTab === t;
    btn?.classList.toggle('is-active', isActive);
    btn?.setAttribute('aria-selected', String(isActive));
    if (panel) {
      panel.hidden = !isActive;
    }
  });
}

function renderActivePanel(): void {
  const dataset = getActiveDataset();
  const report = getActiveReport();

  if (appState.activeTab === 'scouting') {
    const panel = document.querySelector<HTMLElement>('#panel-scouting');
    if (panel) {
      renderScoutingView(
        panel,
        dataset,
        report,
        appState.riftPhaseFilter,
        appState.selectedEventId,
        {
          onPhaseChange: (phase) => {
            appState.riftPhaseFilter = phase;
            appState.selectedEventId = null;
            renderActivePanel();
          },
          onSelectEvent: (eventId) => {
            appState.selectedEventId = eventId;
          },
          onJumpToDraft: () => {
            appState.activeTab = 'draft-lab';
            refreshApp();
          },
        }
      );
    }
  } else if (appState.activeTab === 'draft-lab') {
    const panel = document.querySelector<HTMLElement>('#panel-draft-lab');
    if (panel) {
      renderDraftLabView(
        panel,
        appState.seriesState,
        dataset,
        report,
        appState.weights,
        appState.draftLabUi,
        {
          onApplyChampion: handleApplyChampionWithBot,
          onBotStep: handleManualBotStep,
          onUndoStep: handleUndoStep,
          onResetGame: handleResetGame,
          onCompleteGame: handleCompleteGame,
          onToggleSparringBot: (enabled) => {
            appState.draftLabUi.sparringBotEnabled = enabled;
            if (!enabled) appState.draftLabUi.lastBotMessage = null;
          },
          onRoleFilterChange: (role) => {
            appState.draftLabUi.roleFilter = role;
          },
          onSearchChange: (query) => {
            appState.draftLabUi.searchQuery = query;
          },
          onToggleHideUnavailable: (hide) => {
            appState.draftLabUi.hideUnavailable = hide;
          },
          onWeightChange: (key, val) => {
            appState.weights[key] = val;
          },
          onResetWeights: () => {
            appState.weights = { ...DEFAULT_RECOMMENDATION_WEIGHTS };
            renderActivePanel();
          },
        }
      );
    }
  } else if (appState.activeTab === 'pool-matrix') {
    const panel = document.querySelector<HTMLElement>('#panel-pool-matrix');
    if (panel) {
      renderPoolMatrixView(panel, appState.seriesState, dataset);
    }
  } else if (appState.activeTab === 'coach-brief') {
    const panel = document.querySelector<HTMLElement>('#panel-coach-brief');
    if (panel) {
      renderCoachBriefView(
        panel,
        dataset,
        report,
        appState.seriesState,
        appState.weights,
        appState.coachBriefUi,
        {
          onImportPayloadChange: (text) => {
            appState.coachBriefUi.importPayloadText = text;
          },
          onParseAndApply: handleParseAndApply,
          onLoadSample: handleLoadSample,
          onByokConfigChange: (cfg) => {
            appState.coachBriefUi.byokConfig = cfg;
            saveByokToSession(cfg);
          },
          onByokQuestionChange: (q) => {
            appState.coachBriefUi.byokQuestion = q;
          },
          onAskByok: handleAskByok,
        }
      );
    }
  }
}

function refreshApp(): void {
  syncHeaderAndTabs();
  renderActivePanel();
}

function handleApplyChampionWithBot(championId: string): void {
  if (appState.seriesState.currentStepIndex >= appState.seriesState.steps.length) {
    return;
  }

  const dataset = getActiveDataset();
  let nextState = applyDraftAction(appState.seriesState, championId);
  const botLogs: string[] = [];

  if (appState.draftLabUi.sparringBotEnabled) {
    while (
      nextState.currentStepIndex < nextState.steps.length &&
      nextState.steps[nextState.currentStepIndex].side !== nextState.ourSide
    ) {
      const step = nextState.steps[nextState.currentStepIndex];
      const { allUnavailable } = getUnavailableChampionsForCurrentStep(nextState);
      const report = analyzeOpponentScouting(dataset, allUnavailable);
      const botPick = chooseSparringBotAction(nextState, dataset, report);
      if (!botPick) break;
      botLogs.push(`${step.side} ${step.actionType}: ${botPick.championName}`);
      nextState = applyDraftAction(nextState, botPick.championId);
    }
  }

  appState.seriesState = nextState;
  appState.selectedScenarioId = 'custom';
  appState.draftLabUi.lastBotMessage =
    botLogs.length > 0 ? `Bot replied → ${botLogs.join(' · ')}` : null;
  refreshApp();
}

function handleManualBotStep(): void {
  if (appState.seriesState.currentStepIndex >= appState.seriesState.steps.length) {
    return;
  }
  const dataset = getActiveDataset();
  const step = appState.seriesState.steps[appState.seriesState.currentStepIndex];
  const { allUnavailable } = getUnavailableChampionsForCurrentStep(appState.seriesState);
  const report = analyzeOpponentScouting(dataset, allUnavailable);
  const choice = chooseSparringBotAction(appState.seriesState, dataset, report);
  if (!choice) return;

  appState.seriesState = applyDraftAction(appState.seriesState, choice.championId);
  appState.selectedScenarioId = 'custom';
  appState.draftLabUi.lastBotMessage = `Auto-filled ${step.label} → ${choice.championName}`;
  refreshApp();
}

function handleUndoStep(): void {
  appState.seriesState = undoDraftAction(appState.seriesState);
  appState.selectedScenarioId = 'custom';
  appState.draftLabUi.lastBotMessage = null;
  refreshApp();
}

function handleResetGame(): void {
  appState.seriesState = resetCurrentGameDraft(appState.seriesState);
  appState.selectedScenarioId = 'custom';
  appState.draftLabUi.lastBotMessage = null;
  refreshApp();
}

function handleCompleteGame(winner: 'OUR_TEAM' | 'OPPONENT'): void {
  appState.seriesState = completeCurrentGameAndAdvance(appState.seriesState, winner);
  appState.selectedScenarioId = 'custom';
  appState.draftLabUi.lastBotMessage = `Committed Game ${appState.seriesState.completedGames.length} (${winner === 'OUR_TEAM' ? 'Our Win' : 'Opponent Win'}).`;
  refreshApp();
}

function handleParseAndApply(rawText: string, fileName?: string): void {
  const result = parseScoutingInput(rawText, fileName);
  appState.coachBriefUi.lastParseResult = result;

  if (result.ok && result.dataset) {
    const imported = result.dataset;
    const existingIdx = appState.datasets.findIndex((d) => d.id === imported.id);
    if (existingIdx >= 0) {
      appState.datasets[existingIdx] = imported;
    } else {
      appState.datasets.push(imported);
    }
    appState.selectedDatasetId = imported.id;
    appState.riftPhaseFilter = 'ALL';
    appState.selectedEventId = null;
  }

  refreshApp();
}

async function handleLoadSample(kind: 'GRID' | 'CSV'): Promise<void> {
  const url =
    kind === 'GRID'
      ? './sample-data/grid-series-sample.json'
      : './sample-data/scrim-telemetry-sample.csv';
  const fileName =
    kind === 'GRID' ? 'grid-series-sample.json' : 'scrim-telemetry-sample.csv';

  try {
    const res = await fetch(url);
    if (!res.ok) {
      appState.coachBriefUi.lastParseResult = {
        ok: false,
        formatDetected: 'UNKNOWN',
        errors: [`Failed to fetch sample data (HTTP ${res.status} fetching ${url}).`],
        warnings: [],
      };
      refreshApp();
      return;
    }
    const text = await res.text();
    appState.coachBriefUi.importPayloadText = text;
    appState.coachBriefUi.importFileName = fileName;
    handleParseAndApply(text, fileName);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to load sample file';
    appState.coachBriefUi.lastParseResult = {
      ok: false,
      formatDetected: 'UNKNOWN',
      errors: [`Failed to fetch sample data (${msg}).`],
      warnings: [],
    };
    refreshApp();
  }
}

async function handleAskByok(): Promise<void> {
  const dataset = getActiveDataset();
  const report = getActiveReport();
  const topRecs = getTopRecommendations(
    appState.seriesState,
    dataset,
    report,
    appState.weights,
    5
  );
  const brief = generateCoachBrief(dataset, report, appState.seriesState, topRecs);

  appState.coachBriefUi.byokLoading = true;
  renderActivePanel();

  const result = await askByokTacticalAdvisor(
    appState.coachBriefUi.byokConfig,
    appState.coachBriefUi.byokQuestion,
    brief.markdown
  );

  appState.coachBriefUi.byokLoading = false;
  appState.coachBriefUi.byokResult = result;
  if (appState.activeTab === 'coach-brief') {
    renderActivePanel();
  }
}

function wireShellEvents(): void {
  document
    .querySelector<HTMLSelectElement>('#select-opponent-dataset')
    ?.addEventListener('change', (e) => {
      appState.selectedDatasetId = (e.target as HTMLSelectElement).value;
      appState.riftPhaseFilter = 'ALL';
      appState.selectedEventId = null;
      refreshApp();
    });

  document
    .querySelector<HTMLSelectElement>('#select-series-scenario')
    ?.addEventListener('change', (e) => {
      const id = (e.target as HTMLSelectElement).value;
      if (id === 'custom') return;
      appState.selectedScenarioId = id;
      appState.seriesState = loadSeriesScenario(id);
      appState.draftLabUi.lastBotMessage = null;
      refreshApp();
    });

  document
    .querySelector<HTMLSelectElement>('#select-series-format')
    ?.addEventListener('change', (e) => {
      const nextFormat = (e.target as HTMLSelectElement).value as SeriesFormat;
      const maxGames = nextFormat === 'BO3' ? 3 : 5;
      appState.seriesState = {
        ...appState.seriesState,
        format: nextFormat,
        currentGame: Math.min(appState.seriesState.currentGame, maxGames),
        completedGames: appState.seriesState.completedGames.slice(0, maxGames - 1),
      };
      appState.selectedScenarioId = 'custom';
      refreshApp();
    });

  document
    .querySelector<HTMLSelectElement>('#select-fearless-mode')
    ?.addEventListener('change', (e) => {
      const nextMode = (e.target as HTMLSelectElement).value as FearlessMode;
      appState.seriesState = {
        ...appState.seriesState,
        fearlessMode: nextMode,
      };
      appState.selectedScenarioId = 'custom';
      refreshApp();
    });

  document
    .querySelector<HTMLButtonElement>('#btn-toggle-our-side')
    ?.addEventListener('click', () => {
      appState.seriesState = {
        ...appState.seriesState,
        ourSide: appState.seriesState.ourSide === 'BLUE' ? 'RED' : 'BLUE',
      };
      appState.selectedScenarioId = 'custom';
      appState.draftLabUi.lastBotMessage = null;
      refreshApp();
    });

  const tabMap: Array<[string, WorkbenchTab]> = [
    ['#tab-scouting', 'scouting'],
    ['#tab-draft-lab', 'draft-lab'],
    ['#tab-pool-matrix', 'pool-matrix'],
    ['#tab-coach-brief', 'coach-brief'],
  ];
  tabMap.forEach(([sel, tab]) => {
    document.querySelector(sel)?.addEventListener('click', () => {
      appState.activeTab = tab;
      refreshApp();
    });
  });

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }

    if (e.key === '1') {
      appState.activeTab = 'scouting';
      refreshApp();
    } else if (e.key === '2') {
      appState.activeTab = 'draft-lab';
      refreshApp();
    } else if (e.key === '3') {
      appState.activeTab = 'pool-matrix';
      refreshApp();
    } else if (e.key === '4') {
      appState.activeTab = 'coach-brief';
      refreshApp();
    }
  });
}

function bootstrap(): void {
  const root = document.querySelector<HTMLElement>('#app');
  if (!root) return;
  mountShell(root);
  wireShellEvents();
  refreshApp();
}

bootstrap();
