/**
 * Immagine da condividere (D-076): una cartolina 1080×1350 (il formato verticale dei social) con record, voto, MVP
 * in grande e i cinque eroi della squadra con i loro ritratti, disegnata nel browser senza servizi esterni.
 *
 * - `shareCard`: cosa va nell'immagine (testi e eroi), calcolato dal risultato; non tocca il disegno.
 * - `drawShareCard`: disegna la cartolina su un canvas 2D.
 * - `renderShareImage`: carica caratteri e ritratti (quelli grandi; se mancano, quelli piccoli; se mancano anche
 *   quelli, le iniziali) e restituisce il file JPEG (circa 200 kB: un PNG sarebbe di oltre 1 MB).
 * - `shareImage`: lo condivide con il pannello del telefono se il browser lo permette, altrimenti lo scarica.
 */
import { dayLabel } from '../application/selectors';
import type { RunResult } from '../domain/analytics';
import { getHero, type GameData } from '../domain/catalog';
import { dailyDayOfSeed, dailyMode } from '../domain/modes';
import { ROLES, type HeroVariant } from '../domain/types';
import { modeName } from './components/RunInfo';
import { hueFor, initials, roleName } from './format';
import { largePortraitUrl, portraitUrl } from './portraits';
import { APP_TAGLINE, APP_TITLE, T } from './strings';

export const SHARE_IMAGE_SIZE = { width: 1080, height: 1350 } as const;

/** Qualità del JPEG: a 0,9 l'immagine resta nitida e pesa circa 200 kB. */
const JPEG_QUALITY = 0.9;

export type ShareCardHero = { hero: HeroVariant; role: string; captain: boolean; mvp: boolean };

export type ShareCard = {
  title: string;
  tagline: string;
  /** Modalità, giorno della Daily ed eventualmente seed. */
  context: string;
  wins: number;
  losses: number;
  rating: string;
  mvp: ShareCardHero;
  /** I cinque eroi nell'ordine dei ruoli. */
  team: ShareCardHero[];
  /** Indirizzo del gioco, senza protocollo. */
  address: string;
  fileName: string;
};

type ShareResult = Pick<RunResult, 'roster' | 'captainId' | 'seed' | 'modeId'> & {
  analysis: Pick<RunResult['analysis'], 'wins' | 'losses' | 'rating' | 'mvpId'>;
};

/** Indirizzo da scrivere sotto l'immagine: quello da cui si gioca, senza protocollo, parametri e index.html. */
export function shareAddress(loc: Pick<Location, 'host' | 'pathname'>): string {
  return `${loc.host}${loc.pathname.replace(/index\.html$/, '')}`;
}

/** Contenuto dell'immagine per un risultato. `seed`: aggiunge il seed alla riga della modalità (se i seed sono visibili). */
export function shareCard(result: ShareResult, data: GameData, opts: { address: string; seed?: boolean }): ShareCard {
  const { wins, losses, rating, mvpId } = result.analysis;
  const daily = dailyMode(result.modeId);
  const day = daily ? dailyDayOfSeed(result.seed) : null;
  const context = [daily && day ? `${daily.name} · ${dayLabel(day)}` : modeName(result.modeId), opts.seed ? `seed ${result.seed}` : null]
    .filter(Boolean)
    .join(' · ');
  const team = ROLES.flatMap((role) => {
    const slot = result.roster.find((s) => s.role === role);
    if (!slot) return [];
    return [{ hero: getHero(data, slot.heroId), role: roleName(data, role), captain: slot.heroId === result.captainId, mvp: slot.heroId === mvpId }];
  });
  return {
    title: APP_TITLE,
    tagline: APP_TAGLINE,
    context,
    wins,
    losses,
    rating,
    mvp: team.find((h) => h.mvp) ?? team[0],
    team,
    address: opts.address,
    fileName: `perfect-alliance-${day ? `daily-${day}-` : ''}${wins}-${losses}.jpg`,
  };
}

// --- Disegno --------------------------------------------------------------------------------------------------

/** Colori dello stile Neon Eclipse (gli stessi di app.css). */
const C = {
  bg: '#0b0620',
  surface: '#160d33',
  text: '#f4eeff',
  muted: '#b3a6d9',
  accent: '#ff3ea5',
  accentGlow: 'rgb(255 62 165 / 0.55)',
  accent2: '#2ee6ff',
  accent2Glow: 'rgb(46 230 255 / 0.5)',
  loss: '#ff5470',
  lossGlow: 'rgb(255 84 112 / 0.5)',
  warn: '#ffb03b',
  dash: '#45327d',
  ink: '#1a0012',
  ratingBg: '#10082a',
};

