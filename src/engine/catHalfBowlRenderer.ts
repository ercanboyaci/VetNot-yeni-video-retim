import type {
  CatHalfBowlSceneId,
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

export const CAT_HALF_BOWL_SCENE_IDS: readonly CatHalfBowlSceneId[] = [
  'B1_HOOK',
  'B2_MYTH',
  'B3_WHISKERS',
  'B4_CENTER',
  'B5_SOLUTION',
  'B6_CLINICAL',
  'B7_COMMENT_CTA',
];

export const CAT_HALF_BOWL_BOTTOM_CALLOUTS: Partial<
  Record<
    CatHalfBowlSceneId,
    { line1: string; highlight: string; variant: 'warning' | 'info' | 'safe' }
  >
> = {
  B1_HOOK: { line1: 'Mamanın ortasını yiyip', highlight: 'kenarları mı bırakıyor?', variant: 'info' },
  B2_MYTH: { line1: 'Hemen şımarıklık sanmayın', highlight: 'sorun kapta olabilir', variant: 'warning' },
  B3_WHISKERS: { line1: 'Dar ve derin kaplar', highlight: 'bıyıkları rahatsız eder', variant: 'info' },
  B4_CENTER: { line1: 'Bu yüzden sadece', highlight: 'ortadaki mamayı yer', variant: 'info' },
  B5_SOLUTION: { line1: 'Çözüm çok basit', highlight: 'geniş ve sığ tabak', variant: 'safe' },
  B6_CLINICAL: { line1: 'Bu belirtilerde', highlight: 'mutlaka veterinere danışın', variant: 'warning' },
  B7_COMMENT_CTA: { line1: 'Sizin kediniz de bırakıyor mu?', highlight: 'Yorumlarda buluşalım', variant: 'safe' },
};

export function isCatHalfBowlScene(sceneId: SceneId): sceneId is CatHalfBowlSceneId {
  return (CAT_HALF_BOWL_SCENE_IDS as readonly string[]).includes(sceneId);
}

const KIBBLE = '#854D0E';
const KIBBLE_DARK = '#5C3307';
const KIBBLE_HI = '#B45309';
const BOWL_CORAL = '#EA580C';
const SAFE_GREEN = '#15803D';

function drawKibbleDot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.fillStyle = KIBBLE;
  ctx.strokeStyle = KIBBLE_DARK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(x, y, r * 1.15, r * 0.85, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = KIBBLE_HI;
  ctx.beginPath();
  ctx.arc(x - r * 0.28, y - r * 0.2, r * 0.25, 0, Math.PI * 2);
  ctx.fill();
}

/** Floor food bowl prop: deep half-eaten bowl vs wide shallow ceramic plate */
function drawFoodProp(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  mode: 'deepHalfEaten' | 'widePlate'
) {
  ctx.save();
  ctx.translate(cx, cy);

  if (mode === 'deepHalfEaten') {
    // Shadow
    ctx.fillStyle = 'rgba(11, 47, 58, 0.16)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 92, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tall narrow deep bowl body
    ctx.fillStyle = BOWL_CORAL;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 5.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-78, -66);
    ctx.lineTo(-68, 6);
    ctx.quadraticCurveTo(0, 22, 68, 6);
    ctx.lineTo(78, -66);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Highlight stripe on bowl front
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(-54, -56);
    ctx.lineTo(-42, -56);
    ctx.lineTo(-36, -4);
    ctx.lineTo(-48, -4);
    ctx.closePath();
    ctx.fill();

    // Bowl rim
    ctx.fillStyle = '#FFF7ED';
    ctx.beginPath();
    ctx.ellipse(0, -66, 78, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner bare bottom circle (center eaten!)
    ctx.fillStyle = '#E5E7EB';
    ctx.beginPath();
    ctx.ellipse(0, -65, 62, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    // Kibble ONLY left around the outer edge
    const edgeCoords: Array<[number, number]> = [
      [-48, -66], [-38, -73], [-24, -76], [24, -76], [38, -73], [48, -66],
      [-40, -58], [-24, -55], [24, -55], [40, -58],
    ];
    edgeCoords.forEach(([kx, ky]) => drawKibbleDot(ctx, kx, ky, 6.5));
  } else {
    // Wide shallow plate — comfortable for whiskers!
    ctx.fillStyle = 'rgba(11, 47, 58, 0.14)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 126, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = C.teal;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 118, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F0FDFA';
    ctx.beginPath();
    ctx.ellipse(0, -8, 116, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Even spread of kibble across shallow surface
    const plateCoords: Array<[number, number]> = [
      [-62, -10], [-36, -15], [-10, -8], [16, -14], [44, -10], [66, -6],
      [-46, -2], [-18, -1], [8, -2], [32, -3], [0, -16],
    ];
    plateCoords.forEach(([kx, ky]) => drawKibbleDot(ctx, kx, ky, 6.8));
  }

  ctx.restore();
}

/** Mini top-down food bowl diagram used in hook & center cards */
function drawTopDownHalfBowl(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  t: number
) {
  ctx.save();
  ctx.translate(cx, cy);

  // Outer rim
  ctx.fillStyle = '#FFF7ED';
  ctx.strokeStyle = BOWL_CORAL;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner empty center circle with gentle pulsing ring
  const pulse = 1 + 0.05 * Math.sin(t * 5.2);
  ctx.fillStyle = '#F1F5F9';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(220,38,38,0.65)';
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.44 * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Remaining ring of kibble around the edge
  const count = 14;
  for (let i = 0; i < count; i++) {
    const a = (i * Math.PI * 2) / count + 0.12;
    drawKibbleDot(ctx, Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, r * 0.12);
  }

  ctx.restore();
}

function drawCard(
  ctx: CanvasRenderingContext2D,
  sceneId: CatHalfBowlSceneId,
  t: number,
  style: TextStyleSettings,
  localTime: number
) {
  const x = 82;
  const w = 916;
  const y = 186;
  const cardH =
    sceneId === 'B1_HOOK'
      ? 234
      : sceneId === 'B2_MYTH'
        ? 222
        : sceneId === 'B3_WHISKERS'
          ? 344
          : sceneId === 'B4_CENTER'
            ? 326
            : sceneId === 'B5_SOLUTION'
              ? 304
              : sceneId === 'B6_CLINICAL'
                ? 368
                : 274;

  // Back-to-front zoom entrance animation over first 0.46s, then strictly fixed at scale = 1.0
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

  if (sceneId === 'B1_HOOK') {
    drawWhiteCard(ctx, x, y, w, cardH, BOWL_CORAL);
    drawDarkBanner(ctx, x + 22, y + 18, w - 44, 66, 'KENARLAR KALIYOR MU?', style, BOWL_CORAL);

    // Subtle banner sheen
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

    drawTopDownHalfBowl(ctx, x + 118, y + 152, 48, t);

    ctx.fillStyle = C.ink;
    ctx.font = formatCanvasFont(style, 900, 35);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Mamasının ortasını yiyip', 584, y + 128);
    ctx.fillStyle = BOWL_CORAL;
    ctx.font = formatCanvasFont(style, 900, 34);
    ctx.fillText('yarısını kapta mı bırakıyor?', 584, y + 174);
  } else if (sceneId === 'B2_MYTH') {
    drawWhiteCard(ctx, x, y, w, cardH, C.red);

    // Crossed-out myth pill
    ctx.save();
    ctx.translate(540, y + 60);
    ctx.fillStyle = '#FEF2F2';
    ctx.strokeStyle = C.red;
    ctx.lineWidth = 4;
    rr(ctx, -184, -28, 368, 56, 28);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#991B1B';
    ctx.font = formatCanvasFont(style, 800, 30);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Şımarıklık mı?', 0, 1);

    // Animated diagonal red strike line
    const sp = Math.min(1, Math.max(0, (localTime - 0.35) / 0.35));
    if (sp > 0) {
      ctx.strokeStyle = C.red;
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-142, 12);
      ctx.lineTo(-142 + 284 * sp, 12 - 24 * sp);
      ctx.stroke();
    }
    ctx.restore();

    const titleScale = 1 + 0.03 * Math.sin(t * 6.0);
    ctx.save();
    ctx.translate(540, y + 130);
    ctx.scale(titleScale, titleScale);
    ctx.fillStyle = C.teal;
    ctx.font = formatCanvasFont(style, 900, 44);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SORUN KAPTA OLABİLİR!', 0, 0);
    ctx.restore();

    ctx.fillStyle = '#334155';
    ctx.font = formatCanvasFont(style, 700, 26);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Mama seçtiği için değil, rahatsız olduğu için', 540, y + 180);
  } else if (sceneId === 'B3_WHISKERS') {
    drawWhiteCard(ctx, x, y, w, cardH, C.teal);
    drawDarkBanner(ctx, x + 22, y + 18, w - 44, 58, 'BIYIKLAR ÇOK HASSASTIR', style, C.ink);

    // Diagram box: cat muzzle & whiskers bumping narrow deep bowl walls!
    ctx.fillStyle = '#FFFBEB';
    ctx.strokeStyle = '#FCD34D';
    ctx.lineWidth = 4;
    rr(ctx, x + 36, y + 92, w - 72, 192, 18);
    ctx.fill();
    ctx.stroke();

    // Left narrow deep bowl cross-section
    ctx.save();
    ctx.translate(310, y + 190);

    // Steep bowl walls
    ctx.strokeStyle = BOWL_CORAL;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-104, -56);
    ctx.lineTo(-88, 62);
    ctx.lineTo(88, 62);
    ctx.lineTo(104, -56);
    ctx.stroke();

    // Cat head dipping slightly inside
    const dip = Math.sin(t * 3.8) * 5;
    ctx.save();
    ctx.translate(0, -10 + dip);
    ctx.fillStyle = C.catOrange;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Whiskers bending against walls
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 3.5;
    [-1, 1].forEach((side) => {
      [-12, 0, 12].forEach((wy) => {
        ctx.beginPath();
        ctx.moveTo(side * 24, wy + 8);
        ctx.quadraticCurveTo(side * 66, wy + 6, side * 90, wy - 8);
        ctx.stroke();
      });
    });
    // Pulsing red bump indicators on both walls
    const bump = 0.5 + 0.5 * Math.sin(t * 8.0);
    [-92, 92].forEach((bx) => {
      ctx.strokeStyle = `rgba(220, 38, 38, ${0.4 + 0.55 * bump})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(bx, 0, 12 + bump * 10, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.restore();

    // Kibble at bottom corners
    [-64, -46, 46, 64].forEach((kx) => drawKibbleDot(ctx, kx, 50, 6));
    ctx.restore();

    // Explanation callout right side
    ctx.save();
    ctx.translate(712, y + 188);
    ctx.fillStyle = '#FEF2F2';
    ctx.strokeStyle = C.red;
    ctx.lineWidth = 4;
    rr(ctx, -186, -64, 372, 128, 18);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.red;
    ctx.font = formatCanvasFont(style, 900, 27);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('DAR & DERİN KAP', 0, -24);
    ctx.fillStyle = C.ink;
    ctx.font = formatCanvasFont(style, 800, 24);
    ctx.fillText('Her lokmada bıyıklara', 0, 8);
    ctx.fillText('sürtünüp rahatsız eder', 0, 38);
    ctx.restore();

    ctx.fillStyle = '#334155';
    ctx.font = formatCanvasFont(style, 700, 25);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Bu durum bazı kedilerde yemek isteğini azaltır', 540, y + 312);
  } else if (sceneId === 'B4_CENTER') {
    drawWhiteCard(ctx, x, y, w, cardH, BOWL_CORAL);
    drawDarkBanner(ctx, x + 22, y + 18, w - 44, 58, 'NEDEN ORTADAKİ MAMA?', style, BOWL_CORAL);

    drawTopDownHalfBowl(ctx, 294, y + 182, 82, t);

    // Clear legend bullets on right
    const legendItems = [
      { color: SAFE_GREEN, title: 'Orta kısım: Yendi', desc: 'Bıyıklar duvara değmez' },
      { color: C.red, title: 'Kenar kısım: Bırakıldı', desc: 'Bıyıklar kaba sürtünür' },
    ];
    legendItems.forEach((it, idx) => {
      const ly = y + 144 + idx * 80;
      const isHi = idx === (Math.floor(localTime / 2.0) % 2);
      ctx.save();
      ctx.fillStyle = isHi ? '#FFF7ED' : '#F8FAFC';
      ctx.strokeStyle = isHi ? it.color : '#CBD5E1';
      ctx.lineWidth = isHi ? 4 : 3;
      rr(ctx, 430, ly - 34, 420, 68, 16);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = it.color;
      ctx.beginPath();
      ctx.arc(466, ly, 12, 0, Math.PI * 2);
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = C.ink;
      ctx.font = formatCanvasFont(style, 900, 25);
      ctx.fillText(it.title, 492, ly - 12);
      ctx.fillStyle = '#475569';
      ctx.font = formatCanvasFont(style, 700, 20);
      ctx.fillText(it.desc, 492, ly + 15);
      ctx.restore();
    });

    ctx.fillStyle = '#334155';
    ctx.font = formatCanvasFont(style, 700, 24);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Çözüm genellikle sadece kabı değiştirmektir', 540, y + 294);
  } else if (sceneId === 'B5_SOLUTION') {
    drawWhiteCard(ctx, x, y, w, cardH, SAFE_GREEN);
    drawDarkBanner(ctx, x + 22, y + 18, w - 44, 58, 'KOLAY ÇÖZÜM: GENİŞ TABAK', style, SAFE_GREEN);

    // Side-by-side comparison cards with generous center arrow gap
    const leftX = 294;
    const rightX = 786;
    const cy = y + 178;

    // Bad bowl
    ctx.save();
    ctx.translate(leftX, cy);
    ctx.fillStyle = '#FEF2F2';
    ctx.strokeStyle = C.red;
    ctx.lineWidth = 4;
    rr(ctx, -172, -74, 344, 148, 20);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.red;
    ctx.font = formatCanvasFont(style, 900, 27);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✗ Dar & Derin Kap', 0, -28);
    ctx.fillStyle = C.ink;
    ctx.font = formatCanvasFont(style, 700, 21);
    ctx.fillText('Bıyıklara sürtünür', 0, 12);
    ctx.fillText('Kenarlar dolu kalır', 0, 40);
    ctx.restore();

    // Animated green winner plate
    const goodScale = 1.02 + 0.025 * Math.sin(t * 5.8);
    ctx.save();
    ctx.translate(rightX, cy);
    ctx.scale(goodScale, goodScale);
    ctx.fillStyle = '#ECFDF5';
    ctx.strokeStyle = SAFE_GREEN;
    ctx.lineWidth = 5;
    rr(ctx, -172, -74, 344, 148, 20);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = SAFE_GREEN;
    ctx.font = formatCanvasFont(style, 900, 27);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✓ Geniş & Sığ Tabak', 0, -28);
    ctx.fillStyle = C.ink;
    ctx.font = formatCanvasFont(style, 700, 21);
    ctx.fillText('Bıyıklar rahat eder', 0, 12);
    ctx.fillText('İştahı hemen açılır', 0, 40);
    ctx.restore();

    // Animated arrow centered cleanly in the 148px gap
    ctx.fillStyle = SAFE_GREEN;
    ctx.font = formatCanvasFont(style, 900, 52);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('→', 540 + Math.sin(t * 6.5) * 5, cy);

    ctx.fillStyle = '#334155';
    ctx.font = formatCanvasFont(style, 700, 24);
    ctx.fillText('Bir deneyin, farkı hemen göreceksiniz!', 540, y + 276);
  } else if (sceneId === 'B6_CLINICAL') {
    // Exact speech-synced timestamps (localTime relative to B6_CLINICAL start at 22.53s)
    // "Ama dikkat! [1.30s] Kediniz [1.70s] hiç yemek yemiyorsa, [3.23s] kilo kaybediyorsa,
    //  [4.55s] ağzından salya akıyorsa [6.30s] veya [6.56s] halsiz görünüyorsa, [7.94s] mutlaka veterinere danışın."
    const clinicalItems = [
      { label: 'Hiç yemek yememe', appearAt: 1.65 },
      { label: 'Kilo kaybı', appearAt: 3.18 },
      { label: 'Ağızdan salya akması', appearAt: 4.5 },
      { label: 'Halsiz görünüm', appearAt: 6.52 },
    ];
    const ctaStart = 7.88;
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
      ctx.font = formatCanvasFont(style, isCurrent ? 900 : 800, 32);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(entry.label, x + 122, ry + rowH / 2 + 1);

      ctx.restore();
    });
  } else {
    // B7_COMMENT_CTA
    drawWhiteCard(ctx, x, y, w, cardH, C.teal);
    drawDarkBanner(ctx, x + 22, y + 18, w - 44, 58, 'YORUMLARDA BULUŞALIM!', style, C.teal);

    ctx.fillStyle = C.ink;
    ctx.font = formatCanvasFont(style, 800, 31);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Sizin kediniz de mamanın', 540, y + 114);
    ctx.fillText('kenarlarını bırakıyor mu?', 540, y + 154);

    const pulse = 1 + 0.04 * Math.sin(t * 6.2);
    ctx.save();
    ctx.translate(540, y + 216);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = C.teal;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 4.5;
    rr(ctx, -214, -30, 428, 60, 30);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = C.white;
    ctx.font = formatCanvasFont(style, 900, 29);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Yoruma yazın!', 0, 1);
    ctx.restore();
  }

  ctx.restore();
}

export function renderCatHalfBowlScene(
  ctx: CanvasRenderingContext2D,
  sceneId: CatHalfBowlSceneId,
  progress: number,
  t: number,
  style: TextStyleSettings,
  _timingCtx?: SceneTimingContext
): void {
  const isClinic = sceneId === 'B6_CLINICAL';
  drawSharedBackdrop(ctx, isClinic, sceneId === 'B6_CLINICAL', t);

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

  if (sceneId === 'B1_HOOK' || sceneId === 'B2_MYTH') {
    const humanRole: SceneHumanCharacterId = activeHuman ?? 'VETNOT_OWNER_MALE_01';
    drawPet(320, 1322, 1.32, sceneId === 'B1_HOOK' ? 'worried' : 'discomfort');
    drawFoodProp(ctx, 560, 1326, 'deepHalfEaten');
    drawHuman(ctx, 826, 1326, 1.12, t, humanRole, sceneId === 'B1_HOOK' ? 'shock' : 'warn');
  } else if (sceneId === 'B3_WHISKERS' || sceneId === 'B4_CENTER') {
    const humanRole: SceneHumanCharacterId = activeHuman ?? 'VETNOT_OWNER_MALE_01';
    drawPet(320, 1322, 1.32, sceneId === 'B3_WHISKERS' ? 'discomfort' : 'worried');
    drawFoodProp(ctx, 560, 1326, 'deepHalfEaten');
    drawHuman(ctx, 826, 1326, 1.12, t, humanRole, 'examine');
  } else if (sceneId === 'B5_SOLUTION') {
    const humanRole: SceneHumanCharacterId = activeHuman ?? 'VETNOT_OWNER_MALE_01';
    drawPet(320, 1322, 1.32, 'happyClosed');
    drawFoodProp(ctx, 560, 1326, 'widePlate');
    drawHuman(ctx, 826, 1326, 1.12, t, humanRole, 'wave');
  } else if (sceneId === 'B6_CLINICAL') {
    const humanRole: SceneHumanCharacterId = activeHuman ?? 'VETNOT_VET_FEMALE_01';
    drawPet(385, 1322, 1.34, 'discomfort');
    drawHuman(ctx, 816, 1326, 1.12, t, humanRole, 'urgentCheck');
  } else {
    const humanRole: SceneHumanCharacterId = activeHuman ?? 'VETNOT_OWNER_MALE_01';
    drawPet(320, 1322, 1.32, 'happyClosed');
    drawFoodProp(ctx, 560, 1326, 'widePlate');
    drawHuman(ctx, 826, 1326, 1.12, t, humanRole, 'wave');
  }

  const fallbackDur =
    sceneId === 'B6_CLINICAL'
      ? 9.74
      : sceneId === 'B3_WHISKERS'
        ? 6.16
        : 4.5;
  const localTime = _timingCtx?.localTime ?? progress * fallbackDur;
  drawCard(ctx, sceneId, t, style, localTime);
}
