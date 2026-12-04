import {
  generateCoachBrief,
  getTopRecommendations,
  type ByokAdvisorConfig,
  type ByokAdvisorResult,
  type MacroScoutingReport,
  type ParseScoutingResult,
  type RecommendationWeights,
  type SeriesDraftState,
  type TeamScoutingDataset,
} from '../engine/index.ts';
import { escapeHtml } from './roleIcons.ts';

export interface CoachBriefUiState {
  importPayloadText: string;
  importFileName: string | null;
  lastParseResult: ParseScoutingResult | null;
  byokConfig: ByokAdvisorConfig;
  byokQuestion: string;
  byokResult: ByokAdvisorResult | null;
  byokLoading: boolean;
}

export interface CoachBriefCallbacks {
  onImportPayloadChange: (text: string) => void;
  onParseAndApply: (rawText: string, fileName?: string) => void;
  onLoadSample: (kind: 'GRID' | 'CSV') => void;
  onByokConfigChange: (config: ByokAdvisorConfig) => void;
  onByokQuestionChange: (question: string) => void;
  onAskByok: () => void;
}

function renderImportStatusBanner(result: ParseScoutingResult | null): string {
  if (!result) {
    return `
      <div id="import-status-banner" class="status-banner status-neutral" role="status">
        <strong>Ready for Client-Side Ingestion:</strong> Upload or paste GRID Esports <code>seriesState</code> JSON, SkyDraft JSON, or Scrim Telemetry CSV. Zero backend required.
      </div>
    `;
  }

  if (!result.ok) {
    return `
      <div id="import-status-banner" class="status-banner status-error" role="alert">
        <div class="status-banner-head">
          <strong>Import Failed</strong>
          <span class="tag-chip badge-red mono-num">${result.formatDetected}</span>
        </div>
        <ul class="status-list">
          ${result.errors.map((e) => `<li>${escapeHtml(e)}</li>`).join('')}
        </ul>
      </div>
    `;
  }

  return `
    <div id="import-status-banner" class="status-banner status-success" role="status">
      <div class="status-banner-head">
        <strong>Dataset Applied: ${escapeHtml(result.dataset?.opponentName ?? 'Imported Opponent')}</strong>
        <span class="tag-chip badge-emerald mono-num">${result.formatDetected} · ${result.dataset?.games.length ?? 0} GAMES</span>
      </div>
      <p class="status-summary">${escapeHtml(result.dataset?.summary ?? '')}</p>
      ${
        result.warnings.length > 0
          ? `<ul class="status-list">${result.warnings.map((w) => `<li>Warning: ${escapeHtml(w)}</li>`).join('')}</ul>`
          : ''
      }
    </div>
  `;
}

function renderByokResponse(
  loading: boolean,
  result: ByokAdvisorResult | null
): string {
  if (loading) {
    return `
      <div id="byok-response-box" class="byok-response is-loading" aria-live="polite">
        Querying configured OpenAI-compatible advisor endpoint...
      </div>
    `;
  }
  if (!result) {
    return `
      <div id="byok-response-box" class="byok-response is-empty" aria-live="polite">
        Optional: Provide an API endpoint, key, and model above to ask natural-language follow-up questions grounded strictly in SkyDraft's computed telemetry.
      </div>
    `;
  }
  if (!result.ok) {
    return `
      <div id="byok-response-box" class="byok-response is-error" role="alert">
        <strong>Advisor Notice:</strong> ${escapeHtml(result.error ?? 'Unknown error')}
      </div>
    `;
  }
  return `
    <div id="byok-response-box" class="byok-response is-ok" aria-live="polite">
      <div class="byok-answer-head">Grounded Tactical Response</div>
      <div class="byok-answer-body">${escapeHtml(result.answer).replace(/\n/g, '<br />')}</div>
    </div>
  `;
}

