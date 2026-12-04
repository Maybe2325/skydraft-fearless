import { CLOUD9_BLUE_ROSTER } from '../data/scoutingPresets.ts';
import { getChampionById, resolveChampionId } from '../data/champions.ts';
import type {
  ComfortPickStat,
  GameTelemetry,
  JunglePathPattern,
  MapSpatialEvent,
  ParseScoutingResult,
  PlayerPoolProfile,
  Role,
  RoleTelemetryAt14,
  ScoutingInputFormat,
  Side,
  TeamScoutingDataset,
} from '../types/domain.ts';

const ALL_ROLES: readonly Role[] = ['TOP', 'JGL', 'MID', 'BOT', 'SUP'];

const VALID_JUNGLE_PATHS = new Set<JunglePathPattern>([
  'BOT_TO_TOP_FULL',
  'TOP_TO_BOT_FULL',
  'RAPTOR_INVADE_MID',
  'THREE_CAMP_BOT_GANK',
  'THREE_CAMP_TOP_GANK',
  'VERTICAL_TOPSIDE',
]);

function normalizeRole(raw: string | undefined): Role | undefined {
  if (!raw) return undefined;
  const upper = raw.trim().toUpperCase();
  if (upper === 'TOP') return 'TOP';
  if (upper === 'JGL' || upper === 'JUNGLE' || upper === 'JG') return 'JGL';
  if (upper === 'MID' || upper === 'MIDDLE') return 'MID';
  if (upper === 'BOT' || upper === 'ADC' || upper === 'BOTTOM') return 'BOT';
  if (upper === 'SUP' || upper === 'SUPPORT' || upper === 'UTILITY') return 'SUP';
  return undefined;
}

function normalizeJunglePath(raw: string | undefined): JunglePathPattern {
  if (!raw) return 'BOT_TO_TOP_FULL';
  const upper = raw.trim().toUpperCase().replace(/[\s-]+/g, '_') as JunglePathPattern;
  if (VALID_JUNGLE_PATHS.has(upper)) return upper;
  return 'BOT_TO_TOP_FULL';
}

function synthesizeSpatialEvents(
  gameId: string,
  side: Side,
  junglePath: JunglePathPattern,
  voidgrubsTaken: number,
  firstDragonTaken: boolean
): MapSpatialEvent[] {
  const isBlue = side === 'BLUE';
  const startEnd: Record<
    JunglePathPattern,
    { x: number; y: number; endX: number; endY: number; label: string }
  > = {
    BOT_TO_TOP_FULL: isBlue
      ? { x: 54, y: 74, endX: 28, endY: 36, label: 'Bot-to-Top Clear into Top Scuttle' }
      : { x: 76, y: 54, endX: 40, endY: 22, label: 'Red Bot-to-Top Clear into Top River' },
    TOP_TO_BOT_FULL: isBlue
      ? { x: 25, y: 45, endX: 62, endY: 70, label: 'Top-to-Bot Clear into Bot Scuttle' }
      : { x: 46, y: 24, endX: 72, endY: 64, label: 'Top-to-Bot Clear into Dragon River' },
    RAPTOR_INVADE_MID: isBlue
      ? { x: 54, y: 60, endX: 50, endY: 43, label: 'Raptor Start -> Mid Transition & Invade' }
      : { x: 47, y: 41, endX: 52, endY: 54, label: 'Raptor Start -> Mid/Raptor Invade' },
    THREE_CAMP_BOT_GANK: isBlue
      ? { x: 55, y: 75, endX: 83, endY: 86, label: '3-Camp Quadrant into Bot Dive' }
      : { x: 76, y: 55, endX: 84, endY: 82, label: '3-Camp Bot Sweep into Tri-Brush' },
    THREE_CAMP_TOP_GANK: isBlue
      ? { x: 25, y: 46, endX: 16, endY: 16, label: '3-Camp Top Clear into Early Top Gank' }
      : { x: 45, y: 24, endX: 20, endY: 14, label: '3-Camp Topside into Top Lane Dive' },
    VERTICAL_TOPSIDE: isBlue
      ? { x: 26, y: 42, endX: 43, endY: 23, label: 'Vertical Topside Split' }
      : { x: 46, y: 22, endX: 25, endY: 42, label: 'Vertical Topside Counter-Jungle' },
  };

  const p = startEnd[junglePath];
  return [
    {
      id: `${gameId}-path`,
      x: p.x,
      y: p.y,
      endX: p.endX,
      endY: p.endY,
      phase: 'EARLY_0_6',
      kind: 'JUNGLE_PATH',
      side,
      intensity: 88,
      label: p.label,
      timestampLabel: '01:30–03:30',
    },
    {
      id: `${gameId}-obj`,
      x: voidgrubsTaken >= 4 ? 33 : 67,
      y: voidgrubsTaken >= 4 ? 33 : 67,
      phase: 'MID_6_14',
      kind: 'OBJECTIVE_SETUP',
      side,
      intensity: 85,
      label:
        voidgrubsTaken >= 4
          ? `Voidgrub Contest (${voidgrubsTaken}/6)`
          : firstDragonTaken
            ? 'First Dragon Setup'
            : 'Cross-Map River Trade',
      timestampLabel: '06:15',
    },
    {
      id: `${gameId}-baron`,
      x: 34,
      y: 33,
      phase: 'LATE_14_PLUS',
      kind: 'VISION_CLUSTER',
      side,
      intensity: 86,
      label: 'Baron Setup Sweep & Vision Control',
      timestampLabel: '22:30',
    },
  ];
}

