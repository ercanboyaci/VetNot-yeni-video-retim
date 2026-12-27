import type {
  CatUrinaryAlertSceneId,
  SceneId,
  TextStyleSettings,
} from './types';
import { drawOrganicDogV362 } from '../characters/geometry/animalAnatomyGeometry';
import { formatCanvasFont } from './fontCatalog';
import type { SceneTimingContext } from './masterTimelineEngine';
import {
  getActiveHumanCharacter,
  getActivePetCharacter,
  type SceneHumanCharacterId,
} from './motionEngine';

export const CAT_URINARY_ALERT_SCENE_IDS: readonly CatUrinaryAlertSceneId[] = [
  'U1_HOOK',
  'U2_DANGER',
  'U3_ANATOMY',
  'U4_CLINICAL',
  'U5_URGENCY',
  'U6_SHARE_CTA',
];

export const CAT_URINARY_ALERT_BOTTOM_CALLOUTS: Partial<
  Record<
    CatUrinaryAlertSceneId,
    { line1: string; highlight: string; variant: 'warning' | 'info' | 'safe' }
  >
> = {
  U1_HOOK: { line1: 'Kumda idrar yoksa', highlight: 'hemen dikkat edin', variant: 'warning' },
  U2_DANGER: { line1: 'Sakın beklemeyin', highlight: 'acil durum olabilir', variant: 'warning' },
  U3_ANATOMY: { line1: 'Erkek kedilerde', highlight: 'idrar kanalı tıkanabilir', variant: 'warning' },
  U4_CLINICAL: { line1: 'Bu belirtilerde', highlight: 'hemen veterinere başvurun', variant: 'warning' },
  U5_URGENCY: { line1: 'İdrar tıkanıklığında', highlight: 'her dakika önemlidir', variant: 'warning' },
  U6_SHARE_CTA: { line1: 'Hayat kurtarabilir', highlight: 'kedi sahipleriyle paylaşın', variant: 'safe' },
};

export function isCatUrinaryAlertScene(sceneId: SceneId): sceneId is CatUrinaryAlertSceneId {
  return (CAT_URINARY_ALERT_SCENE_IDS as readonly string[]).includes(sceneId);
}

const W = 1080;
const H = 1920;

export const C = {
  ink: '#0B2F3A',
  teal: '#0F766E',
  tealLight: '#148F84',
  cream: '#FFF7DF',
  gold: '#FBBF24',
  red: '#DC2626',
  redSoft: '#FEF2F2',
  catOrange: '#F59E0B',
  catHighlight: '#FBBF24',
  catStripe: '#B45309',
  catEarPink: '#FBCFE8',
  catNosePink: '#F472B6',
  catIris: '#26B5B0',
  white: '#FFFFFF',
  furWhite: '#FFFDF7',
  skin: '#FCD7B6',
  hairDark: '#1E293B',
  pantsNavy: '#1E293B',
  sweaterCream: '#FDE6C4',
  stethBlue: '#2563EB',
  wallSkyTop: '#DDF4F1',
  floorWoodLight: '#F6DFB8',
  floorWoodDark: '#E9C893',
  floorWoodSeam: '#D6B485',
  rugOuter: '#6EC4BB',
  rugMid: '#2D948A',
  rugInner: '#1B6E68',
  clinicWallTop: '#E5F5F3',
  clinicTile: '#DFEFEA',
  clinicTileSeam: '#C4DDD7',
  litterBoxTeal: '#0F766E',
  litterSand: '#E7D3A9',
  litterGrain: '#C5A974',
};

export function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function drawWarningTriangle(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number) {
  const s = size / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = C.gold;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = Math.max(3, size * 0.09);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.92);
  ctx.lineTo(s * 0.98, s * 0.85);
  ctx.lineTo(-s * 0.98, s * 0.85);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = C.ink;
  ctx.fillRect(-size * 0.06, -s * 0.28, size * 0.12, s * 0.62);
  ctx.beginPath();
  ctx.arc(0, s * 0.54, size * 0.075, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPawIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, color: string) {
  const s = size / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, s * 0.28, s * 0.56, s * 0.44, 0, 0, Math.PI * 2);
  ctx.fill();
  [
    [-0.56, -0.3],
    [-0.2, -0.62],
    [0.2, -0.62],
    [0.56, -0.3],
  ].forEach(([px, py]) => {
    ctx.beginPath();
    ctx.arc(s * px, s * py, s * 0.22, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

function drawArchedWindow(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.save();
  ctx.translate(cx, cy);
  const w = 186;
  const h = 266;
  const archR = w / 2;

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-archR, h / 2);
  ctx.lineTo(-archR, -h / 2 + archR);
  ctx.arc(0, -h / 2 + archR, archR, Math.PI, 0);
  ctx.lineTo(archR, h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const gw = w - 28;
  const gr = gw / 2;
  ctx.fillStyle = '#B9DCF7';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-gr, h / 2 - 14);
  ctx.lineTo(-gr, -h / 2 + archR);
  ctx.arc(0, -h / 2 + archR, gr, Math.PI, 0);
  ctx.lineTo(gr, h / 2 - 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.moveTo(-80, -40);
  ctx.lineTo(20, -140);
  ctx.lineTo(60, -140);
  ctx.lineTo(-80, 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(0, -h / 2 + 12);
  ctx.lineTo(0, h / 2 - 14);
  ctx.moveTo(-gr, 12);
  ctx.lineTo(gr, 12);
  ctx.stroke();
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(0, -h / 2 + 12);
  ctx.lineTo(0, h / 2 - 14);
  ctx.moveTo(-gr, 12);
  ctx.lineTo(gr, 12);
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.lineWidth = 5;
  rr(ctx, -archR - 14, h / 2 - 8, w + 28, 22, 8);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawWallClock(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, t: number, urgent: boolean) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = urgent ? C.red : C.ink;
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const ang = (i * Math.PI) / 6;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * (r - 16), Math.sin(ang) * (r - 16));
    ctx.lineTo(Math.cos(ang) * (r - 8), Math.sin(ang) * (r - 8));
    ctx.stroke();
  }

  const speed = urgent ? 3.8 : 0.7;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -r * 0.56);
  ctx.stroke();
  ctx.strokeStyle = urgent ? C.red : C.teal;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(t * speed - Math.PI / 2) * r * 0.48, Math.sin(t * speed - Math.PI / 2) * r * 0.48);
  ctx.stroke();
  ctx.restore();
}

