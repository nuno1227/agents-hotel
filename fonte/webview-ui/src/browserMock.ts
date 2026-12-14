/**
 * Browser runtime mock — fetches assets and injects the same postMessage
 * events the VS Code extension would send.
 *
 * In Vite dev, it prefers pre-decoded JSON endpoints from middleware.
 * In plain browser builds, it falls back to decoding PNGs at runtime.
 *
 * Only imported in browser runtime; tree-shaken from VS Code webview runtime.
 */

import { rgbaToHex } from '../../core/src/assets/colorUtils.ts';
import {
  FLOOR_TILE_SIZE,
  WALL_BITMASK_COUNT,
  WALL_GRID_COLS,
  WALL_PIECE_HEIGHT,
  WALL_PIECE_WIDTH,
} from '../../core/src/assets/constants.ts';
import type { AssetIndex, CatalogEntry } from '../../core/src/assets/types.ts';
import { DEFAULT_CHARACTER_PROFILES } from '../../core/src/defaultCharacterProfiles.ts';

interface MockPayload {
  floorSprites: string[][][];
  wallSets: string[][][][];
  carpetSets: string[][][][];
  furnitureCatalog: CatalogEntry[];
  furnitureSprites: Record<string, string[][]>;
  layout: unknown;
}

// ── Module-level state ─────────────────────────────────────────────────────────

let mockPayload: MockPayload | null = null;

// ── PNG decode helpers (browser fallback) ───────────────────────────────────

interface DecodedPng {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

function getPixel(
  data: Uint8ClampedArray,
  width: number,
  x: number,
  y: number,
): [number, number, number, number] {
  const idx = (y * width + x) * 4;
  return [data[idx], data[idx + 1], data[idx + 2], data[idx + 3]];
}

function readSprite(
  png: DecodedPng,
  width: number,
  height: number,
  offsetX = 0,
  offsetY = 0,
): string[][] {
  const sprite: string[][] = [];
  for (let y = 0; y < height; y++) {
    const row: string[] = [];
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = getPixel(png.data, png.width, offsetX + x, offsetY + y);
      row.push(rgbaToHex(r, g, b, a));
    }
    sprite.push(row);
  }
  return sprite;
}