function buildRosterFromGames(
  games: GameTelemetry[],
  isOpponent: boolean,
  playerMeta?: Partial<Record<Role, { name: string; signatureStyle: string }>>,
  fallbackRoster?: PlayerPoolProfile[]
): PlayerPoolProfile[] {
  return ALL_ROLES.map((role) => {
    const statMap = new Map<
      string,
      { games: number; wins: number; gd14Sum: number }
    >();

    for (const game of games) {
      const champId = isOpponent ? game.opponentPicks[role] : game.ourPicks[role];
      if (!champId) continue;
      const didWin = isOpponent ? game.win : !game.win;
      const gd = isOpponent
        ? game.opponentRoleDeltasAt14[role].gd14
        : -game.opponentRoleDeltasAt14[role].gd14;

      const prev = statMap.get(champId) ?? { games: 0, wins: 0, gd14Sum: 0 };
      statMap.set(champId, {
        games: prev.games + 1,
        wins: prev.wins + (didWin ? 1 : 0),
        gd14Sum: prev.gd14Sum + gd,
      });
    }

    const comfortPicks: ComfortPickStat[] = [...statMap.entries()]
      .map(([championId, agg]) => ({
        championId,
        games: agg.games,
        wins: agg.wins,
        gd14Avg: Math.round(agg.gd14Sum / agg.games),
        kda: Number((2.8 + (agg.wins / agg.games) * 2.4).toFixed(1)),
      }))
      .sort((a, b) => b.games - a.games || b.wins - a.wins);

    const fb = fallbackRoster?.find((r) => r.role === role);
    const meta = playerMeta?.[role];
    return {
      role,
      playerName: meta?.name ?? fb?.playerName ?? `Player ${role}`,
      signatureStyle: meta?.signatureStyle ?? fb?.signatureStyle ?? 'Competitive Meta Pool',
      comfortPicks: comfortPicks.length > 0 ? comfortPicks : fb?.comfortPicks ?? [],
    };
  });
}

function defaultRoleTelemetry(gd14 = 0): RoleTelemetryAt14 {
  return {
    gd14,
    xpd14: Math.round(gd14 * 0.65),
    csd14: Math.round(gd14 / 35),
    roamCount: 1,
    soloKills: gd14 >= 350 ? 1 : 0,
    firstTowerParticipation: gd14 >= 250,
  };
}

