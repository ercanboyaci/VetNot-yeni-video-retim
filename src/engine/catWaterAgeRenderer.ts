import type {
  CatWaterAgeSceneId,
  SceneId,
  TextStyleSettings,
} from './types';
import { drawOrganicDogV362 } from '../characters/geometry/animalAnatomyGeometry';
import {
  C,
  drawDarkBanner,
  drawHuman,
  drawReferenceOrangeCat,
  drawSharedBackdrop,
  drawWarningTriangle,
  drawWhiteCard,
  rr,
} from './catUrinaryAlertRenderer';
import { formatCanvasFont } from './fontCatalog';
import type { SceneTimingContext } from './masterTimelineEngine';
import {
  getActiveHumanCharacter,
  getActivePetCharacter,
  type SceneHumanCharacterId,
} from './motionEngine';

export const CAT_WATER_AGE_SCENE_IDS: readonly CatWaterAgeSceneId[] = [
  'W1_HOOK',
  'W2_WARNING',
  'W3_AGE_CHANGE',
  'W4_KIDNEY',
  'W5_CLINICAL',
  'W6_QUESTION',
  'W7_SHARE_CTA',
];

export const CAT_WATER_AGE_BOTTOM_CALLOUTS: Partial<
  Record<
    CatWaterAgeSceneId,
    { line1: string; highlight: string; variant: 'warning' | 'info' | 'safe' }
  >
> = {
  W1_HOOK: { line1: 'Eskisine göre daha mı', highlight: 'çok su içiyor?', variant: 'warning' },
  W2_WARNING: { line1: 'Bunu sadece yaşlılık', highlight: 'sanıp geçmeyin', variant: 'warning' },
  W3_AGE_CHANGE: { line1: 'Su içme alışkanlığı', highlight: 'yaşla değişebilir', variant: 'info' },
  W4_KIDNEY: { line1: 'Fazla su içme', highlight: 'böbrek habercisi olabilir', variant: 'warning' },
  W5_CLINICAL: { line1: 'Bu belirtilerde', highlight: 'hemen veterinere danışın', variant: 'warning' },
  W6_QUESTION: { line1: 'Kediniz kaç yaşında?', highlight: 'Yorumlarda buluşalım', variant: 'info' },
  W7_SHARE_CTA: { line1: 'Arkadaşlarınızla paylaşın', highlight: "Vet Not'u takip edin", variant: 'safe' },
};

export function isCatWaterAgeScene(sceneId: SceneId): sceneId is CatWaterAgeSceneId {
  return (CAT_WATER_AGE_SCENE_IDS as readonly string[]).includes(sceneId);
}

const WATER_BLUE = '#0EA5E9';
const WATER_LIGHT = '#BAE6FD';
const WATER_DEEP = '#0369A1';
const KIDNEY_CORAL = '#FB7185';
const KIDNEY_DARK = '#BE123C';

