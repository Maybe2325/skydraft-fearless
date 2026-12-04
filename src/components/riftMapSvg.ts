import {
  filterSpatialEventsByPhase,
  type MacroScoutingReport,
  type MapPhase,
  type MapSpatialEvent,
} from '../engine/index.ts';
import { escapeHtml } from './roleIcons.ts';

export type RiftPhaseFilter = MapPhase | 'ALL';

function sx(norm: number): number {
  return Math.round(norm * 40) / 10;
}

function formatKindLabel(kind: MapSpatialEvent['kind']): string {
  switch (kind) {
    case 'JUNGLE_PATH':
      return 'JUNGLE PATH';
    case 'VISION_CLUSTER':
      return 'VISION CLUSTER';
    case 'SKIRMISH_ZONE':
      return 'SKIRMISH ZONE';
    case 'OBJECTIVE_SETUP':
      return 'OBJECTIVE SETUP';
  }
}

function formatPhaseLabel(phase: MapPhase): string {
  switch (phase) {
    case 'EARLY_0_6':
      return 'Early 0–6m';
    case 'MID_6_14':
      return 'Mid 6–14m';
    case 'LATE_14_PLUS':
      return 'Late 14m+';
  }
}

export function renderEventReadoutHtml(ev: MapSpatialEvent | null): string {
  if (!ev) {
    return `
      <div class="readout-empty">
        Hover or select any path arrow, vision ring, skirmish marker, or objective beacon on the Rift map to inspect normalized telemetry coordinates.
      </div>
    `;
  }

  const sideCls = ev.side === 'BLUE' ? 'badge-blue' : 'badge-red';
  const coordText =
    typeof ev.endX === 'number' && typeof ev.endY === 'number'
      ? `(${ev.x}, ${ev.y}) → (${ev.endX}, ${ev.endY})`
      : `(${ev.x}, ${ev.y})`;

  return `
    <div class="readout-top">
      <div class="readout-badges">
        <span class="tag-chip ${sideCls}">${ev.side} SIDE</span>
        <span class="tag-chip tag-neutral">${formatKindLabel(ev.kind)}</span>
        <span class="tag-chip tag-neutral">${formatPhaseLabel(ev.phase)}</span>
      </div>
      <span class="mono-num readout-time">${escapeHtml(ev.timestampLabel)}</span>
    </div>
    <div class="readout-title">${escapeHtml(ev.label)}</div>
    <div class="readout-meta">
      <span>Coords <strong class="mono-num">${coordText}</strong></span>
      <span>Intensity <strong class="mono-num">${ev.intensity}/100</strong></span>
    </div>
  `;
}

function renderSpatialEventNode(
  ev: MapSpatialEvent,
  isSelected: boolean
): string {
  const x = sx(ev.x);
  const y = sx(ev.y);
  const isBlue = ev.side === 'BLUE';
  const sideStroke = isBlue ? 'hsl(197, 100%, 47%)' : 'hsl(8, 80%, 60%)';
  const sideFill = isBlue ? 'hsla(197, 100%, 47%, 0.22)' : 'hsla(8, 80%, 60%, 0.22)';
  const selectedCls = isSelected ? ' is-selected' : '';
  const aria = escapeHtml(`${ev.side} ${formatKindLabel(ev.kind)}: ${ev.label} (${ev.timestampLabel})`);

  if (ev.kind === 'JUNGLE_PATH' && typeof ev.endX === 'number' && typeof ev.endY === 'number') {
    const ex = sx(ev.endX);
    const ey = sx(ev.endY);
    const markerId = isBlue ? 'url(#arrow-blue)' : 'url(#arrow-red)';
    return `
      <g
        class="rift-event-hit${selectedCls}"
        data-event-id="${escapeHtml(ev.id)}"
        tabindex="0"
        role="button"
        aria-label="${aria}"
      >
        <line x1="${x}" y1="${y}" x2="${ex}" y2="${ey}" stroke="transparent" stroke-width="14" />
        <line
          x1="${x}" y1="${y}" x2="${ex}" y2="${ey}"
          stroke="${sideStroke}"
          stroke-width="${isSelected ? '3.2' : '2.4'}"
          stroke-dasharray="5 3"
          marker-end="${markerId}"
          class="rift-path-line"
        />
        <circle cx="${x}" cy="${y}" r="4.5" fill="${sideFill}" stroke="${sideStroke}" stroke-width="1.6" />
      </g>
    `;
  }

  if (ev.kind === 'VISION_CLUSTER') {
    const radius = 10 + (ev.intensity / 100) * 10;
    const ringStroke = isBlue ? 'hsl(197, 92%, 56%)' : 'hsl(38, 92%, 56%)';
    const ringFill = isBlue ? 'hsla(197, 92%, 56%, 0.14)' : 'hsla(38, 92%, 56%, 0.14)';
    return `
      <g
        class="rift-event-hit${selectedCls}"
        data-event-id="${escapeHtml(ev.id)}"
        tabindex="0"
        role="button"
        aria-label="${aria}"
      >
        <circle cx="${x}" cy="${y}" r="${radius}" fill="${ringFill}" stroke="${ringStroke}" stroke-width="${isSelected ? '2.2' : '1.3'}" stroke-dasharray="3 2" />
        <path d="M${x - 4} ${y}L${x} ${y - 4}L${x + 4} ${y}L${x} ${y + 4}Z" fill="${ringStroke}" />
      </g>
    `;
  }

  if (ev.kind === 'SKIRMISH_ZONE') {
    const radius = 9 + (ev.intensity / 100) * 7;
    return `
      <g
        class="rift-event-hit${selectedCls}"
        data-event-id="${escapeHtml(ev.id)}"
        tabindex="0"
        role="button"
        aria-label="${aria}"
      >
        <circle cx="${x}" cy="${y}" r="${radius}" fill="${sideFill}" stroke="${sideStroke}" stroke-width="${isSelected ? '2.2' : '1.4'}" />
        <path d="M${x - 4.5} ${y - 4.5}L${x + 4.5} ${y + 4.5}M${x + 4.5} ${y - 4.5}L${x - 4.5} ${y + 4.5}" stroke="${sideStroke}" stroke-width="1.8" stroke-linecap="round" />
      </g>
    `;
  }

  // OBJECTIVE_SETUP
  const objStroke = 'hsl(156, 68%, 45%)';
  const objFill = 'hsla(156, 68%, 45%, 0.2)';
  return `
    <g
      class="rift-event-hit${selectedCls}"
      data-event-id="${escapeHtml(ev.id)}"
      tabindex="0"
      role="button"
      aria-label="${aria}"
    >
      <circle cx="${x}" cy="${y}" r="14" fill="transparent" />
      <polygon
        points="${x},${y - 8} ${x + 7},${y - 4} ${x + 7},${y + 4} ${x},${y + 8} ${x - 7},${y + 4} ${x - 7},${y - 4}"
        fill="${objFill}"
        stroke="${isSelected ? sideStroke : objStroke}"
        stroke-width="${isSelected ? '2.4' : '1.6'}"
      />
      <circle cx="${x}" cy="${y}" r="2.6" fill="${sideStroke}" />
    </g>
  `;
}

