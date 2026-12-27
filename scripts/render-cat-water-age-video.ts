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
import { renderCatWaterAgeScene } from '../src/engine/catWaterAgeRenderer';
import { C, rr } from '../src/engine/catUrinaryAlertRenderer';
import type { FoleyTimelineEvent } from '../src/engine/masterTimelineEngine';
import {
  CAT_WATER_AGE_AUDIO_DURATION,
  CAT_WATER_AGE_PHRASE_CUES,
} from '../src/engine/timelineData';
import {
  DEFAULT_TEXT_STYLE,
  type CatWaterAgeSceneId,
  type FoleyCategory,
  type MusicAtmosphere,
  type PhraseCue,
} from '../src/engine/types';

/**
 * Vet Not — Video #31:
 * "Kedilerde Su Tüketimi Yaşla Birlikte Nasıl Değişir?"
 * Reuses renderCatWaterAgeScene() directly for 100% parity with live studio preview.
 * Untouched ElevenLabs Zuhal MP3 (36.519125s, 1.0x speed, 1096 frames @ 30fps).
 */

const W = 1080;
const H = 1920;
const FPS = 30;
const DURATION = CAT_WATER_AGE_AUDIO_DURATION;
const TOTAL_FRAMES = Math.round(DURATION * FPS); // 1096 frames
const AUDIO_PATH = resolve(
  'public/assets/aistudio/ElevenLabs_2026-12-24T07_34_46_Zuhal_-_Turkish_Narrator_pvc_s50_sim75_v4_3ae57bfb.mp3'
);
const SLUG = 'vet-not-kedilerde-su-tuketimi-yasla-nasil-degisir_v36';

// Register NotoSans-Bold under studio font aliases so formatCanvasFont renders crisp Turkish glyphs headlessly
const boldFontPath = existsSync('/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf')
  ? '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf'
  : '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';
for (const alias of ['VetNotSans', 'Fredoka', 'Nunito', 'Poppins', 'Montserrat', 'Quicksand', 'DejaVu Sans']) {
  if (existsSync(boldFontPath)) GlobalFonts.registerFromPath(boldFontPath, alias);
}

const FONT = '"VetNotSans", "DejaVu Sans", sans-serif';
const CUES = CAT_WATER_AGE_PHRASE_CUES;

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

function drawKaraokeSubtitle(ctx: CanvasRenderingContext2D, cue: PhraseCue, t: number) {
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

  const maxSubtitleW = 860;
  let fontSize = 64;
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
    ctx.strokeStyle = '#14181F';
    ctx.strokeText(formatted[idx], 0, 0);
    ctx.restore();

    ctx.fillStyle = isActive ? '#FACC15' : C.white;
    ctx.fillText(formatted[idx], 0, 0);
    ctx.restore();

    cx += widths[idx] + spaceW;
  });
  ctx.restore();
}

function renderFrame(ctx: CanvasRenderingContext2D, t: number) {
  const cue = CUES.find((c) => t >= c.start && t < c.end) ?? CUES[CUES.length - 1];
  const localTime = Math.max(0, t - cue.start);
  const cueDur = Math.max(0.5, cue.end - cue.start);
  const progress = Math.max(0, Math.min(1, localTime / cueDur));

  renderCatWaterAgeScene(
    ctx,
    cue.sceneId as CatWaterAgeSceneId,
    progress,
    t,
    DEFAULT_TEXT_STYLE,
    {
      sceneId: cue.sceneId,
      sceneIndex: cue.index,
      cueStart: cue.start,
      cueEnd: cue.end,
      sceneDuration: cueDur,
      globalTime: t,
      localTime,
      normalizedProgress: progress,
      frameIndex: Math.floor(t * FPS),
      fps: FPS,
      timingMode: 'v37_cue_relative',
      isFinalFrame: t >= DURATION - 1 / FPS,
    }
  );
  drawTopBrand(ctx);
  drawKaraokeSubtitle(ctx, cue, t);
}

function runFfmpegStderr(args: string[]): string {
  const res = spawnSync('ffmpeg', args, { encoding: 'utf8', maxBuffer: 12 * 1024 * 1024 });
  if (res.status !== 0) {
    throw new Error(`ffmpeg failed (${res.status}): ${(res.stderr || '').slice(-600)}`);
  }
  return res.stderr || '';
}

