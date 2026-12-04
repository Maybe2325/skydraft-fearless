import type { CompArchetype, DamageType, Role } from '../engine/index.ts';

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderRoleIcon(role: Role, size = 14): string {
  const common = `width="${size}" height="${size}" viewBox="0 0 16 16" fill="none" aria-hidden="true" class="role-svg"`;
  switch (role) {
    case 'TOP':
      return `<svg ${common}><path d="M2.5 13.5V2.5H13.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"/><path d="M6.5 6.5H13.5V13.5H6.5V6.5Z" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.2"/></svg>`;
    case 'JGL':
      return `<svg ${common}><path d="M8 2L11.5 7.2L8 14L4.5 7.2L8 2Z" stroke="currentColor" stroke-width="1.5" fill="currentColor" fill-opacity="0.2"/><path d="M2.5 10.5L5.2 8.2M13.5 10.5L10.8 8.2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>`;
    case 'MID':
      return `<svg ${common}><path d="M2.5 13.5L13.5 2.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><path d="M3 4.5V2.5H5M13 11.5V13.5H11" stroke="currentColor" stroke-width="1.4" stroke-linecap="square"/></svg>`;
    case 'BOT':
      return `<svg ${common}><path d="M13.5 2.5V13.5H2.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"/><circle cx="6.2" cy="6.2" r="2.6" stroke="currentColor" stroke-width="1.3"/><path d="M6.2 2.5V4M6.2 8.4V9.9M2.5 6.2H4M8.4 6.2H9.9" stroke="currentColor" stroke-width="1.2"/></svg>`;
    case 'SUP':
      return `<svg ${common}><path d="M8 2L13 4.2V8.2C13 11.2 10.8 13.2 8 14.2C5.2 13.2 3 11.2 3 8.2V4.2L8 2Z" stroke="currentColor" stroke-width="1.5" fill="currentColor" fill-opacity="0.18"/><path d="M8 5.5V10.5M5.5 8H10.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>`;
  }
}

export function renderDamageBadge(damageType: DamageType): string {
  const cls =
    damageType === 'AD'
      ? 'dmg-ad'
      : damageType === 'AP'
        ? 'dmg-ap'
        : damageType === 'MIXED'
          ? 'dmg-mixed'
          : 'dmg-true';
  return `<span class="dmg-badge ${cls}">${damageType}</span>`;
}

export function formatArchetypeLabel(arch: CompArchetype): string {
  switch (arch) {
    case 'DIVE':
      return 'Dive';
    case 'FRONT_TO_BACK':
      return 'Front-to-Back';
    case 'POKE_SIEGE':
      return 'Poke / Siege';
    case 'PICK_SKIRMISH':
      return 'Pick / Skirmish';
    case 'SPLIT_131':
      return '1-3-1 Split';
  }
}

export function formatTimeSec(totalSec: number | null): string {
  if (totalSec === null || !Number.isFinite(totalSec)) return 'N/A';
  const m = Math.floor(totalSec / 60);
  const s = Math.round(totalSec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatSigned(val: number, decimals = 0): string {
  const fixed = decimals > 0 ? val.toFixed(decimals) : String(Math.round(val));
  return val > 0 ? `+${fixed}` : fixed;
}