const FONT = {
  display: 'Orbitron, "Exo 2", sans-serif',
  text: '"Exo 2", system-ui, sans-serif',
  pixel: '"Press Start 2P", monospace',
};

const RATING_COLOR: Record<string, string> = { A: C.accent2, B: C.accent, C: C.warn, D: C.loss };

/** Caratteri usati nell'immagine: il canvas li usa solo se il browser li ha già caricati. */
const FONTS_TO_LOAD = [`800 60px ${FONT.display}`, `600 30px ${FONT.text}`, `700 30px ${FONT.text}`, `46px ${FONT.pixel}`];

/** Percorso di un rettangolo arrotondato (senza `roundRect`, che i browser meno recenti non hanno). */
function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Accorcia il testo con «…» finché non sta nella larghezza indicata (con il carattere già impostato). */
function ellipsize(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxWidth) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

/** Divide il testo in righe che stanno nella larghezza, al massimo `maxLines`; l'ultima si accorcia se serve. */
function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (!line || ctx.measureText(next).width <= maxWidth) line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) lines.splice(maxLines - 1, lines.length, lines.slice(maxLines - 1).join(' '));
  return lines.map((l) => ellipsize(ctx, l, maxWidth));
}

/** Imposta il carattere più grande (da `size` a `min`) con cui il testo sta nella larghezza. */
function fitFont(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, weight: number, family: string, size: number, min: number) {
  for (; size > min; size -= 2) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) return;
  }
  ctx.font = `${weight} ${min}px ${family}`;
}

