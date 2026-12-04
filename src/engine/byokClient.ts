import type { ByokAdvisorConfig, ByokAdvisorResult } from '../types/domain.ts';

function normalizeChatCompletionsUrl(rawEndpoint: string): string {
  const trimmed = rawEndpoint.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (trimmed.endsWith('/chat/completions')) {
    return trimmed;
  }
  return `${trimmed}/chat/completions`;
}

export async function askByokTacticalAdvisor(
  config: ByokAdvisorConfig,
  question: string,
  contextSummary: string,
  signal?: AbortSignal
): Promise<ByokAdvisorResult> {
  const endpointUrl = normalizeChatCompletionsUrl(config.endpoint);
  const apiKey = config.apiKey.trim();
  const model = config.model.trim();
  const trimmedQuestion = question.trim();

  if (!endpointUrl) {
    return {
      ok: false,
      answer: '',
      error: 'BYOK endpoint URL is required (e.g., https://api.openai.com/v1).',
    };
  }
  if (!apiKey) {
    return {
      ok: false,
      answer: '',
      error: 'BYOK API key is required. All SkyDraft analytics run offline without an API key.',
    };
  }
  if (!model) {
    return {
      ok: false,
      answer: '',
      error: 'Model name is required (e.g., gpt-4o-mini).',
    };
  }
  if (!trimmedQuestion) {
    return {
      ok: false,
      answer: '',
      error: 'Please enter a tactical draft question.',
    };
  }

  try {
    const response = await fetch(endpointUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: 550,
        messages: [
          {
            role: 'system',
            content:
              'You are a concise League of Legends pro draft & macro scouting analyst assisting Cloud9 coaching staff. Ground every tactical recommendation strictly in the provided scouting telemetry, Fearless locks, and minimax metrics. Never invent missing statistics.',
          },
          {
            role: 'user',
            content: `SCOUTING & DRAFT CONTEXT:\n${contextSummary}\n\nCOACH QUESTION:\n${trimmedQuestion}`,
          },
        ],
      }),
      signal,
    });

    if (!response.ok) {
      let detail = `HTTP ${response.status} ${response.statusText}`;
      try {
        const errBody = (await response.json()) as { error?: { message?: string } };
        if (errBody?.error?.message) {
          detail = `${detail}: ${errBody.error.message}`;
        }
      } catch {
        // Ignore error body parse failures
      }
      return {
        ok: false,
        answer: '',
        error: `Advisor endpoint error (${detail}).`,
      };
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const answer = payload?.choices?.[0]?.message?.content?.trim();
    if (!answer) {
      return {
        ok: false,
        answer: '',
        error: 'Advisor endpoint returned an empty completion payload.',
      };
    }

    return {
      ok: true,
      answer,
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return {
        ok: false,
        answer: '',
        error: 'Tactical advisor request was canceled.',
      };
    }
    const msg = err instanceof Error ? err.message : 'Unknown network failure';
    return {
      ok: false,
      answer: '',
      error: `Failed to reach BYOK endpoint: ${msg}`,
    };
  }
}