export function renderRiftMapPanel(
  report: MacroScoutingReport,
  activePhase: RiftPhaseFilter,
  selectedEventId: string | null
): { html: string; visibleEvents: MapSpatialEvent[]; activeEvent: MapSpatialEvent | null } {
  const visibleEvents = filterSpatialEventsByPhase(report.spatialEvents, activePhase);
  const activeEvent =
    visibleEvents.find((ev) => ev.id === selectedEventId) ?? visibleEvents[0] ?? null;

  const pitGrubX = sx(33);
  const pitGrubY = sx(33);
  const pitDragX = sx(67);
  const pitDragY = sx(67);

  const html = `
    <div class="surface-card rift-panel">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">Summoner's Rift Spatial Telemetry</h2>
          <p class="panel-subtitle">Normalized [0..100] pathing, vision clusters &amp; objective setups (${visibleEvents.length} events)</p>
        </div>
        <div class="segmented-group" role="group" aria-label="Filter Rift spatial events by game phase">
          <button type="button" id="btn-phase-all" class="seg-btn${activePhase === 'ALL' ? ' is-active' : ''}">All</button>
          <button type="button" id="btn-phase-early" class="seg-btn${activePhase === 'EARLY_0_6' ? ' is-active' : ''}">0–6m</button>
          <button type="button" id="btn-phase-mid" class="seg-btn${activePhase === 'MID_6_14' ? ' is-active' : ''}">6–14m</button>
          <button type="button" id="btn-phase-late" class="seg-btn${activePhase === 'LATE_14_PLUS' ? ' is-active' : ''}">14m+</button>
        </div>
      </div>

      <div class="rift-svg-wrap">
        <svg
          id="rift-tactical-svg"
          viewBox="0 0 400 400"
          class="rift-svg"
          role="img"
          aria-label="Interactive Summoner's Rift tactical telemetry map for ${escapeHtml(report.opponentName)}"
        >
          <defs>
            <marker id="arrow-blue" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="hsl(197, 100%, 47%)" />
            </marker>
            <marker id="arrow-red" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="hsl(8, 80%, 60%)" />
            </marker>
            <linearGradient id="river-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="hsla(197, 65%, 36%, 0.14)" />
              <stop offset="50%" stop-color="hsla(197, 80%, 44%, 0.22)" />
              <stop offset="100%" stop-color="hsla(197, 65%, 36%, 0.14)" />
            </linearGradient>
          </defs>

          <!-- Outer Tactical Canvas -->
          <rect x="4" y="4" width="392" height="392" rx="14" fill="hsl(214, 27%, 8.5%)" stroke="hsla(210, 24%, 88%, 0.1)" stroke-width="1.2" />

          <!-- Subtle Jungle Quadrant Massing -->
          <polygon points="54,72 184,186 72,296 42,270 42,96" fill="hsl(214, 24%, 11%)" opacity="0.85" />
          <polygon points="104,42 296,42 328,72 214,184" fill="hsl(214, 24%, 11%)" opacity="0.85" />
          <polygon points="184,214 296,358 104,358 72,328" fill="hsl(214, 24%, 11%)" opacity="0.85" />
          <polygon points="216,214 358,104 358,296 328,328" fill="hsl(214, 24%, 11%)" opacity="0.85" />

          <!-- River Channel (Top-Left to Bottom-Right) -->
          <path d="M 38 38 C 96 104, 136 142, 200 200 C 264 258, 304 296, 362 362" stroke="url(#river-grad)" stroke-width="46" stroke-linecap="round" fill="none" />
          <path d="M 48 48 L 352 352" stroke="hsla(197, 72%, 52%, 0.16)" stroke-width="1.2" stroke-dasharray="4 4" fill="none" />

          <!-- Top, Mid, Bot Lane Corridors -->
          <path d="M 28 312 L 28 46 Q 28 28 46 28 L 312 28" stroke="hsla(210, 20%, 76%, 0.16)" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" fill="none" />
          <path d="M 372 88 L 372 354 Q 372 372 354 372 L 88 372" stroke="hsla(210, 20%, 76%, 0.16)" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" fill="none" />
          <path d="M 46 354 L 354 46" stroke="hsla(210, 20%, 76%, 0.16)" stroke-width="16" stroke-linecap="round" fill="none" />

          <!-- Lane Centerlines -->
          <path d="M 28 312 L 28 46 Q 28 28 46 28 L 312 28" stroke="hsla(210, 24%, 88%, 0.18)" stroke-width="1" fill="none" />
          <path d="M 372 88 L 372 354 Q 372 372 354 372 L 88 372" stroke="hsla(210, 24%, 88%, 0.18)" stroke-width="1" fill="none" />
          <path d="M 46 354 L 354 46" stroke="hsla(210, 24%, 88%, 0.18)" stroke-width="1" fill="none" />

          <!-- Baron / Voidgrub Pit (33,33) & Dragon Pit (67,67) -->
          <circle cx="${pitGrubX}" cy="${pitGrubY}" r="22" fill="hsl(214, 26%, 9%)" stroke="hsla(197, 68%, 55%, 0.35)" stroke-width="1.3" />
          <text x="${pitGrubX}" y="${pitGrubY - 26}" text-anchor="middle" fill="hsla(210, 26%, 80%, 0.65)" font-size="9" font-family="JetBrains Mono, monospace">BARON / GRUBS</text>

          <circle cx="${pitDragX}" cy="${pitDragY}" r="22" fill="hsl(214, 26%, 9%)" stroke="hsla(38, 86%, 56%, 0.35)" stroke-width="1.3" />
          <text x="${pitDragX}" y="${pitDragY + 33}" text-anchor="middle" fill="hsla(210, 26%, 80%, 0.65)" font-size="9" font-family="JetBrains Mono, monospace">DRAGON PIT</text>

          <!-- Blue & Red Base Anchors -->
          <circle cx="${sx(8)}" cy="${sx(92)}" r="20" fill="hsla(197, 100%, 47%, 0.14)" stroke="hsla(197, 100%, 47%, 0.45)" stroke-width="1.4" />
          <text x="${sx(8)}" y="${sx(92) + 3}" text-anchor="middle" fill="hsl(197, 100%, 62%)" font-size="9.5" font-weight="600" font-family="JetBrains Mono, monospace">BLUE</text>

          <circle cx="${sx(92)}" cy="${sx(8)}" r="20" fill="hsla(8, 80%, 60%, 0.14)" stroke="hsla(8, 80%, 60%, 0.45)" stroke-width="1.4" />
          <text x="${sx(92)}" y="${sx(8) + 3}" text-anchor="middle" fill="hsl(8, 80%, 68%)" font-size="9.5" font-weight="600" font-family="JetBrains Mono, monospace">RED</text>

          <!-- Spatial Telemetry Overlay Nodes -->
          ${visibleEvents.map((ev) => renderSpatialEventNode(ev, activeEvent?.id === ev.id)).join('')}
        </svg>
      </div>

      <div class="rift-legend">
        <span class="legend-item"><span class="legend-dot dot-blue"></span>Blue Side</span>
        <span class="legend-item"><span class="legend-dot dot-red"></span>Red Side</span>
        <span class="legend-item"><span class="legend-dot dot-amber"></span>Vision Ring</span>
        <span class="legend-item"><span class="legend-dot dot-emerald"></span>Objective Setup</span>
      </div>

      <div id="rift-event-readout" class="rift-readout" aria-live="polite">
        ${renderEventReadoutHtml(activeEvent)}
      </div>
    </div>
  `;

  return { html, visibleEvents, activeEvent };
}
