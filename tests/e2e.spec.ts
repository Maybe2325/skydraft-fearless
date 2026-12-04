import { expect, test } from '@playwright/test';

test.describe('SkyDraft End-to-End Coaching Workbench', () => {
  test('renders Macro Scouting, SVG Rift Map filters, and FVI Pinch metrics with zero runtime errors', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto('/');
    await expect(page.locator('h1')).toHaveText('SkyDraft');
    await expect(page.locator('#panel-scouting')).toBeVisible();
    await expect(page.locator('#panel-scouting')).toContainText('Shannon');
    await expect(page.locator('#panel-scouting')).toContainText('Fearless Vulnerability');

    // Filter Tactical Rift SVG Map phases
    await page.click('#btn-phase-early');
    await expect(page.locator('#btn-phase-early')).toBeVisible();
    await page.click('#btn-phase-all');

    // Capture Screenshot 1: Macro Scouting & Tactical Rift Map
    await page.screenshot({
      path: 'docs/screenshots/01-macro-scouting.png',
      fullPage: false,
    });

    expect(errors).toEqual([]);
  });

  test('simulates Game 5 Silver Scrapes (40 Fearless Locks), 2-ply Minimax lock, and Series Pool Matrix', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');

    // Load Game 5 Silver Scrapes scenario (40 Fearless locks)
    await page.selectOption('#select-series-scenario', 'g5-silver-scrapes');
    await expect(page.locator('#badge-unavailable-summary')).toContainText('40 Fearless');

    // Switch to Fearless Draft Lab
    await page.click('#tab-draft-lab');
    await expect(page.locator('#panel-draft-lab')).toBeVisible();

    // Lock 4 Minimax actions (Sparring Bot auto-replies for Red) to enter Pick Phase 1 with live Comp Diagnostics
    for (let turn = 0; turn < 4; turn++) {
      await page.click('#btn-rec-lock-0');
    }
    await expect(page.locator('#badge-unavailable-summary')).not.toContainText(
      '40 Fearless · 0 Ban · 0 Pick'
    );

    // Frame from top of page so Header + 40-Lock Graveyard + Draft Boards + Minimax Advisor are all visible
    await page.evaluate(() => window.scrollTo(0, 0));

    // Capture Screenshot 2: Game 5 Fearless Draft Lab
    await page.screenshot({
      path: 'docs/screenshots/02-fearless-draft-g5.png',
      fullPage: false,
    });

    // Switch to Series Pool Matrix and verify CRITICAL cliff indicators
    await page.click('#tab-pool-matrix');
    await expect(page.locator('#panel-pool-matrix')).toBeVisible();
    await expect(page.locator('#panel-pool-matrix')).toContainText('CRITICAL');

    // Capture Screenshot 3: Multi-Game Series Pool Matrix
    await page.screenshot({
      path: 'docs/screenshots/03-series-pool-matrix.png',
      fullPage: false,
    });

    expect(errors).toEqual([]);
  });

  test('completes a full 20-step Game 1 draft and advances to Game 2 with 10 Hard Fearless locks', async ({
    page,
  }) => {
    await page.goto('/');
    await page.selectOption('#select-series-scenario', 'g1-fresh');
    await page.click('#tab-draft-lab');

    // Auto-fill all 20 steps via deterministic bot helper
    for (let i = 0; i < 20; i++) {
      await page.click('#btn-bot-step');
    }

    await expect(page.locator('#btn-complete-our-win')).toBeVisible();
    await page.click('#btn-complete-our-win');

    // Verify 10 champions are now Fearless-locked in Game 2
    await expect(page.locator('#badge-unavailable-summary')).toContainText('10 Fearless');
  });

  test('ingests bundled GRID Esports seriesState JSON and generates 1-Page Matchday Coach Brief', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await page.selectOption('#select-series-scenario', 'g4-match-point');
    await page.click('#tab-coach-brief');
    await expect(page.locator('#panel-coach-brief')).toBeVisible();

    // Load bundled GRID Series JSON sample
    await page.click('#btn-load-sample-grid');
    await expect(page.locator('#import-status-banner')).toContainText('GRID_SERIES_JSON');
    await expect(page.locator('#coach-brief-sheet')).toBeVisible();

    // Capture Screenshot 4: Matchday Coach Brief & GRID Telemetry Ingestion
    await page.screenshot({
      path: 'docs/screenshots/04-coach-brief-grid-io.png',
      fullPage: false,
    });

    // Also verify Scrim CSV ingestion works cleanly
    await page.click('#btn-load-sample-csv');
    await expect(page.locator('#import-status-banner')).toContainText('TELEMETRY_CSV');

    expect(errors).toEqual([]);
  });
});