function drawWallPainting(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  kind: 'landscape' | 'botanical' | 'pawPoster'
) {
  ctx.save();
  ctx.translate(cx, cy);

  ctx.fillStyle = 'rgba(11, 47, 58, 0.08)';
  rr(ctx, -w / 2 + 5, -h / 2 + 7, w, h, 10);
  ctx.fill();

  ctx.fillStyle = kind === 'pawPoster' ? '#4C8B84' : '#B5895A';
  ctx.strokeStyle = kind === 'pawPoster' ? '#366560' : '#7E5C38';
  ctx.lineWidth = 4;
  rr(ctx, -w / 2, -h / 2, w, h, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFDF7';
  rr(ctx, -w / 2 + 11, -h / 2 + 11, w - 22, h - 22, 4);
  ctx.fill();

  const iw = w - 38;
  const ih = h - 38;
  ctx.save();
  rr(ctx, -iw / 2, -ih / 2, iw, ih, 3);
  ctx.clip();

  if (kind === 'landscape') {
    const sky = ctx.createLinearGradient(0, -ih / 2, 0, ih / 2);
    sky.addColorStop(0, '#CBE9F6');
    sky.addColorStop(1, '#FDECC8');
    ctx.fillStyle = sky;
    ctx.fillRect(-iw / 2, -ih / 2, iw, ih);

    ctx.fillStyle = '#FCD34D';
    ctx.beginPath();
    ctx.arc(iw * 0.24, -ih * 0.16, 16, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#86C7B5';
    ctx.beginPath();
    ctx.moveTo(-iw / 2, ih / 2);
    ctx.quadraticCurveTo(-iw * 0.15, -ih * 0.1, iw * 0.22, ih * 0.26);
    ctx.lineTo(iw / 2, ih * 0.18);
    ctx.lineTo(iw / 2, ih / 2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#4B9A8C';
    ctx.beginPath();
    ctx.moveTo(-iw / 2, ih / 2);
    ctx.lineTo(-iw / 2, ih * 0.18);
    ctx.quadraticCurveTo(iw * 0.12, -ih * 0.04, iw / 2, ih * 0.28);
    ctx.lineTo(iw / 2, ih / 2);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'botanical') {
    ctx.fillStyle = '#F0F9F4';
    ctx.fillRect(-iw / 2, -ih / 2, iw, ih);
    ctx.strokeStyle = '#3F8367';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, ih * 0.4);
    ctx.quadraticCurveTo(-4, 0, 2, -ih * 0.34);
    ctx.stroke();
    [
      [-14, 14, -0.55],
      [15, 6, 0.55],
      [-13, -14, -0.5],
      [14, -22, 0.5],
    ].forEach(([lx, ly, rot]) => {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rot);
      ctx.fillStyle = '#6CB38D';
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  } else {
    ctx.fillStyle = '#E6F5F3';
    ctx.fillRect(-iw / 2, -ih / 2, iw, ih);
    drawPawIcon(ctx, 0, -10, 56, '#48A39A');
    ctx.fillStyle = '#2E726B';
    rr(ctx, -iw * 0.34, ih * 0.22, iw * 0.68, 8, 4);
    ctx.fill();
    ctx.fillStyle = '#9BCAC5';
    rr(ctx, -iw * 0.24, ih * 0.34, iw * 0.48, 6, 3);
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();
}

function drawWallShelf(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number) {
  ctx.save();
  ctx.translate(cx, cy);

  ctx.fillStyle = 'rgba(11, 47, 58, 0.08)';
  rr(ctx, -w / 2 + 4, 8, w, 16, 4);
  ctx.fill();

  ctx.fillStyle = '#C99C6A';
  ctx.strokeStyle = '#8A6741';
  ctx.lineWidth = 3.5;
  rr(ctx, -w / 2, 0, w, 16, 5);
  ctx.fill();
  ctx.stroke();

  [-w * 0.34, w * 0.34].forEach((bx) => {
    ctx.fillStyle = '#8A6741';
    ctx.beginPath();
    ctx.moveTo(bx - 5, 16);
    ctx.lineTo(bx + 5, 16);
    ctx.lineTo(bx, 34);
    ctx.closePath();
    ctx.fill();
  });

  [
    { x: -64, bw: 18, bh: 54, col: '#5EA89E' },
    { x: -43, bw: 16, bh: 44, col: '#E5A35A' },
    { x: -24, bw: 18, bh: 50, col: '#E27D6D' },
  ].forEach((b) => {
    ctx.fillStyle = b.col;
    ctx.strokeStyle = '#53686E';
    ctx.lineWidth = 2.8;
    rr(ctx, b.x, -b.bh, b.bw, b.bh, 3);
    ctx.fill();
    ctx.stroke();
  });

  ctx.fillStyle = '#F3EFE6';
  ctx.strokeStyle = '#6B7E82';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(32, -32);
  ctx.lineTo(36, 0);
  ctx.lineTo(66, 0);
  ctx.lineTo(70, -32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  [
    [40, -36, -0.5, '#59A67D'],
    [51, -44, 0, '#71BC93'],
    [62, -36, 0.5, '#4A8F6B'],
  ].forEach(([lx, ly, rot, col]) => {
    ctx.save();
    ctx.translate(lx as number, ly as number);
    ctx.rotate(rot as number);
    ctx.fillStyle = col as string;
    ctx.strokeStyle = '#3E6E58';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 8, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });

  ctx.restore();
}

function drawPottedPlant(ctx: CanvasRenderingContext2D, cx: number, groundY: number, t: number, scale = 1) {
  ctx.save();
  ctx.translate(cx, groundY);
  ctx.scale(scale, scale);

  ctx.fillStyle = 'rgba(11, 47, 58, 0.12)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 52, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  const sway = Math.sin(t * 1.4) * 0.03;
  [
    { x: -12, y: -116, rx: 19, ry: 48, rot: -0.58 + sway, col: '#4E9A74' },
    { x: 16, y: -112, rx: 18, ry: 46, rot: 0.56 - sway * 0.8, col: '#5CAC83' },
    { x: -24, y: -96, rx: 17, ry: 38, rot: -0.95 + sway, col: '#3E8260' },
    { x: 26, y: -92, rx: 16, ry: 36, rot: 0.92 - sway, col: '#4E9A74' },
    { x: 0, y: -128, rx: 20, ry: 52, rot: 0.05 + sway * 0.6, col: '#69B98E' },
  ].forEach((lf) => {
    ctx.save();
    ctx.translate(lf.x, lf.y + 42);
    ctx.rotate(lf.rot);
    ctx.fillStyle = lf.col;
    ctx.strokeStyle = '#2F664C';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, -42, lf.rx, lf.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(0, -76);
    ctx.stroke();
    ctx.restore();
  });

  ctx.fillStyle = '#D4805A';
  ctx.strokeStyle = '#7A4831';
  ctx.lineWidth = 3.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-40, -68);
  ctx.lineTo(-31, 0);
  ctx.lineTo(31, 0);
  ctx.lineTo(40, -68);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#E0926C';
  rr(ctx, -45, -80, 90, 16, 6);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawNightstand(ctx: CanvasRenderingContext2D, cx: number, groundY: number) {
  ctx.save();
  ctx.translate(cx, groundY);

  ctx.fillStyle = 'rgba(11, 47, 58, 0.12)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 82, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#8F6A44';
  ctx.strokeStyle = '#5F452A';
  ctx.lineWidth = 3;
  [-56, 44].forEach((lx) => {
    rr(ctx, lx, -26, 12, 28, 3);
    ctx.fill();
    ctx.stroke();
  });

  ctx.fillStyle = '#D6AE7C';
  ctx.strokeStyle = '#7A5B3A';
  ctx.lineWidth = 3.5;
  rr(ctx, -70, -142, 140, 120, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#C49560';
  rr(ctx, -78, -152, 156, 16, 6);
  ctx.fill();
  ctx.stroke();

  [-124, -72].forEach((dy) => {
    ctx.fillStyle = '#E2C095';
    ctx.strokeStyle = '#8A6741';
    ctx.lineWidth = 2.8;
    rr(ctx, -56, dy, 112, 40, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#D4A037';
    ctx.strokeStyle = '#7A5B3A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, dy + 20, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  ctx.save();
  ctx.translate(4, -152);
  const glow = ctx.createRadialGradient(0, -68, 8, 0, -68, 72);
  glow.addColorStop(0, 'rgba(254, 240, 138, 0.34)');
  glow.addColorStop(1, 'rgba(254, 240, 138, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, -68, 72, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#5EA89E';
  ctx.strokeStyle = '#3C6E67';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, -18, 22, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#8A6741';
  ctx.fillRect(-3, -46, 6, 14);

  ctx.fillStyle = '#FEF3C7';
  ctx.strokeStyle = '#9E8560';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-26, -92);
  ctx.lineTo(26, -92);
  ctx.lineTo(42, -46);
  ctx.lineTo(-42, -46);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

export function drawSharedBackdrop(
  ctx: CanvasRenderingContext2D,
  isClinic: boolean,
  urgentClock: boolean,
  t: number
) {
  drawBackdrop(ctx, isClinic ? (urgentClock ? 'U5_URGENCY' : 'U4_CLINICAL') : 'U1_HOOK', t);
}

function drawBackdrop(ctx: CanvasRenderingContext2D, sceneId: CatUrinaryAlertSceneId, t: number) {
  const isClinic = sceneId === 'U4_CLINICAL' || sceneId === 'U5_URGENCY';
  if (isClinic) {
    const grad = ctx.createLinearGradient(0, 0, 0, 1180);
    grad.addColorStop(0, C.clinicWallTop);
    grad.addColorStop(1, '#F5FBF9');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, 1180);

    ctx.fillStyle = '#E6F2EF';
    ctx.fillRect(0, 1136, W, 46);
    ctx.strokeStyle = '#9BBAB2';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 1136);
    ctx.lineTo(W, 1136);
    ctx.moveTo(0, 1182);
    ctx.lineTo(W, 1182);
    ctx.stroke();

    ctx.fillStyle = C.clinicTile;
    ctx.fillRect(0, 1182, W, H - 1182);
    ctx.strokeStyle = C.clinicTileSeam;
    ctx.lineWidth = 3;
    for (let y = 1182; y < H; y += 116) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    for (let x = 0; x < W; x += 135) {
      ctx.beginPath();
      ctx.moveTo(x, 1182);
      ctx.lineTo(x, H);
      ctx.stroke();
    }

    drawWallClock(ctx, 185, 860, 74, t, sceneId === 'U5_URGENCY');
    drawWallPainting(ctx, 560, 770, 152, 186, 'pawPoster');
    drawWallPainting(ctx, 938, 760, 116, 146, 'botanical');
    drawPottedPlant(ctx, 112, 1212, t, 0.92);
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, 1180);
    grad.addColorStop(0, C.wallSkyTop);
    grad.addColorStop(0.32, '#F7F9E8');
    grad.addColorStop(1, C.cream);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, 1180);

    ctx.fillStyle = '#EFE3C8';
    ctx.fillRect(0, 1134, W, 48);
    ctx.strokeStyle = '#C9B896';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 1134);
    ctx.lineTo(W, 1134);
    ctx.moveTo(0, 1182);
    ctx.lineTo(W, 1182);
    ctx.stroke();

    const fGrad = ctx.createLinearGradient(0, 1182, 0, H);
    fGrad.addColorStop(0, C.floorWoodLight);
    fGrad.addColorStop(1, C.floorWoodDark);
    ctx.fillStyle = fGrad;
    ctx.fillRect(0, 1182, W, H - 1182);
    ctx.strokeStyle = C.floorWoodSeam;
    ctx.lineWidth = 3;
    const plankH = 88;
    for (let row = 0; row * plankH + 1182 < H; row++) {
      const y = 1182 + row * plankH;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
      const offset = row % 2 === 0 ? 180 : 40;
      for (let x = offset; x < W; x += 310) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + plankH);
        ctx.stroke();
      }
    }

    drawArchedWindow(ctx, 185, 790);
    drawWallPainting(ctx, 558, 770, 206, 148, 'landscape');
    drawWallShelf(ctx, 558, 956, 198);
    drawWallPainting(ctx, 944, 738, 118, 150, 'botanical');
    drawNightstand(ctx, 946, 1216);
    drawPottedPlant(ctx, 108, 1218, t, 1.0);
  }

  ctx.save();
  ctx.translate(540, 1344);
  ctx.fillStyle = C.rugOuter;
  ctx.beginPath();
  ctx.ellipse(0, 0, 430, 92, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C.rugMid;
  ctx.beginPath();
  ctx.ellipse(0, 0, 330, 68, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C.rugInner;
  ctx.beginPath();
  ctx.ellipse(0, 0, 202, 40, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLitterBox(ctx: CanvasRenderingContext2D, cx: number, cy: number, t: number, straining: boolean) {
  ctx.save();
  ctx.translate(cx, cy);

  ctx.fillStyle = '#0D5E58';
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-165, -44);
  ctx.lineTo(165, -44);
  ctx.lineTo(148, 22);
  ctx.lineTo(-148, 22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = C.litterSand;
  ctx.beginPath();
  ctx.ellipse(0, -34, 152, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = C.litterGrain;
  [[-95, -36], [-50, -28], [45, -38], [98, -32], [10, -26], [-12, -40]].forEach(([gx, gy]) => {
    ctx.beginPath();
    ctx.arc(gx, gy, 5, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.save();
  ctx.translate(-186, 4);
  ctx.rotate(-0.46);
  ctx.fillStyle = C.gold;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 4.5;
  rr(ctx, -9, -62, 18, 48, 8);
  ctx.fill();
  ctx.stroke();
  rr(ctx, -24, -16, 48, 30, 10);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = C.litterBoxTeal;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-168, -28);
  ctx.lineTo(168, -28);
  ctx.lineTo(146, 52);
  ctx.lineTo(-146, 52);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (straining) {
    const pulse = 0.45 + 0.35 * Math.sin(t * 7);
    ctx.strokeStyle = `rgba(220, 38, 38, ${pulse.toFixed(2)})`;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(178, -60, 22, -0.7, 0.7);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-178, -60, 22, Math.PI - 0.7, Math.PI + 0.7);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Exact Vet Not Classic Orange Tabby Cat matching the uploaded reference image:
 * - Thick dark #0B2F3A rounded outlines
 * - Warm orange #F59E0B body + glossy highlights + #B45309 tabby stripes
 * - Tall pointed triangular ears with pastel pink inner triangles
 * - Big round white eyes with turquoise iris rings (#26B5B0) & double sparkle highlights
 * - Cute pink triangle nose, wide cream oval muzzle, open "O" ring mouth (or happy smile)
 * - Oval seated body with white chest bib, two straight capsule front legs side by side
 * - Plump right rear haunch, white oval paws
 * - Straight diagonal orange tail extending up-right with white rounded tail tip
 */
export function drawReferenceOrangeCat(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  t: number,
  expr: 'worried' | 'discomfort' | 'happyClosed'
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Organic breathing & straining kinematics
  const isStraining = expr === 'discomfort';
  const strainPulse = isStraining ? Math.max(0, Math.sin(t * 3.4)) : 0;
  const strainShiver = isStraining ? Math.sin(t * 28) * 1.4 * strainPulse : 0;
  const breath = Math.sin(t * (expr === 'happyClosed' ? 2.6 : 2.3));
  const bounceY =
    expr === 'happyClosed'
      ? breath * 3.2 - Math.abs(Math.sin(t * 3.1)) * 2.5
      : isStraining
        ? strainPulse * 5.2 + Math.sin(t * 2.2) * 1.5
        : breath * 2.4;
  const torsoScaleX = 1 - breath * 0.018 + strainPulse * 0.032;
  const torsoScaleY = 1 + breath * 0.022 - strainPulse * 0.04;

  // Natural blinking (deterministic ~2.6s period + occasional double blink)
  const computeBlink = (time: number) => {
    const p1 = time % 2.65;
    if (p1 < 0.16) return Math.sin((p1 / 0.16) * Math.PI);
    const p2 = time % 7.4;
    if (p2 > 4.2 && p2 < 4.35) return Math.sin(((p2 - 4.2) / 0.15) * Math.PI);
    return 0;
  };
  const blinkAmt = expr === 'happyClosed' ? 1 : computeBlink(t + 0.4);

  // Independent springy ear twitches
  const earTwitch = (time: number, period: number, phase: number) => {
    const p = (time + phase) % period;
    if (p < 0.24) return Math.sin((p / 0.24) * Math.PI * 2) * (1 - p / 0.24) * 0.22;
    return 0;
  };
  const leftEarRot = earTwitch(t, 2.8, 0.2) - (isStraining ? strainPulse * 0.16 : 0);
  const rightEarRot = -earTwitch(t, 3.3, 1.55) + (isStraining ? strainPulse * 0.16 : 0);

  // Secondary delayed head motion
  const headTilt =
    expr === 'happyClosed'
      ? Math.sin(t * 2.4 - 0.18) * 0.075
      : isStraining
        ? Math.sin(t * 4.4) * 0.045
        : Math.sin(t * 1.7 - 0.2) * 0.055;
  const headBobY = Math.sin(t * 2.4 - 0.25) * 3.0 + strainPulse * 4.5;

  // Pupil glance (subtly looks toward human/viewer)
  const pupilShiftX = expr === 'worried' ? Math.sin(t * 1.35) * 3.2 + 1.2 : Math.sin(t * 1.9) * 1.8;
  const pupilShiftY = isStraining ? 1.8 + strainPulse * 1.6 : Math.sin(t * 1.1) * 1.2;

  // Floor shadow expands slightly when straining/bobbing down
  ctx.fillStyle = 'rgba(11, 47, 58, 0.16)';
  ctx.beginPath();
  ctx.ellipse(-8, -4, 72 + strainPulse * 6, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(strainShiver, bounceY);

  // Straight diagonal rounded orange tail with lively base wag
  const tailWag =
    expr === 'happyClosed'
      ? Math.sin(t * 4.2) * 0.14
      : isStraining
        ? Math.sin(t * 6.0) * 0.11 + Math.sin(t * 11.2) * 0.03
        : Math.sin(t * 2.6) * 0.085 + Math.sin(t * 5.8) * 0.02;
  ctx.save();
  ctx.translate(34, -44);
  ctx.rotate(-0.74 + tailWag);
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 34;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(118, 0);
  ctx.stroke();

  ctx.strokeStyle = C.catOrange;
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(118, 0);
  ctx.stroke();

  // White rounded tail tip
  ctx.fillStyle = C.furWhite;
  ctx.beginPath();
  ctx.arc(118, 0, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Torso group with subtle squash/stretch breathing
  ctx.save();
  ctx.translate(-4, -10);
  ctx.scale(torsoScaleX, torsoScaleY);
  ctx.translate(4, 10);

  // Main oval seated torso
  ctx.fillStyle = C.catOrange;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 8.5;
  ctx.beginPath();
  ctx.ellipse(-4, -92, 66, 76, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glossy soft highlight & 2 rounded right flank stripes clipped inside torso
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(-4, -92, 61, 71, 0, 0, Math.PI * 2);
  ctx.clip();

  // Curved white chest bib (left-center)
  ctx.fillStyle = C.furWhite;
  ctx.beginPath();
  ctx.ellipse(-26, -86, 34, 54, -0.08, 0, Math.PI * 2);
  ctx.fill();

  // Soft glossy highlight patch on right shoulder
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.beginPath();
  ctx.ellipse(26, -124, 24, 18, 0.35, 0, Math.PI * 2);
  ctx.fill();

  // 2 prominent rounded dark orange flank stripes on right side
  ctx.strokeStyle = C.catStripe;
  ctx.lineWidth = 9.5;
  ctx.beginPath();
  ctx.moveTo(22, -96);
  ctx.lineTo(54, -104);
  ctx.moveTo(26, -68);
  ctx.lineTo(58, -74);
  ctx.stroke();
  ctx.restore();
  ctx.restore();

  // Plump rounded rear haunch on right
  ctx.fillStyle = C.catOrange;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 8.5;
  ctx.beginPath();
  ctx.ellipse(28, -46, 34, 38, 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rear white oval paw
  ctx.fillStyle = C.furWhite;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 7.5;
  ctx.beginPath();
  ctx.ellipse(28, -11, 24, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Two thick straight vertical capsule front legs side by side (tiny kneading lift when happy/straining)
  [-36, -6].forEach((lx, i) => {
    const pawLift =
      expr === 'happyClosed'
        ? Math.max(0, Math.sin(t * 4.2 + i * Math.PI)) * -3.5
        : isStraining
          ? Math.max(0, Math.sin(t * 6.8 + i * Math.PI)) * -2.0
          : 0;
    ctx.fillStyle = C.catOrange;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 8.2;
    rr(ctx, lx - 14, -92 + pawLift, 28, 82, 14);
    ctx.fill();
    ctx.stroke();

    // Front white oval paw
    ctx.fillStyle = C.furWhite;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.ellipse(lx - 2, -10 + pawLift, 21, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  // Head group with secondary bob & tilt
  ctx.save();
  ctx.translate(-8, -196 + headBobY);
  ctx.rotate(headTilt);

  // Tall pointed triangular ears (extending sharp above round head) with independent ear twitches
  [-1, 1].forEach((side) => {
    ctx.save();
    ctx.translate(side * 42, -32);
    ctx.rotate(side === -1 ? leftEarRot : rightEarRot);
    ctx.fillStyle = C.catOrange;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 8.2;
    ctx.beginPath();
    ctx.moveTo(side * -24, 14);
    ctx.lineTo(side * 16, -64);
    ctx.lineTo(side * 22, 28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pastel pink inner ear triangle
    ctx.fillStyle = C.catEarPink;
    ctx.beginPath();
    ctx.moveTo(side * -12, 10);
    ctx.lineTo(side * 12, -38);
    ctx.lineTo(side * 12, 14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });

  // Tiny orange cheek tufts protruding near whisker roots
  [-1, 1].forEach((side) => {
    ctx.fillStyle = C.catOrange;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(side * 60, 8);
    ctx.lineTo(side * 74, 12);
    ctx.lineTo(side * 60, 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });

  // Round orange head
  ctx.fillStyle = C.catOrange;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 8.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, 68, 58, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Clip glossy highlight + forehead & cheek stripes inside head
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, 63, 53, 0, 0, Math.PI * 2);
  ctx.clip();

  // Soft glossy sheen top-right forehead
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.beginPath();
  ctx.ellipse(18, -28, 28, 12, 0.35, 0, Math.PI * 2);
  ctx.fill();

  // 3 crisp vertical forehead stripes
  ctx.strokeStyle = C.catStripe;
  ctx.lineWidth = 7.5;
  [-18, 0, 18].forEach((sx) => {
    ctx.beginPath();
    ctx.moveTo(sx, -56);
    ctx.lineTo(sx, -28);
    ctx.stroke();
  });

  // Short cheek stripes
  [-1, 1].forEach((side) => {
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(side * 44, -6);
    ctx.lineTo(side * 64, -10);
    ctx.stroke();
  });
  ctx.restore();

  // Wide cream/white oval muzzle cushion
  ctx.fillStyle = C.furWhite;
  ctx.beginPath();
  ctx.ellipse(0, 25, 34, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyes with realistic blinking and gentle pupil glance
  if (expr === 'happyClosed') {
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 6.5;
    [-22, 22].forEach((ex) => {
      const eyeSquish = Math.sin(t * 2.8) * 1.2;
      ctx.beginPath();
      ctx.arc(ex, -2 + eyeSquish, 14, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    });
  } else {
    [-22, 22].forEach((ex) => {
      if (blinkAmt > 0.78) {
        // Closed blink lid curve
        ctx.strokeStyle = C.ink;
        ctx.lineWidth = 6.2;
        ctx.beginPath();
        ctx.arc(ex, -4, 14, Math.PI * 0.12, Math.PI * 0.88);
        ctx.stroke();
      } else {
        ctx.save();
        ctx.translate(ex, -4);
        ctx.scale(1, Math.max(0.2, 1 - blinkAmt * 0.88));

        // Big round white eye with thick dark outline
        ctx.fillStyle = C.white;
        ctx.strokeStyle = C.ink;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 0, 19, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Turquoise/cyan-teal iris ring
        ctx.fillStyle = C.catIris;
        ctx.beginPath();
        ctx.arc(pupilShiftX * 0.55, 1 + pupilShiftY * 0.55, 13.5, 0, Math.PI * 2);
        ctx.fill();

        // Large dark ink pupil
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.arc(1 + pupilShiftX, 2 + pupilShiftY, 8.2, 0, Math.PI * 2);
        ctx.fill();

        // Double crisp white sparkle dots
        ctx.fillStyle = C.white;
        ctx.beginPath();
        ctx.arc(-4 + pupilShiftX * 0.35, -3 + pupilShiftY * 0.35, 3.8, 0, Math.PI * 2);
        ctx.arc(4.5 + pupilShiftX * 0.35, 6.5 + pupilShiftY * 0.35, 2.0, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    });

    if (expr === 'discomfort') {
      // Animated sweat drop gently sliding and pulsing
      const dropSlide = ((t * 14) % 14);
      const dropAlpha = 1 - dropSlide / 18;
      ctx.save();
      ctx.globalAlpha = Math.max(0.35, dropAlpha);
      ctx.translate(64, -36 + dropSlide * 0.85);
      ctx.fillStyle = '#60A5FA';
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(11, 18, 0, 26);
      ctx.quadraticCurveTo(-11, 18, 0, 0);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Tiny effort/meow arcs beside left cheek when straining
      if (strainPulse > 0.35) {
        ctx.save();
        ctx.globalAlpha = (strainPulse - 0.35) * 1.4;
        ctx.strokeStyle = C.red;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(-78, -6, 12, Math.PI * 0.72, Math.PI * 1.28);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-84, -6, 20, Math.PI * 0.75, Math.PI * 1.25);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // Cute small pink triangle nose
  ctx.fillStyle = C.catNosePink;
  ctx.beginPath();
  ctx.moveTo(-8, 12);
  ctx.lineTo(8, 12);
  ctx.lineTo(0, 21);
  ctx.closePath();
  ctx.fill();

  // Signature mouth: small round open "O" ring with gentle speaking/meow pulse (or gentle smile when happy)
  if (expr === 'happyClosed') {
    const smileW = 16 + Math.sin(t * 2.8) * 1.5;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(0, 21);
    ctx.lineTo(0, 27);
    ctx.moveTo(0, 27);
    ctx.quadraticCurveTo(-10, 35, -smileW, 26);
    ctx.moveTo(0, 27);
    ctx.quadraticCurveTo(10, 35, smileW, 26);
    ctx.stroke();
  } else {
    const mouthPulse = isStraining
      ? 1 + strainPulse * 0.25 + Math.sin(t * 6.5) * 0.08
      : 1 + Math.sin(t * 3.1) * 0.08;
    ctx.save();
    ctx.translate(0, 33);
    ctx.scale(mouthPulse, mouthPulse);
    ctx.fillStyle = C.furWhite;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 5.2;
    ctx.beginPath();
    ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 3 crisp whiskers on each side with lively micro-twitch
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 3.2;
  [-1, 1].forEach((side) => {
    const wTwitch = Math.sin(t * 4.8 + side * 0.8) * 0.035 + (side === -1 ? leftEarRot : rightEarRot) * 0.25;
    ctx.save();
    ctx.translate(side * 38, 18);
    ctx.rotate(wTwitch);
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(side * 34, -12);
    ctx.moveTo(1, 1);
    ctx.lineTo(side * 38, -1);
    ctx.moveTo(0, 7);
    ctx.lineTo(side * 32, 10);
    ctx.stroke();
    ctx.restore();
  });

  ctx.restore();
  ctx.restore();
}

function drawBentArm(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  ex: number,
  ey: number,
  hx: number,
  hy: number,
  sleeve: string,
  cuff: string
) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 38;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);
  ctx.lineTo(hx, hy);
  ctx.stroke();

  ctx.strokeStyle = sleeve;
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);
  ctx.lineTo(hx, hy);
  ctx.stroke();

  const dx = hx - ex;
  const dy = hy - ey;
  const len = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / len;
  const uy = dy / len;
  const cx = hx - ux * 10;
  const cy = hy - uy * 10;
  ctx.strokeStyle = cuff;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(cx - uy * 11, cy + ux * 11);
  ctx.lineTo(cx + uy * 11, cy - ux * 11);
  ctx.stroke();

  ctx.fillStyle = C.skin;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(hx + ux * 10, hy + uy * 10, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawHuman(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  t: number,
  role: SceneHumanCharacterId,
  pose: 'shock' | 'warn' | 'wave' | 'examine' | 'urgentCheck'
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Scene-matched breathing, torso lean & head motion
  const breath = Math.sin(t * (pose === 'urgentCheck' ? 3.8 : 2.2));
  const torsoLean =
    pose === 'shock'
      ? -0.055 - Math.sin(t * 4.2) * 0.014
      : pose === 'warn'
        ? -0.032 + Math.sin(t * 3.1) * 0.015
        : pose === 'examine'
          ? -0.052 + Math.sin(t * 2.0) * 0.012
          : pose === 'urgentCheck'
            ? -0.04 + Math.sin(t * 4.8) * 0.022
            : Math.sin(t * 2.6) * 0.022;

  ctx.translate(0, breath * 2.8);

  const isVet = role === 'VETNOT_VET_FEMALE_01';
  const isFemaleOwner = role === 'VETNOT_OWNER_FEMALE_01';
  const sleeve = isVet ? C.white : isFemaleOwner ? C.sweaterCream : C.tealLight;
  const cuff = isVet ? C.teal : isFemaleOwner ? '#D97706' : '#0D6E65';

  // Sneakers (grounded firmly)
  [-28, 28].forEach((lx) => {
    ctx.fillStyle = C.white;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 6;
    rr(ctx, lx - 26, -24, 52, 24, 12);
    ctx.fill();
    ctx.stroke();
  });

  // Pants
  ctx.fillStyle = isVet ? '#1E3A4C' : isFemaleOwner ? '#334155' : C.pantsNavy;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 6;
  [-26, 26].forEach((lx) => {
    rr(ctx, lx - 21, -182, 42, 162, 14);
    ctx.fill();
    ctx.stroke();
  });

  // Pivot upper body from hips for meaningful expressive posture lean
  ctx.save();
  ctx.translate(0, -172);
  ctx.rotate(torsoLean);
  ctx.translate(0, 172);

  // Back shoulder-length hair for female owner
  if (isFemaleOwner) {
    ctx.fillStyle = C.hairDark;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 6;
    rr(ctx, -68, -460, 136, 134, 48);
    ctx.fill();
    ctx.stroke();
  }

  // Meaningful articulated arm gestures matching each scene topic
  if (pose === 'shock') {
    // Double-take startled raise with subtle shake toward the cat
    const j = Math.sin(t * 9.5) * 4;
    const liftY = Math.sin(t * 3.8) * 10;
    drawBentArm(ctx, -56, -322, -104, -276 + liftY * 0.4, -90 + j, -356 + liftY, sleeve, cuff);
    drawBentArm(ctx, 56, -322, 102, -272 + liftY * 0.4, 88 - j, -346 + liftY, sleeve, cuff);
  } else if (pose === 'warn') {
    // Left arm emphatic "STOP / dikkat!" palm beat; right arm urgently points toward the cat/box
    const beat = Math.sin(t * 6.8) * 14;
    const pointBeat = Math.sin(t * 3.4) * 8;
    drawBentArm(ctx, -56, -322, -104, -264, -120 + beat, -354 - Math.abs(beat) * 0.25, sleeve, cuff);
    drawBentArm(ctx, 56, -322, 82, -258, 74 + pointBeat * 0.3, -206, sleeve, cuff);
  } else if (pose === 'wave') {
    // Warm friendly wave toward viewer + welcoming open share gesture on right
    const waveSw = Math.sin(t * 6.0) * 18;
    const openSw = Math.sin(t * 3.0) * 8;
    drawBentArm(ctx, -56, -322, -100, -272, -118 + waveSw, -352 - Math.abs(waveSw) * 0.15, sleeve, cuff);
    drawBentArm(ctx, 56, -322, 92, -258, 108 + openSw, -222, sleeve, cuff);
  } else if (pose === 'urgentCheck') {
    // Urgently pointing toward the ticking wall clock + gesturing forward toward clinic
    const clockBeat = Math.sin(t * 6.5) * 10;
    const rightBeat = Math.sin(t * 4.2) * 8;
    drawBentArm(ctx, -56, -322, -108, -288, -138 + clockBeat * 0.4, -368 + clockBeat * 0.7, sleeve, cuff);
    drawBentArm(ctx, 56, -322, 94, -270, 92, -226 + rightBeat, sleeve, cuff);
  } else {
    // Clinical examination: left arm reaches/checks smoothly toward cat, right gestures symptoms
    const checkMove = Math.sin(t * 2.8) * 14;
    const countBeat = Math.sin(t * 3.4) * 10;
    drawBentArm(ctx, -56, -322, -104, -274, -126 - checkMove * 0.5, -242 + checkMove * 0.45, sleeve, cuff);
    drawBentArm(ctx, 56, -322, 92, -264, 84, -296 + countBeat, sleeve, cuff);
  }

  // Torso
  ctx.fillStyle = sleeve;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 6.5;
  rr(ctx, -62, -342, 124, isVet ? 206 : 168, 32);
  ctx.fill();
  ctx.stroke();

  if (isVet) {
    ctx.fillStyle = C.tealLight;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-26, -342);
    ctx.lineTo(0, -242);
    ctx.lineTo(26, -342);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(0, -242);
    ctx.lineTo(0, -138);
    ctx.stroke();

    ctx.fillStyle = '#E0F2F1';
    rr(ctx, 14, -220, 32, 26, 6);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = C.stethBlue;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(-28, -338);
    ctx.bezierCurveTo(-48, -255, 48, -255, 28, -338);
    ctx.stroke();
    const stethSway = pose === 'examine' ? Math.sin(t * 2.8) * 6 : 0;
    ctx.beginPath();
    ctx.moveTo(12, -276);
    ctx.quadraticCurveTo(36, -248, 28 + stethSway, -220);
    ctx.stroke();
    ctx.fillStyle = '#60A5FA';
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(28 + stethSway, -214, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    drawPawIcon(ctx, 0, -252, 52, isFemaleOwner ? C.teal : C.white);
  }

  // Neck
  ctx.fillStyle = C.skin;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 6.2;
  rr(ctx, -18, -364, 36, 32, 10);
  ctx.fill();
  ctx.stroke();

  // Expressive head rotation, nod/shake, blinking & pupil gaze
  const headRot =
    pose === 'warn'
      ? Math.sin(t * 5.6) * 0.08
      : pose === 'wave'
        ? Math.sin(t * 3.0) * 0.07
        : pose === 'shock'
          ? -0.06 + Math.sin(t * 4.2) * 0.025
          : pose === 'urgentCheck'
            ? -0.05 + Math.sin(t * 3.8) * 0.07
            : -0.05 + Math.sin(t * 2.4) * 0.035;
  const headNodY =
    pose === 'examine'
      ? Math.sin(t * 2.8) * 4.5
      : pose === 'wave'
        ? Math.sin(t * 3.0) * 3.0
        : 0;

  // Reference 3/4 rounded head with thick #0B2F3A ink, full back hair helmet & bangs
  ctx.save();
  ctx.translate(0, -424 + headNodY);
  ctx.rotate(headRot);

  if (isVet) {
    ctx.fillStyle = C.hairDark;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(10, -76, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.tealLight;
    rr(ctx, -10, -56, 40, 12, 6);
    ctx.fill();
    ctx.stroke();
  }

  // Back hair helmet wrapping thickly around top & right side (exact reference silhouette)
  ctx.fillStyle = '#2E2118';
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 7.5;
  ctx.beginPath();
  ctx.ellipse(6, -6, 68, 66, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Subtle curved glossy highlight along top-right hair curve
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(8, -8, 52, -Math.PI * 0.34, Math.PI * 0.02);
  ctx.stroke();
  ctx.restore();

  // Warm peach 3/4 round face shifted slightly left toward the cat
  ctx.fillStyle = C.skin;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 6.8;
  ctx.beginPath();
  ctx.ellipse(-6, 4, 57, 54, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Clean straight-rounded bangs cap covering upper forehead seamlessly
  ctx.fillStyle = '#2E2118';
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 7.2;
  ctx.beginPath();
  ctx.moveTo(-64, -10);
  ctx.quadraticCurveTo(-56, -70, 6, -71);
  ctx.quadraticCurveTo(58, -68, 66, -12);
  ctx.quadraticCurveTo(36, -24, -10, -18);
  ctx.quadraticCurveTo(-44, -14, -64, -10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle hair highlight arc on bangs
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.lineWidth = 6.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(6, -12, 48, -Math.PI * 0.38, -Math.PI * 0.12);
  ctx.stroke();
  ctx.restore();

  // Prominent cute rounded ear on right edge tucked against dark hair
  ctx.fillStyle = C.skin;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.ellipse(46, 2, 14, 17, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Soft rosy oval cheek blushes
  ctx.fillStyle = 'rgba(249, 168, 168, 0.62)';
  ctx.beginPath();
  ctx.ellipse(-34, 18, 11.5, 6.2, 0, 0, Math.PI * 2);
  ctx.ellipse(18, 18, 11.5, 6.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Natural blinking + reference bright white sclera eyes with dark pupils gazing left
  const bp = (t + 0.9) % 3.1;
  const hBlink = bp < 0.14 ? 1 : 0;
  const pupilDx =
    pose === 'wave' ? -0.5 : pose === 'urgentCheck' ? (Math.sin(t * 2.2) > 0 ? -3.0 : -1.5) : -2.6;
  const pupilDy = pose === 'wave' ? 0 : pose === 'urgentCheck' ? -1.4 : 1.0;

  [-26, 12].forEach((ex) => {
    if (hBlink > 0.5) {
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(ex - 8, -1);
      ctx.quadraticCurveTo(ex, 5, ex + 8, -1);
      ctx.stroke();
    } else {
      ctx.fillStyle = C.white;
      ctx.beginPath();
      ctx.ellipse(ex, -1, 8.8, 9.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = C.ink;
      ctx.beginPath();
      ctx.arc(ex + pupilDx, -1 + pupilDy, 4.7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = C.white;
      ctx.beginPath();
      ctx.arc(ex + pupilDx - 1.4, -3 + pupilDy, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // Reference cute small curved brown nose in center of face
  ctx.strokeStyle = '#B97D56';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-8, 1);
  ctx.lineTo(-9, 13);
  ctx.quadraticCurveTo(-8, 17, -2, 14);
  ctx.stroke();

  // Short brown eyebrows tucked just beneath bangs edge
  ctx.strokeStyle = '#3B281E';
  ctx.lineWidth = 5;
  const lift = pose === 'shock' ? -5 - Math.sin(t * 5.0) * 1.5 : pose === 'urgentCheck' ? -3 : 0;
  const tiltInner = pose === 'warn' || pose === 'urgentCheck' ? 3.5 : pose === 'examine' ? 1.5 : 0;
  ctx.beginPath();
  ctx.moveTo(-36, -13 + lift - tiltInner * 0.4);
  ctx.lineTo(-18, -14 + lift + tiltInner);
  ctx.moveTo(3, -14 + lift + tiltInner);
  ctx.lineTo(22, -13 + lift - tiltInner * 0.4);
  ctx.stroke();

  // Thick ink mouth matching reference U-smile (adapts naturally per scene)
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 5.4;
  if (pose === 'shock') {
    const mScale = 1 + Math.sin(t * 6.5) * 0.14;
    ctx.fillStyle = '#991B1B';
    ctx.beginPath();
    ctx.ellipse(-7, 30, 10.5 * mScale, 12.5 * mScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (pose === 'warn' || pose === 'urgentCheck') {
    const talk = Math.abs(Math.sin(t * 7.2)) * 4.5;
    ctx.beginPath();
    ctx.moveTo(-20, 32);
    ctx.quadraticCurveTo(-7, 23 - talk * 0.35, 6, 32);
    ctx.stroke();
  } else if (pose === 'examine') {
    const talk = Math.sin(t * 5.5) * 2.5;
    ctx.beginPath();
    ctx.arc(-7, 22 + talk * 0.2, 13, 0.18, Math.PI - 0.18);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(-7, 22, 16 + Math.sin(t * 3.0) * 1.2, 0.12, Math.PI - 0.12);
    ctx.stroke();
  }

  ctx.restore();
  ctx.restore();
  ctx.restore();
}

export function drawWhiteCard(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, border: string) {
  ctx.save();
  ctx.shadowColor = 'rgba(11, 47, 58, 0.14)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = C.white;
  rr(ctx, x, y, w, h, 28);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = border;
  ctx.lineWidth = 6;
  rr(ctx, x, y, w, h, 28);
  ctx.stroke();
}

export function drawDarkBanner(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  text: string,
  style: TextStyleSettings,
  bg = C.ink
) {
  ctx.fillStyle = bg;
  rr(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.fillStyle = C.white;
  ctx.font = formatCanvasFont(style, 900, 36);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + h / 2 + 1, w - 32);
}

/**
 * Compact FIXED top info cards positioned strictly above y = 554 (zero outer card movement),
 * with lively INNER animations on alerts, warning icons, mini-cards, flow dots, rows, and CTA button.
 */
function drawCard(
  ctx: CanvasRenderingContext2D,
  sceneId: CatUrinaryAlertSceneId,
  progress: number,
  t: number,
  style: TextStyleSettings,
  localTime: number
) {
  const x = 82;
  const w = 916;
  const y = 186;
  const cardH =
    sceneId === 'U1_HOOK'
      ? 228
      : sceneId === 'U2_DANGER'
        ? 216
        : sceneId === 'U3_ANATOMY'
          ? 344
          : sceneId === 'U4_CLINICAL'
            ? 368
            : sceneId === 'U5_URGENCY'
              ? 266
              : 276;

  // Back-to-front zoom entrance animation over first 0.46s of each scene, then strictly fixed at scale 1.0
  const enterDur = 0.46;
  const u = Math.max(0, Math.min(1, localTime / enterDur));
  const c1 = 1.45;
  const c3 = c1 + 1;
  const ease = u >= 1 ? 1 : 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
  const popScale = 0.24 + 0.76 * ease;
  const popAlpha = u >= 1 ? 1 : Math.min(1, u / 0.36);

  ctx.save();
  ctx.globalAlpha = popAlpha;
  ctx.translate(x + w / 2, y + cardH / 2);
  ctx.scale(popScale, popScale);
  ctx.translate(-(x + w / 2), -(y + cardH / 2));

  if (sceneId === 'U1_HOOK') {
    // Fixed outer card
    drawWhiteCard(ctx, x, y, w, 228, C.red);

    // Animated sheen inside red header banner
    drawDarkBanner(ctx, x + 22, y + 18, w - 44, 66, 'KUMDA İDRAR YOK MU?', style, C.red);
    ctx.save();
    rr(ctx, x + 22, y + 18, w - 44, 66, 16);
    ctx.clip();
    const sheenX = x + ((t * 280) % (w + 180)) - 140;
    const grad = ctx.createLinearGradient(sheenX, 0, sheenX + 110, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.22)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(sheenX, y + 18, 110, 66);
    ctx.restore();

    // Pulsing mini alert triangles on banner flanks
    const iconPulse = 1 + 0.14 * Math.sin(t * 7.2);
    [x + 68, x + w - 68].forEach((ix) => {
      ctx.save();
      ctx.translate(ix, y + 51);
      ctx.scale(iconPulse, iconPulse);
      drawWarningTriangle(ctx, 0, 0, 32);
      ctx.restore();
    });

    ctx.fillStyle = C.ink;
    ctx.font = formatCanvasFont(style, 800, 32);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Kum Kabına Giriyor Ama Yapamıyor', 540, y + 124);

    // Animated pulsing mini alert pill badge inside fixed card
    const badgeScale = 1 + 0.028 * Math.sin(t * 6.0);
    const badgeGlow = 0.25 + 0.2 * Math.sin(t * 6.0);
    ctx.save();
    ctx.translate(540, y + 178);
    ctx.scale(badgeScale, badgeScale);
    ctx.fillStyle = `rgba(254, 226, 226, ${0.7 + badgeGlow * 0.3})`;
    ctx.strokeStyle = `rgba(220, 38, 38, ${0.6 + badgeGlow})`;
    ctx.lineWidth = 3;
    rr(ctx, -296, -24, 592, 48, 24);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.red;
    ctx.font = formatCanvasFont(style, 800, 28);
    ctx.fillText('Acil dikkat etmeniz gereken işaret!', 0, 1);
    ctx.restore();
  } else if (sceneId === 'U2_DANGER') {
    // Fixed outer card
    drawWhiteCard(ctx, x, y, w, 216, C.red);

    // Animated radar ripple + wobbling pulsing warning triangle
    const ringPhase = (t * 1.45) % 1;
    ctx.save();
    ctx.translate(540, y + 52);
    ctx.strokeStyle = `rgba(220, 38, 38, ${(1 - ringPhase) * 0.65})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 24 + ringPhase * 34, 0, Math.PI * 2);
    ctx.stroke();
    const triPulse = 1 + 0.12 * Math.sin(t * 7.8);
    const triTilt = Math.sin(t * 9.5) * 0.07;
    ctx.rotate(triTilt);
    ctx.scale(triPulse, triPulse);
    drawWarningTriangle(ctx, 0, 0, 56);
    ctx.restore();

    // Subtle heartbeat emphasis on warning title
    const titleScale = 1 + 0.032 * Math.sin(t * 6.4);
    ctx.save();
    ctx.translate(540, y + 122);
    ctx.scale(titleScale, titleScale);
    ctx.fillStyle = C.red;
    ctx.font = formatCanvasFont(style, 900, 50);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SAKIN BEKLEMEYİN!', 0, 0);
    ctx.restore();

    ctx.fillStyle = '#334155';
    ctx.font = formatCanvasFont(style, 700, 29);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Bu durum hayatını tehdit edebilir', 540, y + 174);
  } else if (sceneId === 'U3_ANATOMY') {
    // Fixed outer card
    drawWhiteCard(ctx, x, y, w, 344, C.ink);
    drawDarkBanner(ctx, x + 22, y + 18, w - 44, 60, 'İDRAR KANALI TIKANIKLIĞI', style);

    ctx.fillStyle = '#F8FCFB';
    ctx.strokeStyle = '#B8DDD7';
    ctx.lineWidth = 4;
    rr(ctx, x + 36, y + 92, w - 72, 192, 18);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.translate(292, y + 182);

    // Bladder with gently sloshing animated urine level
    const bladderPulse = 1 + 0.04 * Math.sin(t * 3.8);
    ctx.save();
    ctx.scale(bladderPulse, bladderPulse);
    ctx.fillStyle = '#FDE68A';
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(-42, 0, 62, 50, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(-42, 0, 56, 44, 0, 0, Math.PI * 2);
    ctx.clip();
    const waveY = -10 + Math.sin(t * 3.6) * 5;
    ctx.fillStyle = 'rgba(245, 158, 11, 0.45)';
    ctx.beginPath();
    ctx.moveTo(-106, waveY);
    ctx.quadraticCurveTo(-42, waveY + Math.sin(t * 5.2) * 8, 22, waveY);
    ctx.lineTo(22, 60);
    ctx.lineTo(-106, 60);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = C.ink;
    ctx.font = formatCanvasFont(style, 900, 17);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MESANE', -42, 2);
    ctx.restore();

    // Urethra tube
    ctx.fillStyle = '#FEE2E2';
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 5;
    rr(ctx, 18, -15, 140, 30, 10);
    ctx.fill();
    ctx.stroke();

    // Animated urine droplets traveling toward blockage and stopping
    for (let i = 0; i < 3; i++) {
      const f = (t * 0.9 + i / 3) % 1;
      const dx = 24 + f * 48;
      const alpha = f < 0.8 ? 0.95 : 1 - (f - 0.8) * 5;
      ctx.save();
      ctx.globalAlpha = Math.max(0.15, alpha);
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(dx, Math.sin(t * 8 + i) * 3, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.fillStyle = '#475569';
    ctx.font = formatCanvasFont(style, 800, 18);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('İDRAR KANALI', 88, 48);

    // Expanding urgent ripple ring + pulsing red diamond blockage
    const blockRing = (t * 1.6) % 1;
    ctx.save();
    ctx.translate(88, 0);
    ctx.strokeStyle = `rgba(220, 38, 38, ${(1 - blockRing) * 0.7})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, 14 + blockRing * 20, 0, Math.PI * 2);
    ctx.stroke();
    const pulse = 1 + 0.18 * Math.sin(t * 7.8);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = C.red;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.lineTo(14, 0);
    ctx.lineTo(0, 17);
    ctx.lineTo(-14, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Pulsing red X mark
    const xPulse = 1 + 0.12 * Math.sin(t * 7.2 + 1);
    ctx.save();
    ctx.translate(184, 0);
    ctx.scale(xPulse, xPulse);
    ctx.strokeStyle = C.red;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-14, -16);
    ctx.lineTo(14, 16);
    ctx.moveTo(14, -16);
    ctx.lineTo(-14, 16);
    ctx.stroke();
    ctx.restore();
    ctx.restore();

    // Animated mini "ACİL MÜDAHALE" sub-card
    const miniPulse = 1 + 0.022 * Math.sin(t * 5.2);
    const miniBorderAlpha = 0.72 + 0.28 * Math.sin(t * 5.2);
    ctx.save();
    ctx.translate(720, y + 187);
    ctx.scale(miniPulse, miniPulse);
    ctx.fillStyle = C.redSoft;
    ctx.strokeStyle = `rgba(220, 38, 38, ${miniBorderAlpha})`;
    ctx.lineWidth = 4;
    rr(ctx, -172, -65, 344, 130, 16);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.red;
    ctx.font = formatCanvasFont(style, 900, 26);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ACİL MÜDAHALE', 0, -29);
    ctx.fillStyle = C.ink;
    ctx.font = formatCanvasFont(style, 700, 23);
    ctx.fillText('Özellikle erkek kedilerde', 0, 9);
    ctx.fillText('dar kanal tıkanabilir', 0, 39);
    ctx.restore();

    ctx.fillStyle = '#334155';
    ctx.font = formatCanvasFont(style, 700, 26);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('İdrar dışarı atılamadığında hayati risk oluşur', 540, y + 312);
  } else if (sceneId === 'U4_CLINICAL') {
    // Exact speech-synced timestamps (localTime relative to U4_CLINICAL start at 12.26s)
    // "Kediniz [0.75s] kum kabında sürekli ıkınıyor, [2.65s] acıyla miyavlıyor,
    //  [3.95s] kusuyor [4.55s] veya [4.90s] halsiz görünüyorsa [6.30s] hemen veteriner hekime başvurun."
    const clinicalItems = [
      { label: 'Kum kabında sürekli ıkınma', appearAt: 0.68 },
      { label: 'Acıyla miyavlama', appearAt: 2.6 },
      { label: 'Kusma', appearAt: 3.92 },
      { label: 'Halsiz görünüm', appearAt: 4.82 },
    ];
    const ctaStart = 6.26;
    const isCtaPhase = localTime >= ctaStart;
    const rowH = 66;
    const h = 92 + clinicalItems.length * rowH + 12; // 368px -> bottom = 554px
    // Fixed outer card
    drawWhiteCard(ctx, x, y, w, h, C.red);

    // Top banner — gently pulses with a crisp sheen once narrator says "hemen veteriner hekime başvurun"
    ctx.save();
    if (isCtaPhase) {
      const bScale = 1 + 0.025 * Math.sin((localTime - ctaStart) * 9.5);
      ctx.translate(x + w / 2, y + 47);
      ctx.scale(bScale, bScale);
      ctx.translate(-(x + w / 2), -(y + 47));
    }
    drawDarkBanner(ctx, x + 20, y + 16, w - 40, 62, 'HEMEN VETERİNERE BAŞVURUN!', style, C.red);
    if (isCtaPhase) {
      ctx.save();
      rr(ctx, x + 20, y + 16, w - 40, 62, 16);
      ctx.clip();
      const sheenX = x + ((localTime * 420) % (w + 180)) - 140;
      const grad = ctx.createLinearGradient(sheenX, 0, sheenX + 120, 0);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.5, 'rgba(255,255,255,0.38)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(sheenX, y + 16, 120, 62);
      ctx.restore();
    }
    ctx.restore();

    // Determine currently spoken symptom (-1 before first item, -1 during final CTA once all are listed)
    let activeRow = -1;
    if (!isCtaPhase) {
      for (let i = 0; i < clinicalItems.length; i++) {
        if (localTime >= clinicalItems[i].appearAt) activeRow = i;
      }
    }

    const rowEnterDur = 0.28;
    clinicalItems.forEach((entry, idx) => {
      if (localTime < entry.appearAt) return;

      const rowElapsed = localTime - entry.appearAt;
      const ru = Math.min(1, rowElapsed / rowEnterDur);
      const rc1 = 1.65;
      const rc3 = rc1 + 1;
      const rEase = ru >= 1 ? 1 : 1 + rc3 * Math.pow(ru - 1, 3) + rc1 * Math.pow(ru - 1, 2);
      const rAlpha = ru >= 1 ? 1 : Math.min(1, ru / 0.45);
      const rOffsetX = ru >= 1 ? 0 : (1 - rEase) * -28;
      const rOffsetY = ru >= 1 ? 0 : (1 - rEase) * 14;
      const rScale = ru >= 1 ? 1 : 0.88 + 0.12 * rEase;

      const ry = y + 90 + idx * rowH;
      const isCurrent = idx === activeRow;

      ctx.save();
      ctx.globalAlpha = rAlpha;

      if (idx > 0) {
        ctx.strokeStyle = '#FECACA';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(x + 44, ry);
        ctx.lineTo(x + w - 44, ry);
        ctx.stroke();
      }

      ctx.translate(x + w / 2 + rOffsetX, ry + rowH / 2 + rOffsetY);
      ctx.scale(rScale, rScale);
      ctx.translate(-(x + w / 2), -(ry + rowH / 2));

      // Animated mini highlight bar for the active symptom row
      if (isCurrent) {
        const hlAlpha = 0.55 + 0.3 * Math.sin(t * 6.5);
        ctx.fillStyle = `rgba(254, 226, 226, ${hlAlpha})`;
        ctx.strokeStyle = `rgba(220, 38, 38, ${0.45 + 0.35 * Math.sin(t * 6.5)})`;
        ctx.lineWidth = 2.5;
        rr(ctx, x + 32, ry + 5, w - 64, rowH - 10, 14);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = isCtaPhase ? 'rgba(254, 226, 226, 0.48)' : 'rgba(254, 242, 242, 0.6)';
        rr(ctx, x + 32, ry + 5, w - 64, rowH - 10, 14);
        ctx.fill();
      }

      // Bouncing warning triangle on active row
      ctx.save();
      ctx.translate(x + 78, ry + rowH / 2);
      if (isCurrent) {
        const s = 1 + 0.16 * Math.sin(t * 8.5);
        ctx.scale(s, s);
        ctx.rotate(Math.sin(t * 10.5) * 0.08);
      }
      drawWarningTriangle(ctx, 0, 0, 36);
      ctx.restore();

      ctx.fillStyle = isCurrent ? '#991B1B' : C.ink;
      ctx.font = formatCanvasFont(style, isCurrent ? 900 : 800, 32);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(entry.label, x + 122, ry + rowH / 2 + 1);

      ctx.restore();
    });
  } else if (sceneId === 'U5_URGENCY') {
    // Fixed outer card
    drawWhiteCard(ctx, x, y, w, 266, C.red);
    drawDarkBanner(ctx, x + 22, y + 16, w - 44, 50, 'UNUTMAYIN!', style, C.red);

    // Animated miniature ticking red timer icons flanking banner
    [x + 68, x + w - 68].forEach((cx) => {
      ctx.save();
      ctx.translate(cx, y + 41);
      ctx.fillStyle = C.white;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = C.red;
      ctx.lineWidth = 3;
      const handAng = t * 5.2 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(handAng) * 10, Math.sin(handAng) * 10);
      ctx.stroke();
      ctx.restore();
    });

    const headPulse = 1 + 0.025 * Math.sin(t * 6.5);
    ctx.save();
    ctx.translate(540, y + 104);
    ctx.scale(headPulse, headPulse);
    ctx.fillStyle = C.ink;
    ctx.font = formatCanvasFont(style, 900, 42);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('HER DAKİKA ÖNEMLİDİR!', 0, 0);
    ctx.restore();

    ctx.fillStyle = '#334155';
    ctx.font = formatCanvasFont(style, 700, 26);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('İdrar tıkanıklığı evde geçmez', 540, y + 144);

    // Animated sweeping urgency bar with gloss stripes & pulsing marker dot
    const p = Math.max(0.24, Math.min(1, progress));
    const bx = x + 54;
    const bw = w - 108;
    const by = y + 174;
    ctx.fillStyle = '#FEE2E2';
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 4;
    rr(ctx, bx, by, bw, 36, 18);
    ctx.fill();
    ctx.stroke();

    const fillW = Math.max(32, (bw - 8) * p);
    ctx.save();
    rr(ctx, bx + 4, by + 4, fillW, 28, 14);
    ctx.clip();
    ctx.fillStyle = C.red;
    ctx.fillRect(bx + 4, by + 4, fillW, 28);
    // Moving diagonal sheen stripes inside bar
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 10;
    const stripeShift = (t * 65) % 44;
    for (let sx = bx - 40 + stripeShift; sx < bx + fillW + 40; sx += 44) {
      ctx.beginPath();
      ctx.moveTo(sx, by + 36);
      ctx.lineTo(sx + 20, by);
      ctx.stroke();
    }
    ctx.restore();

    // Pulsing white/red beacon dot at bar progress tip
    const tipPulse = 1 + 0.28 * Math.sin(t * 9.0);
    ctx.save();
    ctx.translate(bx + 4 + fillW - 12, by + 18);
    ctx.scale(tipPulse, tipPulse);
    ctx.fillStyle = C.white;
    ctx.strokeStyle = C.red;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Animated bottom urgency callout pill
    const ctaAlpha = 0.72 + 0.28 * Math.sin(t * 6.5);
    ctx.fillStyle = `rgba(254, 226, 226, ${ctaAlpha})`;
    rr(ctx, 290, y + 219, 500, 34, 17);
    ctx.fill();
    ctx.fillStyle = '#B91C1C';
    ctx.font = formatCanvasFont(style, 900, 26);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Vakit kaybetmeden kliniğe gidin', 540, y + 236);
  } else {
    // Fixed outer card
    drawWhiteCard(ctx, x, y, w, 276, C.ink);
    drawDarkBanner(ctx, x + 22, y + 16, w - 44, 58, 'VET NOT · ACİL BİLGİ', style);

    // Mini inner callout card with gentle glowing border pulse
    const boxGlow = 0.55 + 0.45 * Math.sin(t * 4.2);
    ctx.fillStyle = '#ECFDF5';
    ctx.strokeStyle = `rgba(42, 168, 154, ${0.55 + boxGlow * 0.45})`;
    ctx.lineWidth = 4;
    rr(ctx, x + 54, y + 90, w - 108, 94, 18);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.ink;
    ctx.font = formatCanvasFont(style, 900, 32);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Bir kedinin hayatını kurtarabilir!', 540, y + 122);
    ctx.fillStyle = '#334155';
    ctx.font = formatCanvasFont(style, 700, 25);
    ctx.fillText('Kedi sahibi arkadaşlarınıza gönderin', 540, y + 158);

    // Animated pulsing "PAYLAŞ & KORU" button with glossy sweep & bouncing paper plane
    const btnScale = 1 + 0.036 * Math.sin(t * 5.2);
    ctx.save();
    ctx.translate(540, y + 228);
    ctx.scale(btnScale, btnScale);
    ctx.fillStyle = C.red;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 5;
    rr(ctx, -240, -30, 480, 60, 30);
    ctx.fill();
    ctx.stroke();

    // Diagonal gloss sweep across red CTA button
    ctx.save();
    rr(ctx, -238, -28, 476, 56, 28);
    ctx.clip();
    const sweep = ((t * 240) % 720) - 340;
    const g = ctx.createLinearGradient(sweep, -30, sweep + 95, 30);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.32)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(sweep, -30, 95, 60);
    ctx.restore();

    // Nudging paper plane send icon
    const sendNudge = Math.sin(t * 6.0) * 4.5;
    ctx.save();
    ctx.translate(-156 + sendNudge, -sendNudge * 0.35);
    ctx.fillStyle = C.white;
    ctx.beginPath();
    ctx.moveTo(-16, -2);
    ctx.lineTo(16, -13);
    ctx.lineTo(3, 15);
    ctx.lineTo(-2, 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = C.white;
    ctx.font = formatCanvasFont(style, 900, 30);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAYLAŞ & KORU', 22, 2);
    ctx.restore();
  }
  ctx.restore();
}

export function renderCatUrinaryAlertScene(
  ctx: CanvasRenderingContext2D,
  sceneId: CatUrinaryAlertSceneId,
  progress: number,
  t: number,
  style: TextStyleSettings,
  _timingCtx?: SceneTimingContext
): void {
  drawBackdrop(ctx, sceneId, t);

  const activePet = getActivePetCharacter();
  const activeHuman = getActiveHumanCharacter();

  const drawPet = (px: number, py: number, pscale: number, expr: 'worried' | 'discomfort' | 'happyClosed') => {
    if (activePet === 'VETNOT_DOG_01') {
      drawOrganicDogV362(ctx, {
        x: px,
        groundY: py,
        scale: pscale * 1.15,
        view: 'frontThreeQuarter',
        animation: 'sit',
        expression: expr === 'happyClosed' ? 'happy' : 'curious',
        t,
        quality: 'cinematic',
        mode: 'naturalQuadruped',
      });
    } else {
      drawReferenceOrangeCat(ctx, px, py, pscale, t, expr);
    }
  };

  const straining = sceneId === 'U1_HOOK' || sceneId === 'U2_DANGER';

  // Characters grounded strictly below y = 732 (178px+ clear below tallest info card bottom y = 554)
  if (sceneId === 'U1_HOOK' || sceneId === 'U2_DANGER') {
    const humanRole: SceneHumanCharacterId = activeHuman ?? 'VETNOT_OWNER_MALE_01';
    drawLitterBox(ctx, 385, 1326, t, straining);
    drawPet(385, 1294, 1.24, sceneId === 'U1_HOOK' ? 'worried' : 'discomfort');
    drawHuman(ctx, 816, 1326, 1.12, t, humanRole, sceneId === 'U1_HOOK' ? 'shock' : 'warn');
  } else if (sceneId === 'U3_ANATOMY') {
    drawLitterBox(ctx, 540, 1326, t, false);
    drawPet(540, 1294, 1.32, 'worried');
  } else if (sceneId === 'U4_CLINICAL') {
    const humanRole: SceneHumanCharacterId = activeHuman ?? 'VETNOT_VET_FEMALE_01';
    drawPet(385, 1322, 1.34, 'discomfort');
    drawHuman(ctx, 816, 1326, 1.12, t, humanRole, 'examine');
  } else if (sceneId === 'U5_URGENCY') {
    const humanRole: SceneHumanCharacterId = activeHuman ?? 'VETNOT_VET_FEMALE_01';
    drawPet(385, 1322, 1.34, 'worried');
    drawHuman(ctx, 816, 1326, 1.12, t, humanRole, 'urgentCheck');
  } else {
    const humanRole: SceneHumanCharacterId = activeHuman ?? 'VETNOT_OWNER_MALE_01';
    drawPet(385, 1322, 1.36, 'happyClosed');
    drawHuman(ctx, 816, 1326, 1.12, t, humanRole, 'wave');
  }

  const localTime = _timingCtx?.localTime ?? progress * (sceneId === 'U4_CLINICAL' ? 8.11 : 4.0);
  drawCard(ctx, sceneId, progress, t, style, localTime);
}