function measureRealEbur128(filePath: string) {
  const stderr = runFfmpegStderr([
    '-hide_banner', '-nostats', '-i', filePath,
    '-af', 'ebur128=peak=true', '-f', 'null', '-',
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

  // 1. Contact Sheet (12 key moments across all 7 scenes)
  const keyTimes = [0.9, 2.2, 4.2, 7.6, 9.2, 12.6, 16.5, 17.9, 19.0, 20.8, 26.8, 33.0];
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
  sctx.fillText('VET NOT · KEDİLERDE SU TÜKETİMİ YAŞLA NASIL DEĞİŞİR? (12 KARE)', pad, 50);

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
    sctx.fillText(`${t.toFixed(2)}s · ${cue.sceneId}`, x + 10, y + 22);
    sctx.drawImage(frameCanvas, x, y + labelH, thumbW, thumbH);
  }

  const sheetPath = join(publicDir, 'cat-water-age-contact-sheet.png');
  writeFileSync(sheetPath, sheet.toBuffer('image/png'));
  console.log(`✓ Saved ${sheetPath}`);

  // 2. Deterministic stereo music + Foley accompaniment (1.0x narration untouched!)
  const musicSegments: Array<{ startTime: number; endTime: number; atmosphere: MusicAtmosphere }> = [
    { startTime: 0.0, endTime: 6.51, atmosphere: 'clinical' },
    { startTime: 6.51, endTime: 10.19, atmosphere: 'scientific' },
    { startTime: 10.19, endTime: 22.3, atmosphere: 'clinical' },
    { startTime: 22.3, endTime: DURATION, atmosphere: 'warm' },
  ];

  // Exact measured speech intervals from ffmpeg silencedetect (-34dB)
  const speechIntervals: SpeechInterval[] = [
    { start: 0.0, end: 2.51, duration: 2.51 },
    { start: 2.86, end: 3.63, duration: 0.77 },
    { start: 3.92, end: 6.33, duration: 2.41 },
    { start: 6.7, end: 10.0, duration: 3.3 },
    { start: 10.38, end: 13.04, duration: 2.66 },
    { start: 13.29, end: 15.33, duration: 2.04 },
    { start: 15.72, end: 19.68, duration: 3.96 },
    { start: 19.96, end: 22.06, duration: 2.1 },
    { start: 22.55, end: 24.89, duration: 2.34 },
    { start: 25.29, end: 28.23, duration: 2.94 },
    { start: 28.62, end: 29.64, duration: 1.02 },
    { start: 30.03, end: 32.96, duration: 2.93 },
    { start: 33.22, end: 36.32, duration: 3.1 },
  ];

  const mkFoley = (
    id: string,
    sceneId: string,
    category: FoleyCategory,
    timeSec: number,
    durationSec: number,
    gain: number,
    reasonTr: string
  ): FoleyTimelineEvent => ({
    id,
    sceneId: sceneId as FoleyTimelineEvent['sceneId'],
    category,
    timeSec,
    durationSec,
    gain,
    reasonTr,
  });

  const foleyEvents: FoleyTimelineEvent[] = [
    mkFoley('wa-f1', 'W1_HOOK', 'softTransition', 0.08, 0.24, 0.22, 'Su kabı kanca girişi'),
    mkFoley('wa-f2', 'W2_WARNING', 'scientificAccent', 2.74, 0.3, 0.26, 'Aman dikkat uyarı vurgusu'),
    mkFoley('wa-f3', 'W3_AGE_CHANGE', 'whooshPop', 6.55, 0.24, 0.22, 'Yaş aşamaları geçişi'),
    mkFoley('wa-f4', 'W4_KIDNEY', 'scientificAccent', 10.24, 0.34, 0.25, 'Böbrek uyarısı vurgusu'),
    mkFoley('wa-f5', 'W5_CLINICAL', 'clinicAmbience', 15.58, 0.6, 0.2, 'Klinik sahne ambiyansı'),
    mkFoley('wa-f6', 'W6_QUESTION', 'softTransition', 22.34, 0.24, 0.22, 'Etkileşim sorusu'),
    mkFoley('wa-f7', 'W7_SHARE_CTA', 'softTransition', 29.88, 0.26, 0.22, 'Paylaşım kapanışı'),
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

  const tmpAccomp = join(tmpdir(), 'vetnot-wa-accomp.wav');
  const tmpPreNorm = join(tmpdir(), 'vetnot-wa-prenorm.wav');
  const tmpMaster = join(tmpdir(), 'vetnot-wa-master.wav');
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
      '-movflags', '+faststart',
      '-t', DURATION.toFixed(3),
      mp4Path,
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] }
  );

  const started = performance.now();
  for (let frame = 0; frame < TOTAL_FRAMES; frame++) {
    const t = Math.min(DURATION - 0.001, frame / FPS);
    renderFrame(fctx, t);
    const raw = frameCanvas.data();
    const ok = ff.stdin.write(Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength));
    if (!ok) {
      await new Promise<void>((res) => ff.stdin.once('drain', res));
    }
    if ((frame + 1) % 250 === 0 || frame + 1 === TOTAL_FRAMES) {
      console.log(`  frame ${frame + 1}/${TOTAL_FRAMES} (${((performance.now() - started) / 1000).toFixed(1)}s)`);
    }
  }
  ff.stdin.end();
  const exitCode: number = await new Promise((res, rej) => {
    ff.on('error', rej);
    ff.on('close', res);
  });
  if (exitCode !== 0) throw new Error(`ffmpeg video encode exited with code ${exitCode}`);

  for (const tmp of [tmpAccomp, tmpPreNorm, tmpMaster]) {
    if (existsSync(tmp)) unlinkSync(tmp);
  }

  const probe = probeMedia(mp4Path);
  const loudness = measureRealEbur128(mp4Path);
  const report = {
    videoId: 'catWaterAge',
    title: 'Kedilerde Su Tüketimi Yaşla Birlikte Nasıl Değişir?',
    mp4Path: `public/${SLUG}.mp4`,
    contactSheetPath: 'public/cat-water-age-contact-sheet.png',
    resolution: `${W}x${H}`,
    fps: FPS,
    durationSec: DURATION,
    totalFrames: TOTAL_FRAMES,
    playbackRate: 1.0,
    sizeMb: Number((Number(probe.format.size) / (1024 * 1024)).toFixed(2)),
    loudness,
    cues: CUES.map((c) => ({ id: c.sceneId, start: c.start, end: c.end, text: c.text })),
  };
  writeFileSync(join(publicDir, 'cat-water-age-render-report.json'), JSON.stringify(report, null, 2));
  console.log('✓ DONE:', JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
