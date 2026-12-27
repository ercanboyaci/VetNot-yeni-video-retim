import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import type { SpeechInterval } from '../src/engine/alignmentEngine';
import {
  DEFAULT_CHANNEL_CONFIGS,
  DEFAULT_MIX_TARGETS,
  encodeStereoWavPcm16,
  renderDeterministicAccompanimentStereo,
} from '../src/engine/audioMixingEngine';
import type { FoleyTimelineEvent } from '../src/engine/masterTimelineEngine';
import type { FoleyCategory, MusicAtmosphere } from '../src/engine/types';

/**
 * Vet Not — Yeni Acil Klinik Video:
 * "Kediniz Kum Kabına Giriyor Ama İdrarını Yapamıyor mu? Dikkat!"
 * Orijinal ElevenLabs Zuhal MP3 (29.570563s, 1.0x hız, 887 kare @ 30fps)
 */

const W = 1080;
const H = 1920;
const FPS = 30;
const DURATION = 29.570563;
const TOTAL_FRAMES = Math.round(DURATION * FPS); // 887 frames
const AUDIO_PATH = resolve(
  'public/assets/aistudio/ElevenLabs_2026-12-22T15_18_26_Zuhal_-_Turkish_Narrator_pvc_s50_sim75_v4_5997de36.mp3'
);
const SLUG = 'vet-not-kediniz-kum-kabina-giriyor-idrar-yapamiyor_v36';

const fontCandidates: Array<[string, string]> = [
  ['/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf', 'VetNotSans'],
  ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 'DejaVu Sans'],
];
for (const [fp, alias] of fontCandidates) {
  if (existsSync(fp)) GlobalFonts.registerFromPath(fp, alias);
}

const FONT = '"VetNotSans", "DejaVu Sans", sans-serif';

const C = {
  ink: '#0B2F3A',
  teal: '#0F766E',
  tealLight: '#148F84',
  mint: '#A7F3D0',
  cream: '#FFF7DF',
  gold: '#FBBF24',
  karaokeYellow: '#FACC15',
  outlineDark: '#14181F',
  red: '#DC2626',
  redSoft: '#FEF2F2',
  catOrange: '#F59E0B',
  catStripe: '#C2410C',
  white: '#FFFFFF',
  skin: '#FCD7B6',
  hairDark: '#1E293B',
  pantsNavy: '#1E293B',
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

interface Cue {
  id: string;
  start: number;
  end: number;
  text: string;
  kind: 'hook' | 'danger' | 'anatomy' | 'clinicalList' | 'urgencyBar' | 'shareCta';
  backdrop: 'home' | 'clinic';
  catExpr: 'worried' | 'flehmen' | 'discomfort' | 'happyClosed';
  ownerPose?: 'shock' | 'warn' | 'wave' | 'none';
  vetPresent?: boolean;
  showLitterBox?: boolean;
}

// Birebir ffmpeg silencedetect (-34dB, d=0.14) orta noktaları & birebir MP3 transkripti
const CUES: Cue[] = [
  {
    id: 'U1_HOOK',
    start: 0.0,
    end: 3.32,
    text: 'Kediniz kum kabına giriyor ama idrarını yapamıyor mu?',
    kind: 'hook',
    backdrop: 'home',
    catExpr: 'worried',
    ownerPose: 'shock',
    showLitterBox: true,
  },
  {
    id: 'U2_DANGER',
    start: 3.32,
    end: 6.76,
    text: 'Sakın beklemeyin! Bu durum hayatını tehdit edebilir.',
    kind: 'danger',
    backdrop: 'home',
    catExpr: 'discomfort',
    ownerPose: 'warn',
    showLitterBox: true,
  },
  {
    id: 'U3_ANATOMY',
    start: 6.76,
    end: 12.26,
    text: 'Özellikle erkek kedilerde idrar kanalı tıkanabilir ve bu acil müdahale gerektirir.',
    kind: 'anatomy',
    backdrop: 'home',
    catExpr: 'worried',
    ownerPose: 'none',
    showLitterBox: true,
  },
  {
    id: 'U4_CLINICAL',
    start: 12.26,
    end: 20.37,
    text: 'Kediniz kum kabında sürekli ıkınıyor, acıyla miyavlıyor, kusuyor veya halsiz görünüyorsa hemen veteriner hekime başvurun.',
    kind: 'clinicalList',
    backdrop: 'clinic',
    catExpr: 'discomfort',
    ownerPose: 'none',
    vetPresent: true,
  },
  {
    id: 'U5_URGENCY',
    start: 20.37,
    end: 24.12,
    text: 'Unutmayın! İdrar tıkanıklığında her dakika önemlidir.',
    kind: 'urgencyBar',
    backdrop: 'clinic',
    catExpr: 'worried',
    ownerPose: 'none',
    vetPresent: true,
  },
  {
    id: 'U6_SHARE_CTA',
    start: 24.12,
    end: DURATION,
    text: 'Bir kedinin hayatını kurtarabilecek bu bilgiyi mutlaka kedi sahibi arkadaşlarınıza gönderin.',
    kind: 'shareCta',
    backdrop: 'home',
    catExpr: 'happyClosed',
    ownerPose: 'wave',
    showLitterBox: false,
  },
];

// --- Drawing Helpers (Reference Video Exact Flat Vector Style) ---

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawWarningTriangle(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number) {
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

function drawBackdrop(ctx: CanvasRenderingContext2D, cue: Cue, t: number) {
  if (cue.backdrop === 'clinic') {
    const grad = ctx.createLinearGradient(0, 0, 0, 1140);
    grad.addColorStop(0, C.clinicWallTop);
    grad.addColorStop(1, '#F5FBF9');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, 1140);

    ctx.fillStyle = '#E6F2EF';
    ctx.fillRect(0, 1096, W, 46);
    ctx.strokeStyle = '#9BBAB2';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 1096);
    ctx.lineTo(W, 1096);
    ctx.moveTo(0, 1142);
    ctx.lineTo(W, 1142);
    ctx.stroke();

    ctx.fillStyle = C.clinicTile;
    ctx.fillRect(0, 1142, W, H - 1142);
    ctx.strokeStyle = C.clinicTileSeam;
    ctx.lineWidth = 3;
    for (let y = 1142; y < H; y += 116) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    for (let x = 0; x < W; x += 135) {
      ctx.beginPath();
      ctx.moveTo(x, 1142);
      ctx.lineTo(x, H);
      ctx.stroke();
    }

    // Minimalist round wall clock
    drawWallClock(ctx, 185, 860, 74, t, cue.kind === 'urgencyBar');
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, 1140);
    grad.addColorStop(0, C.wallSkyTop);
    grad.addColorStop(0.32, '#F7F9E8');
    grad.addColorStop(1, C.cream);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, 1140);

    // Baseboard
    ctx.fillStyle = '#EFE3C8';
    ctx.fillRect(0, 1094, W, 48);
    ctx.strokeStyle = '#C9B896';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 1094);
    ctx.lineTo(W, 1094);
    ctx.moveTo(0, 1142);
    ctx.lineTo(W, 1142);
    ctx.stroke();

    // Wooden planks
    const fGrad = ctx.createLinearGradient(0, 1142, 0, H);
    fGrad.addColorStop(0, C.floorWoodLight);
    fGrad.addColorStop(1, C.floorWoodDark);
    ctx.fillStyle = fGrad;
    ctx.fillRect(0, 1142, W, H - 1142);
    ctx.strokeStyle = C.floorWoodSeam;
    ctx.lineWidth = 3;
    const plankH = 88;
    for (let row = 0; row * plankH + 1142 < H; row++) {
      const y = 1142 + row * plankH;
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

    drawArchedWindow(ctx, 185, 765);
  }

  // Oval layered teal rug (signature continuity element)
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
  ctx.ellipse(0, 0, 198, 40, 0, 0, Math.PI * 2);
  ctx.fill();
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

  // Light stripes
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