function drawPortrait(
  ctx: CanvasRenderingContext2D,
  hero: HeroVariant,
  img: CanvasImageSource | null,
  box: { x: number; y: number; size: number; radius: number },
  border: { color: string; width: number; glow?: string },
) {
  const { x, y, size, radius } = box;
  ctx.save();
  if (border.glow) {
    ctx.shadowColor = border.glow;
    ctx.shadowBlur = 36;
  }
  roundRect(ctx, x, y, size, size, radius);
  ctx.fillStyle = C.surface;
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRect(ctx, x, y, size, size, radius);
  ctx.clip();
  if (img) ctx.drawImage(img, x, y, size, size);
  else {
    // Come HeroAvatar: iniziali su colore stabile.
    const g = ctx.createLinearGradient(x, y, x + size, y + size);
    g.addColorStop(0, `hsl(${hueFor(hero.characterId)} 70% 45%)`);
    g.addColorStop(1, `hsl(${(hueFor(hero.universeId + hero.alignment) + 40) % 360} 65% 28%)`);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = '#fff';
    ctx.font = `800 ${Math.round(size * 0.34)}px ${FONT.display}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initials(hero.name), x + size / 2, y + size / 2);
  }
  ctx.restore();

  ctx.save();
  roundRect(ctx, x, y, size, size, radius);
  ctx.lineWidth = border.width;
  ctx.strokeStyle = border.color;
  ctx.stroke();
  ctx.restore();
}

function drawText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, style: { font: string; color: string; align?: CanvasTextAlign; glow?: string }) {
  ctx.save();
  ctx.font = style.font;
  ctx.fillStyle = style.color;
  ctx.textAlign = style.align ?? 'center';
  ctx.textBaseline = 'alphabetic';
  if (style.glow) {
    ctx.shadowColor = style.glow;
    ctx.shadowBlur = 28;
  }
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawRating(ctx: CanvasRenderingContext2D, rating: string, cx: number, y: number) {
  const size = 104;
  const x = cx - size / 2;
  ctx.save();
  roundRect(ctx, x, y, size, size, 18);
  if (rating === 'S') {
    const g = ctx.createLinearGradient(x, y, x + size, y + size);
    g.addColorStop(0, C.accent);
    g.addColorStop(1, C.accent2);
    ctx.fillStyle = g;
    ctx.shadowColor = C.accentGlow;
    ctx.shadowBlur = 40;
    ctx.fill();
  } else {
    ctx.fillStyle = C.ratingBg;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = RATING_COLOR[rating] ?? C.muted;
    ctx.stroke();
  }
  ctx.restore();
  ctx.save();
  ctx.font = `46px ${FONT.pixel}`;
  ctx.fillStyle = rating === 'S' ? C.ink : (RATING_COLOR[rating] ?? C.muted);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(rating, cx + 3, y + size / 2 + 3);
  ctx.restore();
}

/** Disegna la cartolina. `images`: ritratto di ogni eroe per id (null se non disponibile: si usano le iniziali). */
export function drawShareCard(ctx: CanvasRenderingContext2D, card: ShareCard, images: ReadonlyMap<string, CanvasImageSource | null>) {
  const { width: W, height: H } = SHARE_IMAGE_SIZE;

  // Sfondo come quello del gioco: viola scuro con due aloni.
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);
  for (const [x, y, r, color] of [
    [108, -135, 1100, 'rgb(38 17 94 / 0.95)'],
    [1188, 0, 900, 'rgb(74 13 62 / 0.9)'],
  ] as const) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgb(11 6 32 / 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.save();
  roundRect(ctx, 24, 24, W - 48, H - 48, 28);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgb(46 230 255 / 0.3)';
  ctx.stroke();
  ctx.restore();

  // Titolo, sottotitolo, modalità.
  drawText(ctx, card.title.toUpperCase(), W / 2, 104, { font: `800 58px ${FONT.display}`, color: C.text, glow: C.accentGlow });
  drawText(ctx, card.tagline, W / 2, 152, { font: `600 30px ${FONT.text}`, color: C.muted });
  ctx.font = `700 34px ${FONT.text}`;
  drawText(ctx, ellipsize(ctx, card.context, W - 140), W / 2, 214, { font: `700 34px ${FONT.text}`, color: C.accent2 });

  // Record: vittorie, trattino, sconfitte, centrati insieme.
  ctx.save();
  ctx.font = `800 190px ${FONT.display}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const parts = [
    { text: String(card.wins), color: C.accent2, glow: C.accent2Glow },
    { text: '-', color: C.dash, glow: undefined },
    { text: String(card.losses), color: C.loss, glow: C.lossGlow },
  ];
  const gap = 18;
  const widths = parts.map((p) => ctx.measureText(p.text).width);
  let x = W / 2 - (widths.reduce((a, b) => a + b, 0) + gap * (parts.length - 1)) / 2;
  parts.forEach((p, i) => {
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.glow ?? 'transparent';
    ctx.shadowBlur = p.glow ? 40 : 0;
    ctx.fillText(p.text, x, 420);
    x += widths[i] + gap;
  });
  ctx.restore();

  drawRating(ctx, card.rating, W / 2, 452);
  if (card.wins > 0 && card.losses === 0) {
    drawText(ctx, 'Alleanza perfetta!', W / 2, 614, { font: `800 36px ${FONT.display}`, color: C.accent, glow: C.accentGlow });
  }

  // MVP: riquadro con ritratto grande, nome e ruolo.
  const panel = { x: 60, y: 640, w: W - 120, h: 260 };
  ctx.save();
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 26);
  ctx.fillStyle = 'rgb(22 13 51 / 0.88)';
  ctx.shadowColor = C.accentGlow;
  ctx.shadowBlur = 30;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 3;
  ctx.strokeStyle = C.accent;
  ctx.stroke();
  ctx.restore();
  const mvp = card.mvp;
  drawPortrait(ctx, mvp.hero, images.get(mvp.hero.id) ?? null, { x: panel.x + 34, y: panel.y + 30, size: 200, radius: 100 }, { color: C.accent, width: 6, glow: C.accentGlow });
  const textX = panel.x + 274;
  const textW = panel.x + panel.w - 30 - textX;
  drawText(ctx, T.mvp, textX, panel.y + 82, { font: `30px ${FONT.pixel}`, color: C.accent, align: 'left' });
  ctx.save();
  fitFont(ctx, mvp.hero.name, textW, 800, FONT.display, 60, 34);
  ctx.fillStyle = C.text;
  ctx.textAlign = 'left';
  ctx.fillText(ellipsize(ctx, mvp.hero.name, textW), textX, panel.y + 160);
  ctx.restore();
  ctx.font = `600 32px ${FONT.text}`;
  const mvpLine = ellipsize(ctx, `${mvp.role}${mvp.captain ? ` · ${T.captain} ★` : ''}`, textW);
  drawText(ctx, mvpLine, textX, panel.y + 214, { font: `600 32px ${FONT.text}`, color: C.muted, align: 'left' });

  // Squadra: cinque ritratti con ruolo sopra e nome sotto.
  const tile = 180;
  const tileGap = (W - 120 - tile * card.team.length) / Math.max(1, card.team.length - 1);
  card.team.forEach((h, i) => {
    const tx = 60 + i * (tile + tileGap);
    const cx = tx + tile / 2;
    ctx.font = `700 24px ${FONT.text}`;
    drawText(ctx, ellipsize(ctx, h.role.toUpperCase(), tile), cx, 968, { font: `700 24px ${FONT.text}`, color: h.mvp ? C.accent : C.muted });
    drawPortrait(
      ctx,
      h.hero,
      images.get(h.hero.id) ?? null,
      { x: tx, y: 984, size: tile, radius: 20 },
      h.mvp ? { color: C.accent, width: 5, glow: C.accentGlow } : { color: 'rgb(46 230 255 / 0.65)', width: 3 },
    );
    if (h.captain) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(tx + tile - 14, 984 + 14, 24, 0, Math.PI * 2);
      ctx.fillStyle = C.accent;
      ctx.shadowColor = C.accentGlow;
      ctx.shadowBlur = 16;
      ctx.fill();
      ctx.restore();
      drawText(ctx, '★', tx + tile - 14, 984 + 24, { font: `800 28px ${FONT.text}`, color: C.ink });
    }
    ctx.font = `700 27px ${FONT.text}`;
    wrapLines(ctx, h.hero.name, tile + 8, 2).forEach((line, k) => {
      drawText(ctx, line, cx, 1208 + k * 32, { font: `700 27px ${FONT.text}`, color: C.text });
    });
  });

  drawText(ctx, card.address, W / 2, 1306, { font: `600 26px ${FONT.text}`, color: C.muted });
}