interface GridTeam {
  id?: string;
  name?: string;
  shortName?: string;
  region?: string;
  macroIdentityTag?: string;
  players?: Array<{ role?: string; name?: string; signatureStyle?: string }>;
}

interface GridDraftAction {
  type?: string;
  teamId?: string;
  champion?: string;
  championId?: string;
  role?: string;
}

interface GridPlayerStat {
  teamId?: string;
  name?: string;
  role?: string;
  champion?: string;
  championId?: string;
  kills?: number;
  deaths?: number;
  assists?: number;
  gd14?: number;
  xpd14?: number;
  csd14?: number;
  roamCount?: number;
  soloKills?: number;
  firstTowerParticipation?: boolean;
}

interface GridObjectiveSummary {
  voidgrubsTaken?: number;
  firstDragonTaken?: boolean;
  firstDragonTimeSec?: number | null;
  heraldTaken?: boolean;
  heraldPlates?: number;
  baronSetupLeadSec?: number;
  crossMapTradeSuccess?: boolean;
}

interface GridGamePayload {
  id?: string;
  sequenceNumber?: number;
  durationSec?: number;
  blueTeamId?: string;
  redTeamId?: string;
  winnerTeamId?: string;
  junglePath?: string;
  draftActions?: GridDraftAction[];
  objectives?: Record<string, GridObjectiveSummary>;
  players?: GridPlayerStat[];
  spatialEvents?: MapSpatialEvent[];
}

interface GridSeriesPayload {
  id?: string;
  title?: string;
  format?: string;
  patch?: string;
  ourTeamId?: string;
  teams?: GridTeam[];
  games?: GridGamePayload[];
}