export function renderCoachBriefView(
  container: HTMLElement,
  dataset: TeamScoutingDataset,
  report: MacroScoutingReport,
  state: SeriesDraftState,
  weights: RecommendationWeights,
  uiState: CoachBriefUiState,
  callbacks: CoachBriefCallbacks
): void {
  const topRecs = getTopRecommendations(state, dataset, report, weights, 5);
  const brief = generateCoachBrief(dataset, report, state, topRecs);

  container.innerHTML = `
    <div class="brief-layout">
      <!-- Top Split: Ingestion + BYOK on Left/Top, Printable 1-Page Brief on Right/Bottom -->
      <div class="brief-io-grid no-print">
        <!-- Client-Side Telemetry Ingestion -->
        <section class="surface-card" aria-label="Client-Side Telemetry Ingestion">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Telemetry Ingestion (GRID JSON / SkyDraft JSON / CSV)</h2>
              <p class="panel-subtitle">100% browser-local parsing into normalized TeamScoutingDataset &amp; Rift coordinates</p>
            </div>
            <span class="tag-chip badge-blue">CLIENT-SIDE</span>
          </div>

          <div class="sample-loaders">
            <button type="button" id="btn-load-sample-grid" class="btn-secondary">
              Load Sample GRID Series JSON
            </button>
            <button type="button" id="btn-load-sample-csv" class="btn-secondary">
              Load Sample Scrim CSV
            </button>
          </div>

          <div class="form-field">
            <label for="input-file-upload" class="field-label">Upload Telemetry File (.json or .csv)</label>
            <input
              id="input-file-upload"
              type="file"
              accept=".json,.csv,.txt"
              class="file-input"
            />
          </div>

          <div class="form-field">
            <label for="textarea-import-payload" class="field-label">Paste GRID seriesState JSON, SkyDraft JSON, or Scrim Telemetry CSV</label>
            <textarea
              id="textarea-import-payload"
              class="textarea-input mono-num"
              rows="7"
              placeholder='Paste JSON or CSV telemetry payload, or click "Load Sample GRID Series JSON" above...'
            >${escapeHtml(uiState.importPayloadText)}</textarea>
          </div>

          <div class="form-actions">
            <button type="button" id="btn-parse-import" class="btn-primary">
              Parse &amp; Apply Scouting Dataset
            </button>
          </div>

          ${renderImportStatusBanner(uiState.lastParseResult)}
        </section>

        <!-- Optional BYOK Tactical Advisor -->
        <section class="surface-card" aria-label="Optional BYOK Tactical Advisor">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Optional BYOK Tactical Advisor</h2>
              <p class="panel-subtitle">All SkyDraft math runs offline. Key stays in <code>sessionStorage</code> only.</p>
            </div>
            <span class="tag-chip tag-neutral">OPTIONAL</span>
          </div>

          <div class="byok-fields">
            <div class="form-field">
              <label for="input-byok-endpoint" class="field-label">OpenAI-Compatible Endpoint URL</label>
              <input
                id="input-byok-endpoint"
                type="url"
                class="text-input mono-num"
                placeholder="https://api.openai.com/v1"
                value="${escapeHtml(uiState.byokConfig.endpoint)}"
              />
            </div>

            <div class="byok-two-col">
              <div class="form-field">
                <label for="input-byok-key" class="field-label">API Key (sessionStorage only)</label>
                <input
                  id="input-byok-key"
                  type="password"
                  class="text-input mono-num"
                  placeholder="sk-..."
                  autocomplete="off"
                  value="${escapeHtml(uiState.byokConfig.apiKey)}"
                />
              </div>

              <div class="form-field">
                <label for="input-byok-model" class="field-label">Model Identifier</label>
                <input
                  id="input-byok-model"
                  type="text"
                  class="text-input mono-num"
                  placeholder="gpt-4o-mini"
                  value="${escapeHtml(uiState.byokConfig.model)}"
                />
              </div>
            </div>

            <div class="form-field">
              <label for="input-byok-question" class="field-label">Tactical Question (Grounded in Active Telemetry &amp; Locks)</label>
              <textarea
                id="input-byok-question"
                class="textarea-input"
                rows="3"
                placeholder="e.g., How should we sequence Phase 2 bans to accelerate the opponent TOP/SUP pool cliff?"
              >${escapeHtml(uiState.byokQuestion)}</textarea>
            </div>

            <div class="form-actions">
              <button
                type="button"
                id="btn-ask-byok"
                class="btn-secondary"
                ${uiState.byokLoading ? 'disabled' : ''}
              >
                ${uiState.byokLoading ? 'Querying Advisor...' : 'Ask Tactical Advisor'}
              </button>
            </div>
          </div>

          ${renderByokResponse(uiState.byokLoading, uiState.byokResult)}
        </section>
      </div>

      <!-- 1-Page Deterministic Matchday Coach Brief -->
      <section id="coach-brief-sheet" class="surface-card brief-sheet" aria-label="1-Page Matchday Coach Brief">
        <div class="brief-sheet-head">
          <div>
            <div class="meta-kicker">
              <span class="tag-chip badge-blue">DETERMINISTIC BRIEF · ZERO LLM HALLUCINATIONS</span>
              <span class="tag-chip tag-neutral mono-num">${state.format} · ${state.fearlessMode} · GAME ${state.currentGame}</span>
            </div>
            <h2 class="brief-title">${escapeHtml(brief.title)}</h2>
          </div>
          <div class="brief-actions no-print">
            <button type="button" id="btn-copy-brief-md" class="btn-secondary">Copy Markdown</button>
            <button type="button" id="btn-download-brief-md" class="btn-secondary">Download .md</button>
            <button type="button" id="btn-print-brief" class="btn-primary">Print 1-Page Brief</button>
          </div>
        </div>

        <div class="brief-cards-grid">
          <div class="brief-card">
            <h3 class="brief-card-title">Executive Scouting Summary</h3>
            <ul class="brief-list">
              ${brief.executiveBullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}
            </ul>
          </div>

          <div class="brief-card">
            <h3 class="brief-card-title">Priority Bans</h3>
            <ul class="brief-list">
              ${brief.priorityBans.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}
            </ul>
          </div>

          <div class="brief-card">
            <h3 class="brief-card-title">Priority Picks &amp; Macro Directives</h3>
            <ul class="brief-list">
              ${brief.priorityPicks.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}
            </ul>
          </div>

          <div class="brief-card">
            <h3 class="brief-card-title">Multi-Game Fearless Pinch Roadmap</h3>
            <ul class="brief-list mono-list">
              ${brief.gameByGamePinchPlan.map((line) => `<li>${escapeHtml(line)}</li>`).join('')}
            </ul>
          </div>
        </div>

        <details class="brief-raw-details no-print">
          <summary class="brief-raw-summary">Inspect Exportable Markdown Payload</summary>
          <pre id="brief-markdown-preview" class="brief-markdown-pre mono-num">${escapeHtml(brief.markdown)}</pre>
        </details>
      </section>
    </div>
  `;

  // Wire Ingestion Controls
  const payloadArea = container.querySelector<HTMLTextAreaElement>('#textarea-import-payload');
  payloadArea?.addEventListener('input', () => {
    uiState.importPayloadText = payloadArea.value;
    callbacks.onImportPayloadChange(payloadArea.value);
  });

  container.querySelector('#input-file-upload')?.addEventListener('change', async (e) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const text = await file.text();
    uiState.importPayloadText = text;
    uiState.importFileName = file.name;
    callbacks.onParseAndApply(text, file.name);
  });

  container.querySelector('#btn-load-sample-grid')?.addEventListener('click', () => {
    callbacks.onLoadSample('GRID');
  });
  container.querySelector('#btn-load-sample-csv')?.addEventListener('click', () => {
    callbacks.onLoadSample('CSV');
  });
  container.querySelector('#btn-parse-import')?.addEventListener('click', () => {
    const raw = payloadArea?.value ?? uiState.importPayloadText;
    callbacks.onParseAndApply(raw, uiState.importFileName ?? undefined);
  });

  // Wire Brief Actions
  const copyBtn = container.querySelector<HTMLButtonElement>('#btn-copy-brief-md');
  copyBtn?.addEventListener('click', async () => {
    try {
      await navigator.clipboard?.writeText(brief.markdown);
      copyBtn.textContent = 'Copied Markdown ✓';
      setTimeout(() => {
        copyBtn.textContent = 'Copy Markdown';
      }, 1800);
    } catch {
      copyBtn.textContent = 'Copy Unavailable';
      setTimeout(() => {
        copyBtn.textContent = 'Copy Markdown';
      }, 1800);
    }
  });

  container.querySelector('#btn-download-brief-md')?.addEventListener('click', () => {
    const blob = new Blob([brief.markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `skydraft-coach-brief-${dataset.opponentShort.toLowerCase()}-g${state.currentGame}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  });

  container.querySelector('#btn-print-brief')?.addEventListener('click', () => {
    window.print();
  });

  // Wire BYOK Controls
  const endpointEl = container.querySelector<HTMLInputElement>('#input-byok-endpoint');
  const keyEl = container.querySelector<HTMLInputElement>('#input-byok-key');
  const modelEl = container.querySelector<HTMLInputElement>('#input-byok-model');
  const questionEl = container.querySelector<HTMLTextAreaElement>('#input-byok-question');

  const syncByokConfig = () => {
    const nextCfg: ByokAdvisorConfig = {
      endpoint: endpointEl?.value ?? uiState.byokConfig.endpoint,
      apiKey: keyEl?.value ?? uiState.byokConfig.apiKey,
      model: modelEl?.value ?? uiState.byokConfig.model,
    };
    uiState.byokConfig = nextCfg;
    callbacks.onByokConfigChange(nextCfg);
  };

  endpointEl?.addEventListener('input', syncByokConfig);
  keyEl?.addEventListener('input', syncByokConfig);
  modelEl?.addEventListener('input', syncByokConfig);
  questionEl?.addEventListener('input', () => {
    uiState.byokQuestion = questionEl.value;
    callbacks.onByokQuestionChange(questionEl.value);
  });

  container.querySelector('#btn-ask-byok')?.addEventListener('click', () => {
    syncByokConfig();
    callbacks.onAskByok();
  });
}