// --- File e condivisione ------------------------------------------------------------------------------------------

function loadImage(url: string, timeoutMs: number): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    const timer = setTimeout(() => resolve(null), timeoutMs);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    // Un indirizzo di un altro sito senza permesso renderebbe il canvas illeggibile: così invece non si carica.
    img.crossOrigin = 'anonymous';
    img.src = url;
  });
}

/** Ritratto grande; se non arriva (es. senza connessione), quello piccolo; altrimenti null (iniziali). */
async function heroImage(hero: HeroVariant): Promise<HTMLImageElement | null> {
  for (const url of [largePortraitUrl(hero), portraitUrl(hero)]) {
    if (!url) continue;
    const img = await loadImage(url, 6000);
    if (img) return img;
  }
  return null;
}

async function loadFonts(): Promise<void> {
  const fonts = typeof document !== 'undefined' ? document.fonts : undefined;
  if (!fonts?.load) return;
  const all = Promise.all(FONTS_TO_LOAD.map((f) => fonts.load(f).catch(() => [])));
  await Promise.race([all, new Promise((r) => setTimeout(r, 3000))]);
}

/** Crea il file JPEG della cartolina. Fallisce se il browser non sa disegnare su canvas. */
export async function renderShareImage(card: ShareCard): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = SHARE_IMAGE_SIZE.width;
  canvas.height = SHARE_IMAGE_SIZE.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas non disponibile');
  const [, ...portraits] = await Promise.all([loadFonts(), ...card.team.map((h) => heroImage(h.hero))]);
  const images = new Map(card.team.map((h, i) => [h.hero.id, portraits[i]]));
  drawShareCard(ctx, card, images);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Immagine non creata'))), 'image/jpeg', JPEG_QUALITY);
  });
}

function imageFile(blob: Blob, fileName: string): File {
  return new File([blob], fileName, { type: blob.type || 'image/jpeg' });
}

/** Il browser sa passare un file al pannello di condivisione del telefono (Web Share con file). */
export function canShareImage(blob: Blob, fileName: string): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.canShare === 'function' && typeof navigator.share === 'function' && navigator.canShare({ files: [imageFile(blob, fileName)] });
}

/** Esito di `shareImage`: `retry` se il browser vuole un nuovo tocco (il primo è servito a preparare l'immagine). */
export type ShareOutcome = 'shared' | 'downloaded' | 'cancelled' | 'retry';

export function downloadImage(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.hidden = true;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Condivide l'immagine (con il testo, per le app che lo accettano) o, se il browser non può, la scarica. */
export async function shareImage(blob: Blob, fileName: string, text: string): Promise<ShareOutcome> {
  if (canShareImage(blob, fileName)) {
    try {
      await navigator.share({ files: [imageFile(blob, fileName)], text });
      return 'shared';
    } catch (error) {
      const name = (error as { name?: string } | null)?.name;
      if (name === 'AbortError') return 'cancelled';
      if (name === 'NotAllowedError') return 'retry';
      // Altri errori del pannello di condivisione: si scarica il file.
    }
  }
  downloadImage(blob, fileName);
  return 'downloaded';
}