function parseGridSeriesJson(
  obj: GridSeriesPayload,
  warnings: string[]
): ParseScoutingResult {
  const teams = Array.isArray(obj.teams) ? obj.teams : [];
  const rawGames = Array.isArray(obj.games) ? obj.games : [];
  if (teams.length < 2 || rawGames.length === 0) {
    return {
      ok: false,
      formatDetected: 'GRID_SERIES_JSON',
      errors: [
        'GRID series JSON requires at least 2 teams and 1 game entry inside "games".',
      ],
      warnings,
    };
  }

  const ourTeam =
    teams.find((t) => t.id === obj.ourTeamId) ??
    teams.find((t) => t.name?.toLowerCase().includes('cloud9')) ??
    teams[0];
  const oppTeam = teams.find((t) => t.id !== ourTeam.id) ?? teams[1];

  const ourTeamId = ourTeam.id ?? 'our-team';
  const oppTeamId = oppTeam.id ?? 'opp-team';

  const playerMeta: Partial<Record<Role, { name: string; signatureStyle: string }>> = {};
  if (Array.isArray(oppTeam.players)) {
    for (const p of oppTeam.players) {
      const role = normalizeRole(p.role);
      if (role && p.name) {
        playerMeta[role] = {
          name: p.name,
          signatureStyle: p.signatureStyle ?? 'Scouted Tournament Pool',
        };
      }
    }
  }

  const parsedGames: GameTelemetry[] = [];

  for (let i = 0; i < rawGames.length; i++) {
    const g = rawGames[i];
    const gameId = g.id ?? `GRID-G${i + 1}`;
    const opponentSide: Side = g.blueTeamId === oppTeamId ? 'BLUE' : 'RED';
    const win = g.winnerTeamId === oppTeamId;
    const junglePath = normalizeJunglePath(g.junglePath);

    const oppPicks: Partial<Record<Role, string>> = {};
    const ourPicks: Partial<Record<Role, string>> = {};
    const oppBans: string[] = [];
    const ourBans: string[] = [];

    const deltas: Partial<Record<Role, RoleTelemetryAt14>> = {};

    if (Array.isArray(g.players)) {
      for (const pl of g.players) {
        const role = normalizeRole(pl.role);
        const champRaw = pl.champion ?? pl.championId ?? '';
        const resolved = resolveChampionId(champRaw);
        if (!resolved && champRaw) {
          warnings.push(`Game ${gameId}: unrecognized champion "${champRaw}" skipped.`);
        }
        if (pl.teamId === oppTeamId && role) {
          if (resolved) oppPicks[role] = resolved;
          deltas[role] = {
            gd14: typeof pl.gd14 === 'number' ? pl.gd14 : 0,
            xpd14: typeof pl.xpd14 === 'number' ? pl.xpd14 : 0,
            csd14: typeof pl.csd14 === 'number' ? pl.csd14 : 0,
            roamCount: typeof pl.roamCount === 'number' ? pl.roamCount : 1,
            soloKills: typeof pl.soloKills === 'number' ? pl.soloKills : 0,
            firstTowerParticipation: Boolean(pl.firstTowerParticipation),
          };
          if (pl.name && !playerMeta[role]) {
            playerMeta[role] = {
              name: pl.name,
              signatureStyle: 'GRID Series Telemetry',
            };
          }
        } else if (pl.teamId === ourTeamId && role && resolved) {
          ourPicks[role] = resolved;
        }
      }
    }

    if (Array.isArray(g.draftActions)) {
      for (const act of g.draftActions) {
        const actionType = act.type?.toLowerCase();
        const champRaw = act.champion ?? act.championId ?? '';
        const resolved = resolveChampionId(champRaw);
        if (!resolved) {
          if (champRaw) {
            warnings.push(`Game ${gameId}: unrecognized draft champion "${champRaw}".`);
          }
          continue;
        }
        if (actionType === 'ban') {
          if (act.teamId === oppTeamId) oppBans.push(resolved);
          else if (act.teamId === ourTeamId) ourBans.push(resolved);
        } else if (actionType === 'pick') {
          const role = normalizeRole(act.role);
          if (role) {
            if (act.teamId === oppTeamId && !oppPicks[role]) oppPicks[role] = resolved;
            if (act.teamId === ourTeamId && !ourPicks[role]) ourPicks[role] = resolved;
          }
        }
      }
    }

    // Ensure all 5 roles are populated deterministically
    const defaultFallbacks: Record<Role, string> = {
      TOP: 'ksante',
      JGL: 'skarner',
      MID: 'orianna',
      BOT: 'varus',
      SUP: 'rell',
    };
    const finalOppPicks = {} as Record<Role, string>;
    const finalOurPicks = {} as Record<Role, string>;
    const finalDeltas = {} as Record<Role, RoleTelemetryAt14>;
    for (const r of ALL_ROLES) {
      finalOppPicks[r] = oppPicks[r] ?? defaultFallbacks[r];
      finalOurPicks[r] = ourPicks[r] ?? defaultFallbacks[r];
      finalDeltas[r] = deltas[r] ?? defaultRoleTelemetry(0);
    }

    const oppObj = g.objectives?.[oppTeamId] ?? {};
    const voidgrubsTaken = typeof oppObj.voidgrubsTaken === 'number' ? oppObj.voidgrubsTaken : 3;
    const firstDragonTaken = Boolean(oppObj.firstDragonTaken);

    parsedGames.push({
      gameId,
      patch: obj.patch ?? '15.11',
      opponentSide,
      win,
      durationSec: typeof g.durationSec === 'number' ? g.durationSec : 1800,
      junglePath,
      voidgrubsTaken,
      firstDragonTaken,
      firstDragonTimeSec:
        typeof oppObj.firstDragonTimeSec === 'number' ? oppObj.firstDragonTimeSec : null,
      heraldTaken: Boolean(oppObj.heraldTaken),
      heraldPlates: typeof oppObj.heraldPlates === 'number' ? oppObj.heraldPlates : 1,
      baronSetupLeadSec:
        typeof oppObj.baronSetupLeadSec === 'number' ? oppObj.baronSetupLeadSec : 25,
      crossMapTradeSuccess: Boolean(oppObj.crossMapTradeSuccess),
      opponentPicks: finalOppPicks,
      opponentBans: oppBans,
      ourPicks: finalOurPicks,
      ourBans,
      opponentRoleDeltasAt14: finalDeltas,
      spatialEvents:
        Array.isArray(g.spatialEvents) && g.spatialEvents.length > 0
          ? g.spatialEvents
          : synthesizeSpatialEvents(
              gameId,
              opponentSide,
              junglePath,
              voidgrubsTaken,
              firstDragonTaken
            ),
    });
  }

  const oppRoster = buildRosterFromGames(parsedGames, true, playerMeta);
  const ourRoster = buildRosterFromGames(
    parsedGames,
    false,
    undefined,
    CLOUD9_BLUE_ROSTER
  );

  const oppName = oppTeam.name ?? 'Imported GRID Opponent';
  const dataset: TeamScoutingDataset = {
    id: obj.id ?? `grid-${oppName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    opponentName: oppName,
    opponentShort: oppTeam.shortName ?? oppName.slice(0, 3).toUpperCase(),
    region: oppTeam.region ?? 'GRID Import',
    macroIdentityTag:
      oppTeam.macroIdentityTag ?? 'GRID Series Telemetry Scouting Import',
    summary: `Imported ${parsedGames.length} official series game(s) for ${oppName} vs ${ourTeam.name ?? 'Our Team'} (patch ${obj.patch ?? '15.11'}).`,
    ourTeamName: ourTeam.name ?? 'Cloud9 Blue',
    ourRoster,
    opponentRoster: oppRoster,
    games: parsedGames,
  };

  return {
    ok: true,
    formatDetected: 'GRID_SERIES_JSON',
    dataset,
    errors: [],
    warnings,
  };
}

function parseNativeSkydraftJson(
  raw: Record<string, unknown>,
  warnings: string[]
): ParseScoutingResult {
  if (
    typeof raw.opponentName !== 'string' ||
    !Array.isArray(raw.games) ||
    raw.games.length === 0
  ) {
    return {
      ok: false,
      formatDetected: 'SKYDRAFT_JSON',
      errors: [
        'SkyDraft JSON dataset must contain "opponentName" and a non-empty "games" array.',
      ],
      warnings,
    };
  }

  const candidate = raw as unknown as TeamScoutingDataset;
  const normalizedGames: GameTelemetry[] = [];

  for (let i = 0; i < candidate.games.length; i++) {
    const g = candidate.games[i];
    if (!g || !g.opponentPicks || !g.opponentRoleDeltasAt14) {
      return {
        ok: false,
        formatDetected: 'SKYDRAFT_JSON',
        errors: [`Game index ${i} is missing opponentPicks or opponentRoleDeltasAt14.`],
        warnings,
      };
    }

    const oppPicks = {} as Record<Role, string>;
    const ourPicks = {} as Record<Role, string>;
    for (const r of ALL_ROLES) {
      const oppRaw = g.opponentPicks[r] ?? 'ksante';
      const oppId = resolveChampionId(oppRaw) ?? oppRaw;
      if (!getChampionById(oppId)) {
        warnings.push(`Game ${g.gameId}: unknown opponent ${r} champion "${oppRaw}".`);
      }
      oppPicks[r] = oppId;

      const ourRaw = g.ourPicks?.[r] ?? 'ksante';
      const ourId = resolveChampionId(ourRaw) ?? ourRaw;
      ourPicks[r] = ourId;
    }

    const oppBans = (g.opponentBans ?? []).map((b) => resolveChampionId(b) ?? b);
    const ourBans = (g.ourBans ?? []).map((b) => resolveChampionId(b) ?? b);
    const side: Side = g.opponentSide === 'RED' ? 'RED' : 'BLUE';
    const path = normalizeJunglePath(g.junglePath);

    normalizedGames.push({
      ...g,
      gameId: g.gameId || `IMPORT-G${i + 1}`,
      patch: g.patch || '15.11',
      opponentSide: side,
      win: Boolean(g.win),
      durationSec: typeof g.durationSec === 'number' ? g.durationSec : 1800,
      junglePath: path,
      voidgrubsTaken: typeof g.voidgrubsTaken === 'number' ? g.voidgrubsTaken : 0,
      firstDragonTaken: Boolean(g.firstDragonTaken),
      firstDragonTimeSec: g.firstDragonTimeSec ?? null,
      heraldTaken: Boolean(g.heraldTaken),
      heraldPlates: typeof g.heraldPlates === 'number' ? g.heraldPlates : 0,
      baronSetupLeadSec:
        typeof g.baronSetupLeadSec === 'number' ? g.baronSetupLeadSec : 0,
      crossMapTradeSuccess: Boolean(g.crossMapTradeSuccess),
      opponentPicks: oppPicks,
      opponentBans: oppBans,
      ourPicks,
      ourBans,
      spatialEvents:
        Array.isArray(g.spatialEvents) && g.spatialEvents.length > 0
          ? g.spatialEvents
          : synthesizeSpatialEvents(
              g.gameId || `IMPORT-G${i + 1}`,
              side,
              path,
              g.voidgrubsTaken ?? 0,
              Boolean(g.firstDragonTaken)
            ),
    });
  }

  const dataset: TeamScoutingDataset = {
    id: candidate.id || `import-${candidate.opponentName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    opponentName: candidate.opponentName,
    opponentShort:
      candidate.opponentShort || candidate.opponentName.slice(0, 3).toUpperCase(),
    region: candidate.region || 'Imported',
    macroIdentityTag: candidate.macroIdentityTag || 'Imported Scouting Profile',
    summary:
      candidate.summary ||
      `Imported scouting dataset with ${normalizedGames.length} game(s).`,
    ourTeamName: candidate.ourTeamName || 'Cloud9 Blue',
    ourRoster:
      Array.isArray(candidate.ourRoster) && candidate.ourRoster.length === 5
        ? candidate.ourRoster
        : CLOUD9_BLUE_ROSTER,
    opponentRoster:
      Array.isArray(candidate.opponentRoster) && candidate.opponentRoster.length === 5
        ? candidate.opponentRoster
        : buildRosterFromGames(normalizedGames, true),
    games: normalizedGames,
  };

  return {
    ok: true,
    formatDetected: 'SKYDRAFT_JSON',
    dataset,
    errors: [],
    warnings,
  };
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseBool(val: string | undefined): boolean {
  if (!val) return false;
  const v = val.trim().toLowerCase();
  return v === 'true' || v === '1' || v === 'yes' || v === 'w' || v === 'win';
}

function parseNum(val: string | undefined, fallback = 0): number {
  if (!val) return fallback;
  const parsed = Number(val.trim());
  return Number.isFinite(parsed) ? parsed : fallback;
}

function parseTelemetryCsv(rawText: string, warnings: string[]): ParseScoutingResult {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return {
      ok: false,
      formatDetected: 'TELEMETRY_CSV',
      errors: ['Telemetry CSV must contain a header row and at least one data row.'],
      warnings,
    };
  }

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const requiredCols = ['team_name', 'game_id', 'jungle_path', 'opp_top', 'opp_jgl', 'opp_mid', 'opp_bot', 'opp_sup'];
  const missingCols = requiredCols.filter((c) => !headers.includes(c));
  if (missingCols.length > 0) {
    return {
      ok: false,
      formatDetected: 'TELEMETRY_CSV',
      errors: [`CSV missing required column(s): ${missingCols.join(', ')}`],
      warnings,
    };
  }

  const games: GameTelemetry[] = [];
  let opponentName = 'CSV Opponent';
  let opponentShort = 'CSV';
  let region = 'Scrim Import';
  let ourTeamName = 'Cloud9 Blue';

  for (let rowIdx = 1; rowIdx < lines.length; rowIdx++) {
    const cells = splitCsvLine(lines[rowIdx]);
    if (cells.length !== headers.length) {
      warnings.push(`Row ${rowIdx + 1}: column count mismatch (${cells.length} vs ${headers.length}); skipped.`);
      continue;
    }
    const row: Record<string, string> = {};
    headers.forEach((h, i) => {
      row[h] = cells[i] ?? '';
    });

    if (rowIdx === 1) {
      opponentName = row.team_name || opponentName;
      opponentShort = row.team_short || opponentName.slice(0, 3).toUpperCase();
      region = row.region || region;
      ourTeamName = row.our_team || ourTeamName;
    }

    const gameId = row.game_id || `CSV-G${rowIdx}`;
    const opponentSide: Side =
      row.opponent_side?.toUpperCase() === 'RED' ? 'RED' : 'BLUE';
    const win = parseBool(row.win);
    const junglePath = normalizeJunglePath(row.jungle_path);
    const voidgrubsTaken = parseNum(row.voidgrubs_taken, 0);
    const firstDragonTaken = parseBool(row.first_dragon_taken);
    const firstDragonTimeSec =
      row.first_dragon_time_sec && row.first_dragon_time_sec.trim() !== ''
        ? parseNum(row.first_dragon_time_sec, 350)
        : null;

    const resolveRolePick = (col: string, fallback: string): string => {
      const raw = row[col] ?? '';
      const resolved = resolveChampionId(raw);
      if (!resolved) {
        if (raw) {
          warnings.push(`Row ${rowIdx + 1} (${gameId}): unknown champion "${raw}" for ${col}; mapped to ${fallback}.`);
        }
        return fallback;
      }
      return resolved;
    };

    const resolveList = (raw: string | undefined): string[] => {
      if (!raw) return [];
      return raw
        .split(/[|;]/)
        .map((s) => s.trim())
        .filter(Boolean)
        .map((item) => {
          const id = resolveChampionId(item);
          if (!id) {
            warnings.push(`Row ${rowIdx + 1} (${gameId}): unknown ban "${item}".`);
            return item.toLowerCase();
          }
          return id;
        });
    };

    const opponentPicks: Record<Role, string> = {
      TOP: resolveRolePick('opp_top', 'ksante'),
      JGL: resolveRolePick('opp_jgl', 'skarner'),
      MID: resolveRolePick('opp_mid', 'orianna'),
      BOT: resolveRolePick('opp_bot', 'varus'),
      SUP: resolveRolePick('opp_sup', 'rell'),
    };

    const ourPicks: Record<Role, string> = {
      TOP: resolveRolePick('our_top', 'gnar'),
      JGL: resolveRolePick('our_jgl', 'sejuani'),
      MID: resolveRolePick('our_mid', 'azir'),
      BOT: resolveRolePick('our_bot', 'ashe'),
      SUP: resolveRolePick('our_sup', 'braum'),
    };

    const opponentRoleDeltasAt14: Record<Role, RoleTelemetryAt14> = {
      TOP: defaultRoleTelemetry(parseNum(row.top_gd14, 0)),
      JGL: defaultRoleTelemetry(parseNum(row.jgl_gd14, 0)),
      MID: defaultRoleTelemetry(parseNum(row.mid_gd14, 0)),
      BOT: defaultRoleTelemetry(parseNum(row.bot_gd14, 0)),
      SUP: defaultRoleTelemetry(parseNum(row.sup_gd14, 0)),
    };

    games.push({
      gameId,
      patch: row.patch || '15.11',
      opponentSide,
      win,
      durationSec: parseNum(row.duration_sec, 1800),
      junglePath,
      voidgrubsTaken,
      firstDragonTaken,
      firstDragonTimeSec,
      heraldTaken: parseBool(row.herald_taken),
      heraldPlates: parseNum(row.herald_plates, 0),
      baronSetupLeadSec: parseNum(row.baron_setup_lead_sec, 20),
      crossMapTradeSuccess: parseBool(row.cross_map_trade_success),
      opponentPicks,
      opponentBans: resolveList(row.opp_bans),
      ourPicks,
      ourBans: resolveList(row.our_bans),
      opponentRoleDeltasAt14,
      spatialEvents: synthesizeSpatialEvents(
        gameId,
        opponentSide,
        junglePath,
        voidgrubsTaken,
        firstDragonTaken
      ),
    });
  }

  if (games.length === 0) {
    return {
      ok: false,
      formatDetected: 'TELEMETRY_CSV',
      errors: ['No valid telemetry rows could be parsed from CSV.'],
      warnings,
    };
  }

  const dataset: TeamScoutingDataset = {
    id: `csv-${opponentName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    opponentName,
    opponentShort,
    region,
    macroIdentityTag: 'CSV Scrim Telemetry Import',
    summary: `Imported ${games.length} scrim telemetry game(s) for ${opponentName} vs ${ourTeamName}.`,
    ourTeamName,
    ourRoster: buildRosterFromGames(games, false, undefined, CLOUD9_BLUE_ROSTER),
    opponentRoster: buildRosterFromGames(games, true),
    games,
  };

  return {
    ok: true,
    formatDetected: 'TELEMETRY_CSV',
    dataset,
    errors: [],
    warnings,
  };
}

export function parseScoutingInput(
  rawText: string,
  fileName?: string
): ParseScoutingResult {
  const trimmed = rawText.trim();
  const warnings: string[] = [];

  if (!trimmed) {
    return {
      ok: false,
      formatDetected: 'UNKNOWN',
      errors: ['Input text is empty. Paste GRID JSON, SkyDraft JSON, or Scrim CSV.'],
      warnings,
    };
  }

  const looksLikeJson =
    trimmed.startsWith('{') ||
    trimmed.startsWith('[') ||
    fileName?.toLowerCase().endsWith('.json');

  if (looksLikeJson) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid JSON syntax';
      return {
        ok: false,
        formatDetected: 'UNKNOWN',
        errors: [`Malformed JSON: ${msg}`],
        warnings,
      };
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        ok: false,
        formatDetected: 'UNKNOWN',
        errors: ['JSON root must be an object matching GRID seriesState or SkyDraft dataset schema.'],
        warnings,
      };
    }

    const obj = parsed as Record<string, unknown>;
    const formatHint: ScoutingInputFormat =
      Array.isArray(obj.teams) && Array.isArray(obj.games)
        ? 'GRID_SERIES_JSON'
        : typeof obj.opponentName === 'string' && Array.isArray(obj.games)
          ? 'SKYDRAFT_JSON'
          : 'UNKNOWN';

    if (formatHint === 'GRID_SERIES_JSON') {
      return parseGridSeriesJson(obj as unknown as GridSeriesPayload, warnings);
    }
    if (formatHint === 'SKYDRAFT_JSON') {
      return parseNativeSkydraftJson(obj, warnings);
    }
    return {
      ok: false,
      formatDetected: 'UNKNOWN',
      errors: [
        'Unrecognized JSON schema. Expected GRID seriesState ({ teams, games }) or SkyDraft dataset ({ opponentName, games }).',
      ],
      warnings,
    };
  }

  // Fallback to CSV detection
  if (trimmed.includes(',') && trimmed.includes('\n')) {
    return parseTelemetryCsv(trimmed, warnings);
  }

  return {
    ok: false,
    formatDetected: 'UNKNOWN',
    errors: [
      'Unrecognized input format. Provide valid GRID JSON, SkyDraft JSON, or comma-separated CSV telemetry.',
    ],
    warnings,
  };
}