async function decodePng(url: string): Promise<DecodedPng> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch PNG: ${url} (${res.status.toString()})`);
  }
  const blob = await res.blob();
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('Failed to create 2d canvas context for PNG decode');
  }
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return { width: canvas.width, height: canvas.height, data: imageData.data };
}

async function fetchJsonOptional<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

function getIndexedAssetPath(kind: 'floors' | 'walls', relPath: string): string {
  return relPath.startsWith(`${kind}/`) ? relPath : `${kind}/${relPath}`;
}

async function decodeFloorsFromPng(base: string, index: AssetIndex): Promise<string[][][]> {
  const floors: string[][][] = [];
  for (const relPath of index.floors) {
    const png = await decodePng(`${base}assets/${getIndexedAssetPath('floors', relPath)}`);
    floors.push(readSprite(png, FLOOR_TILE_SIZE, FLOOR_TILE_SIZE));
  }
  return floors;
}

async function decodeWallsFromPng(base: string, index: AssetIndex): Promise<string[][][][]> {
  const wallSets: string[][][][] = [];
  for (const relPath of index.walls) {
    const png = await decodePng(`${base}assets/${getIndexedAssetPath('walls', relPath)}`);
    const set: string[][][] = [];
    for (let mask = 0; mask < WALL_BITMASK_COUNT; mask++) {
      const ox = (mask % WALL_GRID_COLS) * WALL_PIECE_WIDTH;
      const oy = Math.floor(mask / WALL_GRID_COLS) * WALL_PIECE_HEIGHT;
      set.push(readSprite(png, WALL_PIECE_WIDTH, WALL_PIECE_HEIGHT, ox, oy));
    }
    wallSets.push(set);
  }
  return wallSets;
}

async function decodeFurnitureFromPng(
  base: string,
  catalog: CatalogEntry[],
): Promise<Record<string, string[][]>> {
  const sprites: Record<string, string[][]> = {};
  for (const entry of catalog) {
    const png = await decodePng(`${base}assets/${entry.furniturePath}`);
    sprites[entry.id] = readSprite(png, entry.width, entry.height);
  }
  return sprites;
}

// ── Public API ─────────────────────────────────────────────────────────────────

/**
 * Call before createRoot() in main.tsx.
 * Fetches all pre-decoded assets from the Vite dev server and stores them
 * for dispatchMockMessages().
 */
export async function initBrowserMock(): Promise<void> {
  console.log('[BrowserMock] Loading assets...');

  const base = import.meta.env.BASE_URL; // '/' in dev, '/sub/' with a subpath, './' in production

  const [assetIndex, catalog] = await Promise.all([
    fetch(`${base}assets/asset-index.json`).then((r) => r.json()) as Promise<AssetIndex>,
    fetch(`${base}assets/furniture-catalog.json`).then((r) => r.json()) as Promise<CatalogEntry[]>,
  ]);

  const shouldTryDecoded = import.meta.env.DEV || import.meta.env.MODE === 'gambiarra';
  const [decodedFloors, decodedWalls, decodedFurniture] = shouldTryDecoded
    ? await Promise.all([
        fetchJsonOptional<string[][][]>(`${base}assets/decoded/floors.json`),
        fetchJsonOptional<string[][][][]>(`${base}assets/decoded/walls.json`),
        fetchJsonOptional<Record<string, string[][]>>(`${base}assets/decoded/furniture.json`),
      ])
    : [null, null, null];

  const hasDecoded = !!(decodedFloors && decodedWalls && decodedFurniture);

  if (!hasDecoded) {
    if (shouldTryDecoded) {
      console.log('[BrowserMock] Decoded JSON not found, decoding PNG assets in browser...');
    } else {
      console.log('[BrowserMock] Decoding PNG assets in browser...');
    }
  }

  const [floorSprites, wallSets, furnitureSprites] = hasDecoded
    ? [decodedFloors!, decodedWalls!, decodedFurniture!]
    : await Promise.all([
        decodeFloorsFromPng(base, assetIndex),
        decodeWallsFromPng(base, assetIndex),
        decodeFurnitureFromPng(base, catalog),
      ]);

  const hotelToken = new URLSearchParams(location.hash.slice(1)).get('ga');
  const saved = hotelToken ? await fetch('/layout', {headers:{Authorization:'Bearer '+hotelToken},cache:'no-store'}).then(r => {
    if (!r.ok) throw Error('Falha ao carregar o layout salvo');
    return r.json();
  }) : null;
  const layout = saved ?? (assetIndex.defaultLayout
    ? await fetch(`${base}assets/${assetIndex.defaultLayout}`).then((r) => r.json())
    : null);

  // Carpets only have a decoded-JSON endpoint (no PNG fallback / asset-index
  // entry); empty array is fine — the carpet tab just won't render variants.
  const carpetSets =
    (shouldTryDecoded
      ? await fetchJsonOptional<string[][][][]>(`${base}assets/decoded/carpets.json`)
      : null) ?? [];

  mockPayload = {
    floorSprites,
    wallSets,
    carpetSets,
    furnitureCatalog: catalog,
    furnitureSprites,
    layout,
  };

  console.log(
    `[BrowserMock] Ready (${hasDecoded ? 'decoded-json' : 'browser-png-decode'}) — ${floorSprites.length} floors, ${wallSets.length} wall sets, ${carpetSets.length} carpets, ${catalog.length} furniture items`,
  );
}

/**
 * Call inside a useEffect in App.tsx -- after the window message listener
 * in useExtensionMessages has been registered.
 *
 * Only used in Vite dev mode (npm run dev). In standalone server mode and
 * VS Code mode, the server/extension sends all state over the transport.
 */
export function dispatchMockMessages(): void {
  if (!mockPayload) return;

  const { floorSprites, wallSets, carpetSets, furnitureCatalog, furnitureSprites, layout } =
    mockPayload;

  function dispatch(data: unknown): void {
    window.dispatchEvent(new MessageEvent('message', { data, source: window, origin: location.origin }));
  }

  // Must match the load order defined in CLAUDE.md:
  // characterProfilesLoaded -> characterSpritesLoaded -> floorTilesLoaded -> wallTilesLoaded
  //   -> carpetTilesLoaded -> furnitureAssetsLoaded -> layoutLoaded
  dispatch({ type: 'characterProfilesLoaded', profiles: DEFAULT_CHARACTER_PROFILES });
  dispatch({ type: 'characterSpritesLoaded', characters: [] });
  dispatch({ type: 'floorTilesLoaded', sprites: floorSprites });
  dispatch({ type: 'wallTilesLoaded', sets: wallSets });
  dispatch({ type: 'carpetTilesLoaded', sets: carpetSets });
  dispatch({ type: 'furnitureAssetsLoaded', catalog: furnitureCatalog, sprites: furnitureSprites });
  dispatch({ type: 'layoutLoaded', layout });
  dispatch({
    type: 'settingsLoaded',
    soundEnabled: false,
    extensionVersion: hotelVersion,
    lastSeenVersion: localStorage.getItem('gambiarra-agent:seen') ?? '0.0',
  });

  console.log('[BrowserMock] Messages dispatched');
  startGambiarra(dispatch);
}

export interface GambiarraSession {
  agentId: number;
  session: string;
  source: string;
  target?: string;
  promptable?: boolean;
  channel?: string | null;
  promptHint?: string;
  cwd?: string;
  activity?: string;
  tool?: string | null;
  at?: number;
}

let connected = false;
function startGambiarra(send: (msg: unknown) => void) {
  if (connected) return;
  connected = true;
  const sessions = new Map<string, { id: number; last: string; tool?: string; meta?: GambiarraSession }>();
  let nextId = 1;
  async function sync() {
    try {
      const token = new URLSearchParams(location.hash.slice(1)).get('ga');
      const response = await fetch('/sessoes', { cache: 'no-store', headers: token ? {Authorization:'Bearer '+token} : {} });
      if (!response.ok) throw Error(String(response.status));
      const rows = await response.json() as Array<{
        session:string; id:string; tool:string|null; activity:string; source?:string; errorAt?:number;
        target?:string; promptable?:boolean; channel?:string|null; promptHint?:string; cwd?:string; at?:number;
      }>;
      window.dispatchEvent(new CustomEvent('ga-status',{detail:rows.length?'':'Aguardando conversa'}));
      const present = new Set(rows.map(row => row.session));
      for (const [key,agent] of sessions) {
         if (!present.has(key)) {
          if (!key.startsWith('desktop:')) {
            // Silence means idle, not checkout. Keep the character and its seat.
            if (agent.last !== 'absent:idle') {
              if (agent.tool) send({type:'agentToolDone',id:agent.id,toolId:agent.tool});
              send({type:'agentStatus',id:agent.id,status:'waiting'});
              agent.tool = undefined;
              agent.last = 'absent:idle';
            }
            if (agent.meta) {
              agent.meta = { ...agent.meta, activity: 'repouso', tool: null };
            }
            continue;
          }
           send({type:'agentClosed',id:agent.id});
          sessions.delete(key);
        }
      }
      for (const row of rows) {
        let agent = sessions.get(row.session);
        if (!agent) {
          agent = {id:nextId++, last:''};
          sessions.set(row.session, agent);
          send({type:'agentCreated', id:agent.id, directoryName:row.session.startsWith('desktop:') ? row.source : (row.source || 'Gambiarra')+' · '+row.session.slice(-6)});
        }
        agent.meta = {
          agentId: agent.id,
          session: row.session,
          source: row.source || 'GambiarraInfinite',
          target: row.target,
          promptable: row.promptable,
          channel: row.channel,
          promptHint: row.promptHint,
          cwd: row.cwd,
          activity: row.activity,
          tool: row.tool,
          at: row.at,
        };
        if (row.errorAt) angryUntil.set(agent.id,row.errorAt+4000);
        if (agent.last === row.id) continue;
        agent.last = row.id;
        const id = agent.id;
        const toolId = row.id.replace(/:(inicio|fim)$/, '');
        if (agent.tool && agent.tool !== toolId) send({type:'agentToolDone',id,toolId:agent.tool});
        if (row.activity === 'repouso') {
          send({type:'agentStatus', id, status:'waiting'});
          agent.tool = undefined;
        } else {
          const raw = (row.tool || 'tool').toLowerCase();
          const toolName = ({
            read:'Read', read_file:'Read', view_file:'Read',
            grep:'Grep', grep_search:'Grep', search:'Grep',
            glob:'Glob', find_by_name:'Glob', list_dir:'Glob',
            patch:'Edit', apply_patch:'Edit', edit:'Edit', replace_file_content:'Edit', multi_replace_file_content:'Edit',
            write:'Write', write_to_file:'Write', create_file:'Write',
            shell:'Bash', bash:'Bash', exec:'Bash', exec_command:'Bash', run_command:'Bash',
          } as Record<string,string>)[raw] || row.tool || 'tool';
          if (agent.tool !== toolId) send({type:'agentToolStart',id,toolId,toolName,status:toolName});
          agent.tool = toolId;
          if (row.activity === 'fim') {
            send({type:'agentToolDone',id,toolId});
            agent.tool = undefined;
          }
        }
      }
      const list = Array.from(sessions.values()).map(s => s.meta).filter((m): m is GambiarraSession => Boolean(m));
      window.dispatchEvent(new CustomEvent('ga-sessions', { detail: list }));
    } catch (error) { window.dispatchEvent(new CustomEvent('ga-status',{detail:'Monitor indisponível'})); console.warn('Gambiarra: monitor indisponível', error); }
    window.setTimeout(sync, 1000);
  }
  void sync();
}
import { version as hotelVersion } from '../../../ide/package.json';
import { angryUntil } from './office/anger.js';