function drawWaterDrop(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  fill: string,
  stroke = C.ink
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.bezierCurveTo(size * 0.72, -size * 0.12, size * 0.82, size * 0.52, 0, size * 0.76);
  ctx.bezierCurveTo(-size * 0.82, size * 0.52, -size * 0.72, -size * 0.12, 0, -size);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = Math.max(3, size * 0.11);
  ctx.strokeStyle = stroke;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Glossy curved highlight
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  ctx.beginPath();
  ctx.ellipse(-size * 0.22, size * 0.14, size * 0.13, size * 0.25, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Animated ceramic water bowl placed beside the cat in home scenes */
function drawWaterBowl(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  t: number,
  highLevel: boolean
) {
  ctx.save();
  ctx.translate(cx, cy);

  // Soft ground shadow
  ctx.fillStyle = 'rgba(11, 47, 58, 0.16)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 92, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ceramic trapezoid body
  ctx.fillStyle = '#0F766E';
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 5.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-78, -42);
  ctx.lineTo(-64, 8);
  ctx.quadraticCurveTo(0, 22, 64, 8);
  ctx.lineTo(78, -42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner subtle paw emblem on bowl front
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.ellipse(0, -10, 12, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  [
    [-11, -22],
    [-4, -27],
    [4, -27],
    [11, -22],
  ].forEach(([px, py]) => {
    ctx.beginPath();
    ctx.arc(px, py, 3.8, 0, Math.PI * 2);
    ctx.fill();
  });

  // Rim ellipse
  ctx.fillStyle = '#E0F2FE';
  ctx.beginPath();
  ctx.ellipse(0, -42, 78, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Water surface with gentle expanding ripple
  const waterR = highLevel ? 68 : 62;
  ctx.fillStyle = WATER_BLUE;
  ctx.beginPath();
  ctx.ellipse(0, -40, waterR, 15.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const ripPhase = (t * 0.9) % 1;
  ctx.strokeStyle = `rgba(255,255,255,${(1 - ripPhase) * 0.8})`;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(0, -40, 12 + ripPhase * 46, 3.2 + ripPhase * 9.5, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Animated water drop hovering/dripping into bowl in high-consumption scenes
  if (highLevel) {
    const dp = (t * 1.15) % 1;
    const dropY = -126 + dp * 84;
    ctx.globalAlpha = dp > 0.86 ? (1 - dp) / 0.14 : 1;
    drawWaterDrop(ctx, 0, dropY, 16, WATER_LIGHT, WATER_DEEP);
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

function drawKidneyIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  flip: boolean,
  pulse: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(flip ? -scale : scale, scale);
  ctx.scale(pulse, pulse);
  ctx.beginPath();
  ctx.moveTo(0, -42);
  ctx.bezierCurveTo(44, -46, 52, 8, 26, 38);
  ctx.bezierCurveTo(6, 56, -24, 42, -20, 14);
  ctx.bezierCurveTo(-18, 2, -6, 6, -6, -4);
  ctx.bezierCurveTo(-6, -14, -22, -14, -20, -28);
  ctx.bezierCurveTo(-18, -42, -8, -42, 0, -42);
  ctx.closePath();
  ctx.fillStyle = KIDNEY_CORAL;
  ctx.fill();
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 5;
  ctx.stroke();

  // Soft highlight inside bean
  ctx.fillStyle = 'rgba(255,255,255,0.34)';
  ctx.beginPath();
  ctx.ellipse(18, -10, 9, 20, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Compact top info cards positioned strictly above y = 554 (170px+ clear above characters).
 * Back-to-front pop-in over the first 0.46s of each scene, then strictly fixed at scale = 1.0,
 * with lively inner animations and exact speech-synced checklist reveals in W5_CLINICAL.
 */
function drawCard(
  ctx: CanvasRenderingContext2D,
  sceneId: CatWaterAgeSceneId,
  t: number,
  style: TextStyleSettings,
  localTime: number
) {
  const x = 82;
  const w = 916;
  const y = 186;
  const cardH =
    sceneId === 'W1_HOOK'
      ? 234
      : sceneId === 'W2_WARNING'
        ? 222
        : sceneId === 'W3_AGE_CHANGE'
          ? 324
          : sceneId === 'W4_KIDNEY'
            ? 338
            : sceneId === 'W5_CLINICAL'
              ? 316
              : sceneId === 'W6_QUESTION'
                ? 304
                : 274;

  // Back-to-front zoom entrance animation over first 0.46s, then fixed at 1.0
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

  if (sceneId === 'W1_HOOK') {
    drawWhiteCard(ctx, x, y, w, cardH, WATER_BLUE);
    drawDarkBanner(ctx, x + 22, y + 18, w - 44, 66, 'DAHA MI ÇOK SU İÇİYOR?', style, C.teal);

    // Animated diagonal sheen sweep inside header banner
    ctx.save();
    rr(ctx, x + 22, y + 18, w - 44, 66, 16);
    ctx.clip();
    const sheenX = x + ((t * 280) % (w + 180)) - 140;
    const grad = ctx.createLinearGradient(sheenX, 0, sheenX + 110, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.28)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(sheenX, y + 18, 110, 66);
    ctx.restore();

    // Animated pulsing water droplets flanking center message
    [x + 112, x + w - 112].forEach((dx, i) => {
      const bob = Math.sin(t * 5.2 + i * Math.PI) * 5;
      drawWaterDrop(ctx, dx, y + 138 + bob, 24, WATER_BLUE, C.ink);
    });

    ctx.fillStyle = C.ink;
    ctx.font = formatCanvasFont(style, 900, 36);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Eskisine göre artış var mı?', 540, y + 128);

    // Soft pulsing alert pill
    const pillScale = 1 + 0.03 * Math.sin(t * 5.6);
    ctx.save();
    ctx.translate(540, y + 184);
    ctx.scale(pillScale, pillScale);
    ctx.fillStyle = '#E0F2FE';
    ctx.strokeStyle = WATER_BLUE;
    ctx.lineWidth = 3.5;
    rr(ctx, -250, -24, 500, 48, 24);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = WATER_DEEP;
    ctx.font = formatCanvasFont(style, 800, 26);
    ctx.fillText('Yaşla su dengesi nasıl değişir?', 0, 1);
    ctx.restore();
  } else if (sceneId === 'W2_WARNING') {
    drawWhiteCard(ctx, x, y, w, cardH, C.red);

    const ringPhase = (t * 1.45) % 1;
    ctx.save();
    ctx.translate(540, y + 54);
    ctx.strokeStyle = `rgba(220, 38, 38, ${(1 - ringPhase) * 0.65})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 24 + ringPhase * 34, 0, Math.PI * 2);
    ctx.stroke();
    const triPulse = 1 + 0.12 * Math.sin(t * 7.8);
    ctx.rotate(Math.sin(t * 9.5) * 0.07);
    ctx.scale(triPulse, triPulse);
    drawWarningTriangle(ctx, 0, 0, 56);
    ctx.restore();

    const titleScale = 1 + 0.032 * Math.sin(t * 6.4);
    ctx.save();
    ctx.translate(540, y + 126);
    ctx.scale(titleScale, titleScale);
    ctx.fillStyle = C.red;
    ctx.font = formatCanvasFont(style, 900, 52);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('AMAN DİKKAT!', 0, 0);
    ctx.restore();

    ctx.fillStyle = '#334155';
    ctx.font = formatCanvasFont(style, 800, 29);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Bunu sadece yaşlılık sanmayın!', 540, y + 178);
  } else if (sceneId === 'W3_AGE_CHANGE') {
    drawWhiteCard(ctx, x, y, w, cardH, C.teal);
    drawDarkBanner(ctx, x + 22, y + 18, w - 44, 58, 'YAŞLA SU TÜKETİMİ', style, C.ink);

    // 3 age stages appearing cleanly left-to-right
    const stages = [
      { label: 'Yavru', note: 'Büyüme dönemi', dropSize: 22, color: WATER_LIGHT, appearAt: 0.45 },
      { label: 'Yetişkin', note: 'Dengeli ihtiyaç', dropSize: 30, color: WATER_BLUE, appearAt: 1.15 },
      { label: 'Yaşlı', note: 'Yakın takip şart', dropSize: 38, color: WATER_DEEP, appearAt: 1.85 },
    ];

    const colW = 258;
    const gap = 28;
    const startX = x + (w - (colW * 3 + gap * 2)) / 2;

    stages.forEach((st, idx) => {
      if (localTime < st.appearAt) return;
      const se = Math.min(1, (localTime - st.appearAt) / 0.3);
      const sEase = 1 + 2.4 * Math.pow(se - 1, 3) + 1.4 * Math.pow(se - 1, 2);
      const cx = startX + idx * (colW + gap) + colW / 2;
      const cy = y + 172;
      const isActive = idx === 2 ? localTime >= 1.85 : localTime >= st.appearAt && localTime < (stages[idx + 1]?.appearAt ?? 99);

      ctx.save();
      ctx.globalAlpha = Math.min(1, se / 0.45);
      ctx.translate(cx, cy);
      ctx.scale(0.84 + 0.16 * sEase, 0.84 + 0.16 * sEase);

      ctx.fillStyle = isActive ? '#E0F2FE' : '#F8FAFC';
      ctx.strokeStyle = isActive ? WATER_BLUE : '#CBD5E1';
      ctx.lineWidth = isActive ? 4.5 : 3;
      rr(ctx, -colW / 2, -80, colW, 160, 20);
      ctx.fill();
      ctx.stroke();

      const bob = Math.sin(t * 4.5 + idx * 1.4) * 3.5;
      drawWaterDrop(ctx, 0, -34 + bob, st.dropSize * 0.9, st.color, C.ink);

      ctx.fillStyle = C.ink;
      ctx.font = formatCanvasFont(style, 900, 28);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(st.label, 0, 20);

      ctx.fillStyle = '#475569';
      ctx.font = formatCanvasFont(style, 700, 19);
      ctx.fillText(st.note, 0, 52);
      ctx.restore();
    });

    ctx.fillStyle = '#334155';
    ctx.font = formatCanvasFont(style, 700, 25);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Alışkanlıklar zamanla değişebilir', 540, y + 290);
  } else if (sceneId === 'W4_KIDNEY') {
    drawWhiteCard(ctx, x, y, w, cardH, C.red);
    drawDarkBanner(ctx, x + 22, y + 18, w - 44, 58, 'BÖBREK SAĞLIĞI UYARISI', style, KIDNEY_DARK);

    // Light clinical diagram box
    ctx.fillStyle = '#FFF5F6';
    ctx.strokeStyle = '#FECDD3';
    ctx.lineWidth = 4;
    rr(ctx, x + 36, y + 92, w - 72, 180, 18);
    ctx.fill();
    ctx.stroke();

    // Animated kidney pair on left
    const kPulse = 1 + 0.045 * Math.sin(t * 4.2);
    drawKidneyIcon(ctx, 252, y + 182, 0.92, false, kPulse);
    drawKidneyIcon(ctx, 356, y + 182, 0.92, true, kPulse);

    // Flowing water droplets moving from right into kidneys
    for (let i = 0; i < 3; i++) {
      const fp = (t * 0.85 + i / 3) % 1;
      const dx = 492 - fp * 96;
      const dy = y + 182 + Math.sin(fp * Math.PI * 2) * 10;
      ctx.globalAlpha = Math.sin(fp * Math.PI);
      drawWaterDrop(ctx, dx, dy, 14, WATER_BLUE, C.ink);
    }
    ctx.globalAlpha = 1;

    // Animated warning badge on right side of diagram
    const badgeScale = 1 + 0.03 * Math.sin(t * 6.0);
    ctx.save();
    ctx.translate(716, y + 182);
    ctx.scale(badgeScale, badgeScale);
    ctx.fillStyle = '#FEF2F2';
    ctx.strokeStyle = C.red;
    ctx.lineWidth = 4;
    rr(ctx, -186, -62, 372, 124, 18);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.red;
    ctx.font = formatCanvasFont(style, 900, 27);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('YAŞLI KEDİLERDE', 0, -24);
    ctx.fillStyle = C.ink;
    ctx.font = formatCanvasFont(style, 800, 24);
    ctx.fillText('Fazla su içmek', 0, 8);
    ctx.fillText('böbrek habercisi olabilir', 0, 36);
    ctx.restore();

    ctx.fillStyle = '#334155';
    ctx.font = formatCanvasFont(style, 800, 25);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Erken fark etmek yaşam kalitesini korur', 540, y + 304);
  } else if (sceneId === 'W5_CLINICAL') {
    // Exact speech-synced timestamps (localTime relative to W5_CLINICAL start at 15.53s)
    // "Üstelik [0.70s] sık sık tuvalete gidiyor, [2.07s] kilo veriyor [2.77s] ya da
    //  [3.07s] halsiz görünüyorsa, [4.43s] hiç vakit kaybetmeden veterinere danışın."
    const clinicalItems = [
      { label: 'Sık sık tuvalete gitme', appearAt: 0.65 },
      { label: 'Kilo kaybı', appearAt: 2.02 },
      { label: 'Halsiz görünüm', appearAt: 3.05 },
    ];
    const ctaStart = 4.4;
    const isCtaPhase = localTime >= ctaStart;
    const rowH = 68;
    const h = 92 + clinicalItems.length * rowH + 20; // 316px -> bottom = 502px
    drawWhiteCard(ctx, x, y, w, h, C.red);

    // Top banner gently pulses with sheen sweep when narrator says "hiç vakit kaybetmeden veterinere danışın"
    ctx.save();
    if (isCtaPhase) {
      const bScale = 1 + 0.025 * Math.sin((localTime - ctaStart) * 9.5);
      ctx.translate(x + w / 2, y + 47);
      ctx.scale(bScale, bScale);
      ctx.translate(-(x + w / 2), -(y + 47));
    }
    drawDarkBanner(ctx, x + 20, y + 16, w - 40, 62, 'VETERİNERE DANIŞIN!', style, C.red);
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

      const ry = y + 92 + idx * rowH;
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
      ctx.font = formatCanvasFont(style, isCurrent ? 900 : 800, 34);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(entry.label, x + 122, ry + rowH / 2 + 1);
      ctx.restore();
    });
  } else if (sceneId === 'W6_QUESTION') {
    drawWhiteCard(ctx, x, y, w, cardH, C.teal);
    drawDarkBanner(ctx, x + 22, y + 18, w - 44, 58, 'YORUMLARDA BULUŞALIM!', style, C.teal);

    // Synced question bubbles (localTime relative to 22.30s)
    // "Peki sizin minik dostunuz kaç yaşında? [2.7s] Suyu çok mu içiyor, [4.2s] yoksa su kabına pek uğramıyor mu? [6.1s] Yorumlarda buluşalım."
    ctx.fillStyle = C.ink;
    ctx.font = formatCanvasFont(style, 900, 34);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Minik dostunuz kaç yaşında?', 540, y + 114);

    const optLeftActive = localTime >= 2.75 && localTime < 4.2;
    const optRightActive = localTime >= 4.2 && localTime < 6.0;

    // Two side-by-side choice pills
    [
      { cx: 312, label: 'Çok su içiyor', active: optLeftActive, color: WATER_BLUE },
      { cx: 768, label: 'Az su içiyor', active: optRightActive, color: C.gold },
    ].forEach((opt) => {
      const sc = opt.active ? 1.04 + 0.025 * Math.sin(t * 7.5) : 1;
      ctx.save();
      ctx.translate(opt.cx, y + 184);
      ctx.scale(sc, sc);
      ctx.fillStyle = opt.active ? '#E0F2FE' : '#F8FAFC';
      ctx.strokeStyle = opt.active ? opt.color : '#CBD5E1';
      ctx.lineWidth = opt.active ? 5 : 3.5;
      rr(ctx, -188, -32, 376, 64, 32);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = C.ink;
      ctx.font = formatCanvasFont(style, 800, 29);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(opt.label, 0, 1);
      ctx.restore();
    });

    // Bottom comment CTA pill
    const ctaOn = localTime >= 6.0;
    const ctaScale = ctaOn ? 1 + 0.04 * Math.sin(t * 6.8) : 1;
    ctx.save();
    ctx.translate(540, y + 258);
    ctx.scale(ctaScale, ctaScale);
    ctx.fillStyle = ctaOn ? C.teal : '#E6F4F1';
    rr(ctx, -200, -24, 400, 48, 24);
    ctx.fill();
    ctx.fillStyle = ctaOn ? C.white : C.teal;
    ctx.font = formatCanvasFont(style, 900, 26);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Yaşını yoruma yazın!', 0, 1);
    ctx.restore();
  } else {
    // W7_SHARE_CTA
    drawWhiteCard(ctx, x, y, w, cardH, C.teal);
    drawDarkBanner(ctx, x + 22, y + 18, w - 44, 58, 'PAYLAŞ & TAKİP ET', style, C.teal);

    ctx.fillStyle = C.ink;
    ctx.font = formatCanvasFont(style, 800, 30);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Kedisi olan arkadaşlarınızla paylaşın,', 540, y + 114);
    ctx.fillText("Vet Not'u takip etmeyi unutmayın!", 540, y + 152);

    const pulse = 1 + 0.04 * Math.sin(t * 6.2);
    ctx.save();
    ctx.translate(540, y + 216);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = C.teal;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 4.5;
    rr(ctx, -222, -32, 444, 64, 32);
    ctx.fill();
    ctx.stroke();

    // Animated paper plane icon
    const nudge = Math.sin(t * 6.0) * 4.5;
    ctx.save();
    ctx.translate(-156 + nudge, -nudge * 0.35);
    ctx.fillStyle = C.white;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-14, -13);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-14, 13);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = C.white;
    ctx.font = formatCanvasFont(style, 900, 30);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAYLAŞ & TAKİP ET', 18, 1);
    ctx.restore();
  }

  ctx.restore();
}

export function renderCatWaterAgeScene(
  ctx: CanvasRenderingContext2D,
  sceneId: CatWaterAgeSceneId,
  progress: number,
  t: number,
  style: TextStyleSettings,
  _timingCtx?: SceneTimingContext
): void {
  const isClinic = sceneId === 'W4_KIDNEY' || sceneId === 'W5_CLINICAL';
  drawSharedBackdrop(ctx, isClinic, sceneId === 'W5_CLINICAL', t);

  const activePet = getActivePetCharacter();
  const activeHuman = getActiveHumanCharacter();

  const drawPet = (
    px: number,
    py: number,
    pscale: number,
    expr: 'worried' | 'discomfort' | 'happyClosed'
  ) => {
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

  // Characters grounded strictly below y = 732 (178px+ clear below tallest info card)
  if (sceneId === 'W1_HOOK' || sceneId === 'W2_WARNING') {
    const humanRole: SceneHumanCharacterId = activeHuman ?? 'VETNOT_OWNER_MALE_01';
    drawPet(336, 1322, 1.32, sceneId === 'W1_HOOK' ? 'worried' : 'discomfort');
    drawWaterBowl(ctx, 560, 1326, t, true);
    drawHuman(ctx, 822, 1326, 1.12, t, humanRole, sceneId === 'W1_HOOK' ? 'shock' : 'warn');
  } else if (sceneId === 'W3_AGE_CHANGE') {
    const humanRole: SceneHumanCharacterId = activeHuman ?? 'VETNOT_OWNER_MALE_01';
    drawPet(336, 1322, 1.32, 'worried');
    drawWaterBowl(ctx, 560, 1326, t, false);
    drawHuman(ctx, 822, 1326, 1.12, t, humanRole, 'examine');
  } else if (sceneId === 'W4_KIDNEY') {
    const humanRole: SceneHumanCharacterId = activeHuman ?? 'VETNOT_VET_FEMALE_01';
    drawPet(385, 1322, 1.34, 'worried');
    drawHuman(ctx, 816, 1326, 1.12, t, humanRole, 'examine');
  } else if (sceneId === 'W5_CLINICAL') {
    const humanRole: SceneHumanCharacterId = activeHuman ?? 'VETNOT_VET_FEMALE_01';
    drawPet(385, 1322, 1.34, 'discomfort');
    drawHuman(ctx, 816, 1326, 1.12, t, humanRole, 'urgentCheck');
  } else if (sceneId === 'W6_QUESTION') {
    const humanRole: SceneHumanCharacterId = activeHuman ?? 'VETNOT_OWNER_MALE_01';
    drawPet(336, 1322, 1.32, 'happyClosed');
    drawWaterBowl(ctx, 560, 1326, t, false);
    drawHuman(ctx, 822, 1326, 1.12, t, humanRole, 'wave');
  } else {
    const humanRole: SceneHumanCharacterId = activeHuman ?? 'VETNOT_OWNER_MALE_01';
    drawPet(385, 1322, 1.36, 'happyClosed');
    drawHuman(ctx, 816, 1326, 1.12, t, humanRole, 'wave');
  }

  const fallbackDur =
    sceneId === 'W5_CLINICAL'
      ? 6.77
      : sceneId === 'W6_QUESTION'
        ? 7.54
        : sceneId === 'W7_SHARE_CTA'
          ? 6.68
          : 4.0;
  const localTime = _timingCtx?.localTime ?? progress * fallbackDur;
  drawCard(ctx, sceneId, t, style, localTime);
}