function drawLitterBox(ctx: CanvasRenderingContext2D, cx: number, cy: number, t: number, straining: boolean) {
  ctx.save();
  ctx.translate(cx, cy);

  // Back rim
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

  // Sand bed
  ctx.fillStyle = C.litterSand;
  ctx.beginPath();
  ctx.ellipse(0, -34, 152, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Sand grains
  ctx.fillStyle = C.litterGrain;
  [[-95, -36], [-50, -28], [45, -38], [98, -32], [10, -26], [-12, -40]].forEach(([gx, gy]) => {
    ctx.beginPath();
    ctx.arc(gx, gy, 5, 0, Math.PI * 2);
    ctx.fill();
  });

  // Subtle scoop leaning neatly on left outer rim (clear of cat head)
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

  // Front lip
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

  // Subtle red strain pulse lines around box rim when straining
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

function drawOrangeTabbyCat(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  t: number,
  expr: Cue['catExpr']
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

  // Natural blinking (deterministic ~2.65s period + occasional double blink)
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

  // Pupil glance
  const pupilShiftX = expr === 'worried' ? Math.sin(t * 1.35) * 3.2 + 1.2 : Math.sin(t * 1.9) * 1.8;
  const pupilShiftY = isStraining ? 1.8 + strainPulse * 1.6 : Math.sin(t * 1.1) * 1.2;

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

  ctx.fillStyle = '#FFFDF7';
  ctx.beginPath();
  ctx.arc(118, 0, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Torso group with subtle squash/stretch breathing
  ctx.save();
  ctx.translate(-4, -10);
  ctx.scale(torsoScaleX, torsoScaleY);
  ctx.translate(4, 10);

  ctx.fillStyle = C.catOrange;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 8.5;
  ctx.beginPath();
  ctx.ellipse(-4, -92, 66, 76, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(-4, -92, 61, 71, 0, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = '#FFFDF7';
  ctx.beginPath();
  ctx.ellipse(-26, -86, 34, 54, -0.08, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.beginPath();
  ctx.ellipse(26, -124, 24, 18, 0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#B45309';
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

  ctx.fillStyle = '#FFFDF7';
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 7.5;
  ctx.beginPath();
  ctx.ellipse(28, -11, 24, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Two straight vertical capsule front legs side by side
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

    ctx.fillStyle = '#FFFDF7';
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

    ctx.fillStyle = '#FBCFE8';
    ctx.beginPath();
    ctx.moveTo(side * -12, 10);
    ctx.lineTo(side * 12, -38);
    ctx.lineTo(side * 12, 14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });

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

  ctx.fillStyle = C.catOrange;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 8.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, 68, 58, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, 63, 53, 0, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.beginPath();
  ctx.ellipse(18, -28, 28, 12, 0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#B45309';
  ctx.lineWidth = 7.5;
  [-18, 0, 18].forEach((sx) => {
    ctx.beginPath();
    ctx.moveTo(sx, -56);
    ctx.lineTo(sx, -28);
    ctx.stroke();
  });

  [-1, 1].forEach((side) => {
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(side * 44, -6);
    ctx.lineTo(side * 64, -10);
    ctx.stroke();
  });
  ctx.restore();

  ctx.fillStyle = '#FFFDF7';
  ctx.beginPath();
  ctx.ellipse(0, 25, 34, 18, 0, 0, Math.PI * 2);
  ctx.fill();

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
        ctx.strokeStyle = C.ink;
        ctx.lineWidth = 6.2;
        ctx.beginPath();
        ctx.arc(ex, -4, 14, Math.PI * 0.12, Math.PI * 0.88);
        ctx.stroke();
      } else {
        ctx.save();
        ctx.translate(ex, -4);
        ctx.scale(1, Math.max(0.2, 1 - blinkAmt * 0.88));

        ctx.fillStyle = C.white;
        ctx.strokeStyle = C.ink;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 0, 19, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#26B5B0';
        ctx.beginPath();
        ctx.arc(pupilShiftX * 0.55, 1 + pupilShiftY * 0.55, 13.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.arc(1 + pupilShiftX, 2 + pupilShiftY, 8.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = C.white;
        ctx.beginPath();
        ctx.arc(-4 + pupilShiftX * 0.35, -3 + pupilShiftY * 0.35, 3.8, 0, Math.PI * 2);
        ctx.arc(4.5 + pupilShiftX * 0.35, 6.5 + pupilShiftY * 0.35, 2.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    });

    if (expr === 'discomfort') {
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

  ctx.fillStyle = '#F472B6';
  ctx.beginPath();
  ctx.moveTo(-8, 12);
  ctx.lineTo(8, 12);
  ctx.lineTo(0, 21);
  ctx.closePath();
  ctx.fill();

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
    ctx.fillStyle = '#FFFDF7';
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 5.2;
    ctx.beginPath();
    ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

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

function drawHuman(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  t: number,
  role: 'owner' | 'vet',
  pose: 'shock' | 'warn' | 'wave' | 'examine' | 'urgentCheck'
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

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

  const isVet = role === 'vet';
  const sleeve = isVet ? C.white : C.tealLight;
  const cuff = isVet ? C.teal : '#0D6E65';

  // Sneakers
  [-28, 28].forEach((lx) => {
    ctx.fillStyle = C.white;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 6;
    rr(ctx, lx - 26, -24, 52, 24, 12);
    ctx.fill();
    ctx.stroke();
  });

  // Pants
  ctx.fillStyle = isVet ? '#1E3A4C' : C.pantsNavy;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 6;
  [-26, 26].forEach((lx) => {
    rr(ctx, lx - 21, -182, 42, 162, 14);
    ctx.fill();
    ctx.stroke();
  });

  // Pivot upper body from hips for meaningful posture lean
  ctx.save();
  ctx.translate(0, -172);
  ctx.rotate(torsoLean);
  ctx.translate(0, 172);

  // Meaningful articulated arms matching each scene topic
  if (pose === 'shock') {
    const j = Math.sin(t * 9.5) * 4;
    const liftY = Math.sin(t * 3.8) * 10;
    drawBentArm(ctx, -56, -322, -104, -276 + liftY * 0.4, -90 + j, -356 + liftY, sleeve, cuff);
    drawBentArm(ctx, 56, -322, 102, -272 + liftY * 0.4, 88 - j, -346 + liftY, sleeve, cuff);
  } else if (pose === 'warn') {
    const beat = Math.sin(t * 6.8) * 14;
    const pointBeat = Math.sin(t * 3.4) * 8;
    drawBentArm(ctx, -56, -322, -104, -264, -120 + beat, -354 - Math.abs(beat) * 0.25, sleeve, cuff);
    drawBentArm(ctx, 56, -322, 82, -258, 74 + pointBeat * 0.3, -206, sleeve, cuff);
  } else if (pose === 'wave') {
    const waveSw = Math.sin(t * 6.0) * 18;
    const openSw = Math.sin(t * 3.0) * 8;
    drawBentArm(ctx, -56, -322, -100, -272, -118 + waveSw, -352 - Math.abs(waveSw) * 0.15, sleeve, cuff);
    drawBentArm(ctx, 56, -322, 92, -258, 108 + openSw, -222, sleeve, cuff);
  } else if (pose === 'urgentCheck') {
    const clockBeat = Math.sin(t * 6.5) * 10;
    const rightBeat = Math.sin(t * 4.2) * 8;
    drawBentArm(ctx, -56, -322, -108, -288, -138 + clockBeat * 0.4, -368 + clockBeat * 0.7, sleeve, cuff);
    drawBentArm(ctx, 56, -322, 94, -270, 92, -226 + rightBeat, sleeve, cuff);
  } else {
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
    drawPawIcon(ctx, 0, -252, 52, C.white);
  }

  // Neck
  ctx.fillStyle = C.skin;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 6.2;
  rr(ctx, -18, -364, 36, 32, 10);
  ctx.fill();
  ctx.stroke();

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

  // Back hair helmet wrapping thickly around top & right side
  ctx.fillStyle = '#2E2118';
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 7.5;
  ctx.beginPath();
  ctx.ellipse(6, -6, 68, 66, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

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

  // Reference cute small curved brown nose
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

  // Outer stroke
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 38;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);
  ctx.lineTo(hx, hy);
  ctx.stroke();

  // Inner sleeve fill
  ctx.strokeStyle = sleeve;
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);
  ctx.lineTo(hx, hy);
  ctx.stroke();

  // Cuff accent ring near wrist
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

  // Hand
  ctx.fillStyle = C.skin;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(hx + ux * 10, hy + uy * 10, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawTopBrand(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.fillStyle = C.white;
  ctx.strokeStyle = '#CBE4DF';
  ctx.lineWidth = 4;
  rr(ctx, 48, 48, 224, 68, 18);
  ctx.fill();
  ctx.stroke();
  drawPawIcon(ctx, 88, 82, 42, C.teal);
  ctx.fillStyle = C.ink;
  ctx.font = `800 34px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('Vet Not', 120, 84);

  ctx.fillStyle = C.tealLight;
  rr(ctx, 48, 128, 344, 38, 19);
  ctx.fill();
  ctx.fillStyle = C.white;
  ctx.font = `700 21px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('Genel bilgilendirme amaçlıdır', 220, 148);
  ctx.restore();
}

function drawWhiteCard(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, border: string) {
  ctx.save();
  ctx.shadowColor = 'rgba(11, 47, 58, 0.14)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = C.white;
  rr(ctx, x, y, w, h, 30);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = border;
  ctx.lineWidth = 6;
  rr(ctx, x, y, w, h, 30);
  ctx.stroke();
}

function drawDarkBanner(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, text: string, bg = C.ink) {
  ctx.fillStyle = bg;
  rr(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.fillStyle = C.white;
  ctx.font = `900 38px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + h / 2 + 1, w - 36);
}

function drawCard(ctx: CanvasRenderingContext2D, cue: Cue, t: number) {
  const x = 82;
  const w = 916;
  const y = 186;
  const localTime = Math.max(0, t - cue.start);
  const progress = Math.max(0, Math.min(1, localTime / Math.max(0.5, cue.end - cue.start)));
  const cardH =
    cue.kind === 'hook'
      ? 228
      : cue.kind === 'danger'
        ? 216
        : cue.kind === 'anatomy'
          ? 344
          : cue.kind === 'clinicalList'
            ? 368
            : cue.kind === 'urgencyBar'
              ? 266
              : 276;

  // Back-to-front zoom entrance animation over first 0.46s of each cue, then fixed at 1.0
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

  if (cue.kind === 'hook') {
    // Fixed outer card
    drawWhiteCard(ctx, x, y, w, 228, C.red);
    drawDarkBanner(ctx, x + 22, y + 18, w - 44, 66, 'KUMDA İDRAR YOK MU?', C.red);

    // Animated sheen inside red header banner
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

    const iconPulse = 1 + 0.14 * Math.sin(t * 7.2);
    [x + 68, x + w - 68].forEach((ix) => {
      ctx.save();
      ctx.translate(ix, y + 51);
      ctx.scale(iconPulse, iconPulse);
      drawWarningTriangle(ctx, 0, 0, 32);
      ctx.restore();
    });

    ctx.fillStyle = C.ink;
    ctx.font = `800 32px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Kum Kabına Giriyor Ama Yapamıyor', 540, y + 124);

    // Animated pulsing mini alert pill badge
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
    ctx.font = `800 28px ${FONT}`;
    ctx.fillText('Acil dikkat etmeniz gereken işaret!', 0, 1);
    ctx.restore();
  } else if (cue.kind === 'danger') {
    // Fixed outer card
    drawWhiteCard(ctx, x, y, w, 216, C.red);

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

    const titleScale = 1 + 0.032 * Math.sin(t * 6.4);
    ctx.save();
    ctx.translate(540, y + 122);
    ctx.scale(titleScale, titleScale);
    ctx.fillStyle = C.red;
    ctx.font = `900 50px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SAKIN BEKLEMEYİN!', 0, 0);
    ctx.restore();

    ctx.fillStyle = '#334155';
    ctx.font = `700 29px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Bu durum hayatını tehdit edebilir', 540, y + 174);
  } else if (cue.kind === 'anatomy') {
    // Fixed outer card
    drawWhiteCard(ctx, x, y, w, 344, C.ink);
    drawDarkBanner(ctx, x + 22, y + 18, w - 44, 60, 'İDRAR KANALI TIKANIKLIĞI');

    ctx.fillStyle = '#F8FCFB';
    ctx.strokeStyle = '#B8DDD7';
    ctx.lineWidth = 4;
    rr(ctx, x + 36, y + 92, w - 72, 192, 18);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.translate(292, y + 182);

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
    ctx.font = `900 17px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MESANE', -42, 2);
    ctx.restore();

    ctx.fillStyle = '#FEE2E2';
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 5;
    rr(ctx, 18, -15, 140, 30, 10);
    ctx.fill();
    ctx.stroke();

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
    ctx.font = `800 18px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('İDRAR KANALI', 88, 48);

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
    ctx.font = `900 26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ACİL MÜDAHALE', 0, -29);
    ctx.fillStyle = C.ink;
    ctx.font = `700 23px ${FONT}`;
    ctx.fillText('Özellikle erkek kedilerde', 0, 9);
    ctx.fillText('dar kanal tıkanabilir', 0, 39);
    ctx.restore();

    ctx.fillStyle = '#334155';
    ctx.font = `700 26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('İdrar dışarı atılamadığında hayati risk oluşur', 540, y + 312);
  } else if (cue.kind === 'clinicalList') {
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
    drawWhiteCard(ctx, x, y, w, h, C.red);

    ctx.save();
    if (isCtaPhase) {
      const bScale = 1 + 0.025 * Math.sin((localTime - ctaStart) * 9.5);
      ctx.translate(x + w / 2, y + 47);
      ctx.scale(bScale, bScale);
      ctx.translate(-(x + w / 2), -(y + 47));
    }
    drawDarkBanner(ctx, x + 20, y + 16, w - 40, 62, 'HEMEN VETERİNERE BAŞVURUN!', C.red);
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
      ctx.font = `${isCurrent ? 900 : 800} 32px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(entry.label, x + 122, ry + rowH / 2 + 1);

      ctx.restore();
    });
  } else if (cue.kind === 'urgencyBar') {
    drawWhiteCard(ctx, x, y, w, 266, C.red);
    drawDarkBanner(ctx, x + 22, y + 16, w - 44, 50, 'UNUTMAYIN!', C.red);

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
    ctx.font = `900 42px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('HER DAKİKA ÖNEMLİDİR!', 0, 0);
    ctx.restore();

    ctx.fillStyle = '#334155';
    ctx.font = `700 26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('İdrar tıkanıklığı evde geçmez', 540, y + 144);

    const p = Math.max(0.24, Math.min(1, (t - cue.start) / Math.max(0.8, cue.end - cue.start - 0.35)));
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

    const ctaAlpha = 0.72 + 0.28 * Math.sin(t * 6.5);
    ctx.fillStyle = `rgba(254, 226, 226, ${ctaAlpha})`;
    rr(ctx, 290, y + 219, 500, 34, 17);
    ctx.fill();
    ctx.fillStyle = '#B91C1C';
    ctx.font = `900 26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Vakit kaybetmeden kliniğe gidin', 540, y + 236);
  } else if (cue.kind === 'shareCta') {
    drawWhiteCard(ctx, x, y, w, 276, C.ink);
    drawDarkBanner(ctx, x + 22, y + 16, w - 44, 58, 'VET NOT · ACİL BİLGİ');

    const boxGlow = 0.55 + 0.45 * Math.sin(t * 4.2);
    ctx.fillStyle = '#ECFDF5';
    ctx.strokeStyle = `rgba(42, 168, 154, ${0.55 + boxGlow * 0.45})`;
    ctx.lineWidth = 4;
    rr(ctx, x + 54, y + 90, w - 108, 94, 18);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.ink;
    ctx.font = `900 32px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Bir kedinin hayatını kurtarabilir!', 540, y + 122);
    ctx.fillStyle = '#334155';
    ctx.font = `700 25px ${FONT}`;
    ctx.fillText('Kedi sahibi arkadaşlarınıza gönderin', 540, y + 158);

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
    ctx.font = `900 30px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAYLAŞ & KORU', 22, 2);
    ctx.restore();
  }
  ctx.restore();
}

function drawKaraokeSubtitle(ctx: CanvasRenderingContext2D, cue: Cue, t: number) {
  const words = cue.text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return;

  const weights = words.map((w) => Math.max(2, w.length));
  const sum = weights.reduce((a, b) => a + b, 0);
  const totalDur = Math.max(0.5, cue.end - cue.start);
  let cursor = cue.start;
  let activeIdx = words.length - 1;
  for (let i = 0; i < words.length; i++) {
    const share = (weights[i] / sum) * totalDur;
    if (t >= cursor && t < cursor + share) {
      activeIdx = i;
      break;
    }
    cursor += share;
  }

  const windowSize = 3;
  const page = Math.floor(activeIdx / windowSize) * windowSize;
  const slice = words.slice(page, Math.min(words.length, page + windowSize));

  const maxSubtitleW = 860; // safe margin inside 1080px width (<= right Shorts icon zone)
  let fontSize = 66;
  const y = 1474;
  ctx.save();
  ctx.font = `900 ${fontSize}px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  const formatted = slice.map((w) => w.toLocaleLowerCase('tr-TR'));
  let spaceW = ctx.measureText(' ').width * 1.2;
  let widths = formatted.map((w) => ctx.measureText(w).width);
  let totalW = widths.reduce((a, b) => a + b, 0) + spaceW * Math.max(0, slice.length - 1);

  if (totalW > maxSubtitleW) {
    fontSize = Math.max(46, Math.floor((fontSize * maxSubtitleW) / totalW));
    ctx.font = `900 ${fontSize}px ${FONT}`;
    spaceW = ctx.measureText(' ').width * 1.18;
    widths = formatted.map((w) => ctx.measureText(w).width);
    totalW = widths.reduce((a, b) => a + b, 0) + spaceW * Math.max(0, slice.length - 1);
  }

  let cx = W / 2 - totalW / 2;
  slice.forEach((_, idx) => {
    const globalIdx = page + idx;
    const isActive = globalIdx === activeIdx;
    const wc = cx + widths[idx] / 2;
    const scale = isActive ? 1.068 : 1.0;

    ctx.save();
    ctx.translate(wc, y);
    ctx.scale(scale, scale);

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 6;
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.lineWidth = 20;
    ctx.strokeStyle = C.outlineDark;
    ctx.strokeText(formatted[idx], 0, 0);
    ctx.restore();

    ctx.fillStyle = isActive ? C.karaokeYellow : C.white;
    ctx.fillText(formatted[idx], 0, 0);
    ctx.restore();

    cx += widths[idx] + spaceW;
  });
  ctx.restore();
}

function renderFrame(ctx: CanvasRenderingContext2D, t: number) {
  const cue = CUES.find((c) => t >= c.start && t < c.end) ?? CUES[CUES.length - 1];
  drawBackdrop(ctx, cue, t);

  if (cue.showLitterBox) {
    drawLitterBox(ctx, cue.ownerPose === 'none' ? 540 : 385, 1326, t, cue.kind === 'hook' || cue.kind === 'danger');
  }

  // Characters grounded strictly below info cards (head/bun top >= y=732 vs card bottom <= y=554)
  if (cue.vetPresent) {
    drawOrangeTabbyCat(ctx, 385, 1322, 1.34, t, cue.catExpr);
    drawHuman(ctx, 816, 1326, 1.12, t, 'vet', cue.kind === 'urgencyBar' ? 'urgentCheck' : 'examine');
  } else if (cue.ownerPose && cue.ownerPose !== 'none') {
    drawOrangeTabbyCat(ctx, cue.showLitterBox ? 385 : 385, cue.showLitterBox ? 1294 : 1322, cue.showLitterBox ? 1.24 : 1.36, t, cue.catExpr);
    drawHuman(ctx, 816, 1326, 1.12, t, 'owner', cue.ownerPose);
  } else {
    drawOrangeTabbyCat(ctx, 540, cue.showLitterBox ? 1294 : 1322, 1.32, t, cue.catExpr);
  }

  drawTopBrand(ctx);
  drawCard(ctx, cue, t);
  drawKaraokeSubtitle(ctx, cue, t);
}

// --- Audio & FFmpeg Pipeline ---

function runFfmpegStderr(args: string[]): string {
  const res = spawnSync('ffmpeg', args, { encoding: 'utf8', maxBuffer: 12 * 1024 * 1024 });
  if (res.status !== 0) {
    throw new Error(`ffmpeg failed (${res.status}): ${(res.stderr || '').slice(-600)}`);
  }
  return res.stderr || '';
}

function measureRealEbur128(filePath: string) {
  const stderr = runFfmpegStderr([
    '-hide_banner',
    '-nostats',
    '-i',
    filePath,
    '-af',
    'ebur128=peak=true',
    '-f',
    'null',
    '-',
  ]);
  const block = stderr.slice(Math.max(0, stderr.lastIndexOf('Summary:')));
  const iMatch = block.match(/I:\s*(-?\d+(?:\.\d+)?)\s*LUFS/);
  const tpMatch = block.match(/Peak:\s*(-?\d+(?:\.\d+)?)\s*dBFS/);
  const lraMatch = block.match(/LRA:\s*(-?\d+(?:\.\d+)?)\s*LU/);
  return {
    integratedLufs: iMatch ? Number(iMatch[1]) : null,
    truePeakDbtp: tpMatch ? Number(tpMatch[1]) : null,
    loudnessRangeLu: lraMatch ? Number(lraMatch[1]) : null,
  };
}

function probeMedia(filePath: string) {
  const raw = execFileSync(
    'ffprobe',
    [
      '-v', 'error',
      '-show_entries', 'format=duration,size,bit_rate',
      '-show_entries', 'stream=codec_type,codec_name,sample_rate,channels,width,height,duration,nb_frames,r_frame_rate',
      '-of', 'json',
      filePath,
    ],
    { encoding: 'utf8' }
  );
  return JSON.parse(raw);
}

async function main() {
  const publicDir = resolve('public');
  mkdirSync(publicDir, { recursive: true });

  console.log(`[Vet Not] Rendering "${SLUG}" (${DURATION.toFixed(2)}s @ ${FPS}fps, ${TOTAL_FRAMES} frames)...`);

  // 1. Generate 12-frame Contact Sheet
  const keyTimes = [0.8, 2.5, 4.4, 5.8, 8.2, 11.2, 13.8, 16.5, 19.2, 21.8, 25.4, 28.4];
  const cols = 4;
  const rows = 3;
  const thumbW = 300;
  const thumbH = 533;
  const pad = 16;
  const headerH = 82;
  const labelH = 34;

  const sheet = createCanvas(cols * (thumbW + pad) + pad, headerH + rows * (thumbH + labelH + pad) + pad);
  const sctx = sheet.getContext('2d');
  sctx.fillStyle = C.ink;
  sctx.fillRect(0, 0, sheet.width, sheet.height);
  sctx.fillStyle = C.cream;
  sctx.font = `800 22px ${FONT}`;
  sctx.fillText('VET NOT · KEDİNİZ KUM KABINA GİRİYOR AMA İDRAR YAPAMIYOR (12 KARE)', pad, 50);

  const frameCanvas = createCanvas(W, H);
  const fctx = frameCanvas.getContext('2d') as unknown as CanvasRenderingContext2D;

  for (let i = 0; i < keyTimes.length; i++) {
    const t = keyTimes[i];
    const cue = CUES.find((c) => t >= c.start && t < c.end) ?? CUES[CUES.length - 1];
    renderFrame(fctx, t);
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = pad + col * (thumbW + pad);
    const y = headerH + row * (thumbH + labelH + pad);
    sctx.fillStyle = C.teal;
    sctx.fillRect(x, y, thumbW, labelH);
    sctx.fillStyle = C.gold;
    sctx.font = `700 14px ${FONT}`;
    sctx.fillText(`${t.toFixed(2)}s · ${cue.id}`, x + 10, y + 22);
    sctx.drawImage(frameCanvas, x, y + labelH, thumbW, thumbH);
  }

  const sheetPath = join(publicDir, 'cat-urinary-alert-contact-sheet.png');
  writeFileSync(sheetPath, sheet.toBuffer('image/png'));
  console.log(`✓ Saved ${sheetPath}`);

  // 2. Deterministic stereo music + Foley accompaniment (1.0x narration untouched!)
  const musicSegments: Array<{ startTime: number; endTime: number; atmosphere: MusicAtmosphere }> = [
    { startTime: 0.0, endTime: 6.76, atmosphere: 'clinical' },
    { startTime: 6.76, endTime: 12.26, atmosphere: 'scientific' },
    { startTime: 12.26, endTime: 24.12, atmosphere: 'clinical' },
    { startTime: 24.12, endTime: DURATION, atmosphere: 'warm' },
  ];

  const speechIntervals: SpeechInterval[] = [
    { start: 0.0, end: 3.15, duration: 3.15 },
    { start: 3.49, end: 4.51, duration: 1.02 },
    { start: 4.84, end: 6.58, duration: 1.74 },
    { start: 6.94, end: 11.97, duration: 5.03 },
    { start: 12.55, end: 18.31, duration: 5.76 },
    { start: 18.59, end: 20.19, duration: 1.6 },
    { start: 20.56, end: 21.08, duration: 0.52 },
    { start: 21.43, end: 23.93, duration: 2.5 },
    { start: 24.32, end: 29.4, duration: 5.08 },
  ];

  const mkFoley = (
    id: string,
    sceneId: string,
    category: FoleyCategory,
    timeSec: number,
    durationSec: number,
    gain: number,
    reasonTr: string
  ): FoleyTimelineEvent => ({ id, sceneId: sceneId as FoleyTimelineEvent['sceneId'], category, timeSec, durationSec, gain, reasonTr });

  const foleyEvents: FoleyTimelineEvent[] = [
    mkFoley('ua-f1', 'U1_HOOK', 'litterContact', 0.12, 0.24, 0.26, 'Kum kabı giriş sesi'),
    mkFoley('ua-f2', 'U2_DANGER', 'scientificAccent', 3.36, 0.3, 0.28, 'Sakın beklemeyin uyarı vurgusu'),
    mkFoley('ua-f3', 'U3_ANATOMY', 'scientificAccent', 6.8, 0.34, 0.26, 'İdrar kanalı şeması'),
    mkFoley('ua-f4', 'U4_CLINICAL', 'clinicAmbience', 12.32, 0.6, 0.2, 'Klinik sahne ambiyansı'),
    mkFoley('ua-f5', 'U5_URGENCY', 'whooshPop', 20.42, 0.22, 0.24, 'Her dakika önemli geçiş'),
    mkFoley('ua-f6', 'U6_SHARE_CTA', 'softTransition', 24.16, 0.24, 0.22, 'Paylaşım kapanışı'),
  ];

  const accomp = renderDeterministicAccompanimentStereo({
    durationSec: DURATION,
    sampleRate: DEFAULT_MIX_TARGETS.sampleRate,
    musicSegments,
    foleyEvents,
    speechIntervals,
    channels: {
      ...DEFAULT_CHANNEL_CONFIGS,
      backgroundMusic: {
        ...DEFAULT_CHANNEL_CONFIGS.backgroundMusic,
        gainLinear: 0.095,
        duckingDb: -4.8,
        fadeInSec: 0.3,
        fadeOutSec: 0.55,
      },
      transitions: { ...DEFAULT_CHANNEL_CONFIGS.transitions, gainLinear: 0.16 },
      foley: { ...DEFAULT_CHANNEL_CONFIGS.foley, gainLinear: 0.22 },
    },
  });

  const tmpAccomp = join(tmpdir(), 'vetnot-ua-accomp.wav');
  const tmpPreNorm = join(tmpdir(), 'vetnot-ua-prenorm.wav');
  const tmpMaster = join(tmpdir(), 'vetnot-ua-master.wav');
  writeFileSync(tmpAccomp, encodeStereoWavPcm16(accomp.left, accomp.right, 48000));

  runFfmpegStderr([
    '-y', '-hide_banner',
    '-i', AUDIO_PATH,
    '-i', tmpAccomp,
    '-filter_complex',
    `[0:a]atrim=0:${DURATION.toFixed(3)},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,volume=1.0[nar];[1:a]atrim=0:${DURATION.toFixed(3)},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,volume=1.0[acc];[nar][acc]amix=inputs=2:duration=first:normalize=0:dropout_transition=0[mix]`,
    '-map', '[mix]', '-c:a', 'pcm_s16le', '-ar', '48000',
    tmpPreNorm,
  ]);

  // Two-pass EBU R128 loudness mastering -> -15.0 LUFS / <= -1.5 dBTP
  const p1 = runFfmpegStderr([
    '-hide_banner', '-i', tmpPreNorm,
    '-af', 'loudnorm=I=-15.0:TP=-1.8:LRA=7:print_format=json',
    '-f', 'null', '-',
  ]);
  const ln = JSON.parse(p1.slice(p1.lastIndexOf('{'), p1.lastIndexOf('}') + 1));
  runFfmpegStderr([
    '-y', '-hide_banner', '-i', tmpPreNorm,
    '-af',
    `loudnorm=I=-15.0:TP=-1.8:LRA=7:measured_I=${ln.input_i}:measured_TP=${ln.input_tp}:measured_LRA=${ln.input_lra}:measured_thresh=${ln.input_thresh}:offset=${ln.target_offset}:linear=true,atrim=0:${DURATION.toFixed(3)},asetpts=PTS-STARTPTS`,
    '-c:a', 'pcm_s16le', '-ar', '48000',
    tmpMaster,
  ]);

  // 3. Encode MP4 (1080x1920 @ 30fps, H.264 crf 20, AAC 192k 48kHz, +faststart)
  const mp4Path = join(publicDir, `${SLUG}.mp4`);
  const ff = spawn(
    'ffmpeg',
    [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-f', 'rawvideo', '-pixel_format', 'rgba',
      '-video_size', `${W}x${H}`, '-framerate', String(FPS),
      '-i', 'pipe:0',
      '-i', tmpMaster,
      '-map', '0:v:0', '-map', '1:a:0',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
      '-t', DURATION.toFixed(3),
      '-movflags', '+faststart',
      mp4Path,
    ],
    { stdio: ['pipe', 'ignore', 'pipe'] }
  );

  let stderr = '';
  ff.stderr.on('data', (d: Buffer) => {
    stderr += d.toString('utf8');
  });

  const tStart = performance.now();
  for (let f = 0; f < TOTAL_FRAMES; f++) {
    const t = Math.min(DURATION, f / FPS);
    renderFrame(fctx, t);
    const ok = ff.stdin.write(frameCanvas.data());
    if (!ok) {
      await new Promise<void>((res) => ff.stdin.once('drain', res));
    }
    if ((f + 1) % 250 === 0 || f + 1 === TOTAL_FRAMES) {
      console.log(`  frame ${f + 1}/${TOTAL_FRAMES} (${((performance.now() - tStart) / 1000).toFixed(1)}s)`);
    }
  }
  ff.stdin.end();
  await new Promise<void>((res, rej) => {
    ff.on('close', (code) => {
      if (code === 0) res();
      else rej(new Error(`ffmpeg exit ${code}: ${stderr.slice(-400)}`));
    });
  });

  const probe = probeMedia(mp4Path);
  const loudness = measureRealEbur128(mp4Path);
  for (const tmp of [tmpAccomp, tmpPreNorm, tmpMaster]) {
    if (existsSync(tmp)) unlinkSync(tmp);
  }

  const report = {
    videoId: 'catUrinaryAlert',
    title: 'Kediniz Kum Kabına Giriyor Ama İdrarını Yapamıyor mu? Dikkat!',
    mp4Path: `public/${SLUG}.mp4`,
    contactSheetPath: 'public/cat-urinary-alert-contact-sheet.png',
    resolution: `${W}x${H}`,
    fps: FPS,
    durationSec: DURATION,
    totalFrames: TOTAL_FRAMES,
    playbackRate: 1.0,
    sizeMb: Number((Number(probe.format.size) / (1024 * 1024)).toFixed(2)),
    loudness,
    cues: CUES.map((c) => ({ id: c.id, start: c.start, end: c.end, text: c.text })),
  };
  writeFileSync(join(publicDir, 'cat-urinary-alert-render-report.json'), JSON.stringify(report, null, 2));
  console.log('✓ DONE:', JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
