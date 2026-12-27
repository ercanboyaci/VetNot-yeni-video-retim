import { resolveExpression, type ExpressionChannelValues } from '../expressions/expressionSystem';

/**
 * Vet Not v3.6.1 — Character Acting Engine (Independent Animation Channels)
 *
 * Drives all 11 independent channels + secondary follow-through motion:
 *   bodyPose, headRotation, eyeDirection, eyelidPos, eyebrowPos, mouthExpr,
 *   earPos, tailPos, breathing, handGestures, weightDistribution
 *
 * Zero unnecessary lip-sync when a character is not speaking.
 */

export interface AnimalActingPose {
  animation: string;
  posture: 'stand' | 'sit' | 'lie' | 'stretch' | 'playBow' | 'kneel';
  bodyOffsetY: number;
  bodyPitch: number;
  breathScale: number;
  headTilt: number;
  headPitch: number;
  headExtendX: number;
  headLiftY: number;
  lookX: number;
  lookY: number;
  blinkOpen: number;
  earLeftRot: number;
  earRightRot: number;
  tailBaseAngle: number;
  tailTipCurve: number;
  /** Tail emotional mode note (for canine accuracy: never assume wag always = happy). */
  tailMood: 'relaxed' | 'happy' | 'curious' | 'alertStiff' | 'tucked';
  frontLeftHip: number;
  frontLeftKnee: number;
  frontRightHip: number;
  frontRightKnee: number;
  rearLeftHip: number;
  rearLeftKnee: number;
  rearRightHip: number;
  rearRightKnee: number;
  sniffPulse: number;
  tongueOut: number;
  expression: ExpressionChannelValues;
}

export type HumanHandGesture =
  | 'relax'
  | 'openPalm'
  | 'pointUp'
  | 'pointSide'
  | 'wave'
  | 'onHip'
  | 'crossed'
  | 'petDown'
  | 'clipboard'
  | 'tablet'
  | 'stethoscope'
  | 'chinThink'
  | 'phone'
  | 'carrier';

export interface HumanActingPose {
  animation: string;
  posture: 'stand' | 'walk' | 'bend' | 'kneel' | 'sit';
  bodyOffsetY: number;
  torsoLean: number; // radians forward/side
  hipShiftX: number;
  breathScale: number;
  headTilt: number;
  headNodY: number;
  hairSway: number;
  lookX: number;
  lookY: number;
  blinkOpen: number;
  leftShoulder: number;
  leftElbow: number;
  rightShoulder: number;
  rightElbow: number;
  leftLegHip: number;
  leftLegKnee: number;
  rightLegHip: number;
  rightLegKnee: number;
  leftGesture: HumanHandGesture;
  rightGesture: HumanHandGesture;
  expression: ExpressionChannelValues;
  prop?: 'clipboard' | 'tablet' | 'phone' | 'stethoscopeExam' | 'thermometer' | 'carrier';
}

export function deterministicBlinkV361(t: number, period = 3.6, offset = 0.6): number {
  const phase = (t + offset) % period;
  if (phase < 0.08) return Math.max(0.05, 1 - phase / 0.08);
  if (phase < 0.16) return Math.min(1, (phase - 0.08) / 0.08);
  return 1;
}

export function evaluateAnimalActing(
  species: 'feline' | 'canine',
  animation: string,
  expressionName: string,
  t: number,
  options?: { lookX?: number; lookY?: number }
): AnimalActingPose {
  const expr = resolveExpression(species, expressionName);
  const breath = Math.sin(t * 2.5);
  const blinkOpen = deterministicBlinkV361(t, species === 'feline' ? 3.9 : 3.3, 0.7);
  const earTwitch =
    (t % 3.1) < 0.18 ? Math.sin(((t % 3.1) / 0.18) * Math.PI) * 0.2 : 0;

  // Emotion-driven tail mood (clinically accurate: alert/worried/fear differ from happy!)
  let tailMood: AnimalActingPose['tailMood'] = 'relaxed';
  if (expressionName === 'happiness' || expressionName === 'excited' || expressionName === 'playful' || expressionName === 'affection') {
    tailMood = 'happy';
  } else if (expressionName === 'alert' || expressionName === 'determined') {
    tailMood = 'alertStiff';
  } else if (expressionName === 'fear' || expressionName === 'discomfort' || expressionName === 'worry') {
    tailMood = 'tucked';
  } else if (expressionName === 'curiosity') {
    tailMood = 'curious';
  }

  let tailBase =
    tailMood === 'happy'
      ? Math.sin(t * (species === 'canine' ? 9.5 : 3.8)) * (species === 'canine' ? 0.45 : 0.24)
      : tailMood === 'alertStiff'
        ? -0.25 + Math.sin(t * 12) * 0.08
        : tailMood === 'tucked'
          ? 0.62 + Math.sin(t * 2.0) * 0.04
          : Math.sin(t * 2.6) * 0.16;

  let tailTip = Math.sin(t * 2.8 - 0.7) * 0.22;

  const base: AnimalActingPose = {
    animation,
    posture: 'sit',
    bodyOffsetY: breath * 1.4,
    bodyPitch: 0,
    breathScale: 1 + breath * 0.015,
    headTilt: expr.headTiltBias + Math.sin(t * 1.6) * 0.025,
    headPitch: 0,
    headExtendX: 0,
    headLiftY: breath * 0.9,
    lookX: options?.lookX ?? 0,
    lookY: options?.lookY ?? 0,
    blinkOpen: animation === 'blink' ? Math.abs(Math.cos(t * 5.2)) : blinkOpen,
    earLeftRot: expr.earFlatten + earTwitch,
    earRightRot: expr.earFlatten,
    tailBaseAngle: tailBase,
    tailTipCurve: tailTip,
    tailMood,
    frontLeftHip: 0,
    frontLeftKnee: 0,
    frontRightHip: 0,
    frontRightKnee: 0,
    rearLeftHip: 0,
    rearLeftKnee: 0,
    rearRightHip: 0,
    rearRightKnee: 0,
    sniffPulse: 0,
    tongueOut: expr.mouth === 'pant' ? 0.95 : 0,
    expression: expr,
  };

  switch (animation) {
    case 'walk':
    case 'trot':
    case 'fetch': {
      const spd = animation === 'walk' ? 6.6 : 9.4;
      const amp = animation === 'walk' ? 0.44 : 0.62;
      const cy = t * spd;
      return {
        ...base,
        posture: 'stand',
        bodyOffsetY: -Math.abs(Math.cos(cy)) * (animation === 'walk' ? 4.5 : 8),
        bodyPitch: Math.sin(cy * 2) * 0.03,
        headExtendX: 5,
        headLiftY: -Math.abs(Math.sin(cy)) * 2.5,
        frontLeftHip: Math.sin(cy) * amp,
        frontLeftKnee: Math.max(0, -Math.cos(cy)) * amp * 0.9,
        frontRightHip: Math.sin(cy + Math.PI) * amp,
        frontRightKnee: Math.max(0, -Math.cos(cy + Math.PI)) * amp * 0.9,
        rearLeftHip: Math.sin(cy + Math.PI * 0.85) * amp * 0.9,
        rearLeftKnee: Math.max(0, Math.cos(cy + Math.PI * 0.85)) * amp * 0.75,
        rearRightHip: Math.sin(cy - Math.PI * 0.15) * amp * 0.9,
        rearRightKnee: Math.max(0, Math.cos(cy - Math.PI * 0.15)) * amp * 0.75,
      };
    }

    case 'run': {
      const cy = t * 12.2;
      return {
        ...base,
        posture: 'stand',
        bodyOffsetY: -Math.sin(cy) * 12 - 4,
        bodyPitch: Math.cos(cy) * 0.14,
        headExtendX: 12,
        frontLeftHip: Math.sin(cy) * 0.78,
        frontLeftKnee: 0.35,
        frontRightHip: Math.sin(cy + 0.4) * 0.74,
        frontRightKnee: 0.3,
        rearLeftHip: -Math.sin(cy) * 0.76,
        rearLeftKnee: 0.28,
        rearRightHip: -Math.sin(cy + 0.4) * 0.72,
        rearRightKnee: 0.25,
        tailBaseAngle: 0.15 + Math.sin(cy) * 0.2,
      };
    }

    case 'jump':
    case 'playfulPounce': {
      const j = Math.abs(Math.sin(t * 3.8));
      return {
        ...base,
        posture: 'stand',
        bodyOffsetY: -j * 36,
        bodyPitch: -0.22 * j,
        frontLeftHip: -0.65 * j,
        frontRightHip: -0.58 * j,
        rearLeftHip: 0.62 * j,
        rearRightHip: 0.56 * j,
      };
    }

    case 'land': {
      const sq = Math.exp(-((t % 1.4) * 4));
      return {
        ...base,
        posture: 'stand',
        bodyOffsetY: sq * 12,
        breathScale: 1 + sq * 0.08,
        frontLeftHip: -0.2 * sq,
        frontLeftKnee: 0.45 * sq,
        frontRightHip: -0.18 * sq,
        frontRightKnee: 0.42 * sq,
      };
    }

    case 'idle':
    case 'breathing':
    case 'blink':
    case 'earTwitch':
      return {
        ...base,
        posture: 'sit',
        earLeftRot: expr.earFlatten + (animation === 'earTwitch' ? Math.sin(t * 14) * 0.26 : earTwitch),
      };

    case 'sit':
      return { ...base, posture: 'sit' };

    case 'lieDown':
    case 'sleep':
    case 'hide':
      return {
        ...base,
        posture: 'lie',
        bodyOffsetY: breath * 1.1,
        blinkOpen: animation === 'sleep' ? 0.05 : blinkOpen,
        headLiftY: animation === 'sleep' ? 8 : 2,
        tailBaseAngle: Math.sin(t * 1.4) * 0.08,
      };

    case 'stretch':
    case 'playBow':
      return {
        ...base,
        posture: animation === 'stretch' ? 'stretch' : 'playBow',
        bodyPitch: 0.34,
        headLiftY: 16,
        headExtendX: 12,
        frontLeftHip: -0.82,
        frontRightHip: -0.76,
        tailBaseAngle: -0.4 + Math.sin(t * (animation === 'playBow' ? 9 : 2.5)) * 0.22,
      };

    case 'sniff':
      return {
        ...base,
        posture: 'stand',
        bodyPitch: 0.22,
        headExtendX: 14 + Math.sin(t * 10) * 2,
        headLiftY: 16 + Math.sin(t * 5) * 3,
        sniffPulse: 0.5 + 0.5 * Math.sin(t * 11),
      };

    case 'drink':
    case 'eat':
      return {
        ...base,
        posture: 'stand',
        bodyPitch: 0.32,
        headExtendX: 12,
        headLiftY: 34 + Math.sin(t * 7.5) * 4,
        tongueOut: animation === 'drink' ? 0.5 + 0.5 * Math.sin(t * 9) : 0,
      };

    case 'headTilt':
      return {
        ...base,
        posture: 'sit',
        headTilt: 0.28 * Math.sin(t * 1.9) + 0.14,
        earLeftRot: expr.earFlatten - 0.16,
        earRightRot: expr.earFlatten + 0.08,
      };

    case 'pawReach':
    case 'pawGive':
    case 'kneading': {
      const wave = animation === 'kneading' ? Math.sin(t * 5.2) : 0.65 + 0.35 * Math.sin(t * 3.6);
      return {
        ...base,
        posture: 'sit',
        frontLeftHip: -0.95 * Math.max(0.1, wave),
        frontLeftKnee: 0.35 * Math.max(0, wave),
        frontRightHip: animation === 'kneading' ? -0.65 * Math.max(0, -wave) : 0,
      };
    }

    case 'legRub':
      return {
        ...base,
        posture: 'stand',
        bodyPitch: -0.06,
        headTilt: Math.sin(t * 3.2) * 0.2,
        headExtendX: 8,
        tailBaseAngle: -0.35 + Math.sin(t * 4.5) * 0.22,
      };

    case 'groom':
      return {
        ...base,
        posture: 'sit',
        headLiftY: 8 + Math.sin(t * 5.5) * 4,
        frontLeftHip: -0.85,
        frontLeftKnee: 0.9,
        tongueOut: 0.4 + 0.4 * Math.sin(t * 6.5),
      };

    case 'tailFlick':
    case 'tailWag':
      return {
        ...base,
        posture: 'sit',
        tailBaseAngle: Math.sin(t * (species === 'canine' ? 11 : 7.5)) * 0.54,
        tailTipCurve: Math.sin(t * 11 - 0.9) * 0.42,
      };

    case 'bark':
      return {
        ...base,
        posture: 'stand',
        headLiftY: -4 - Math.max(0, Math.sin(t * 8)) * 5,
        expression: {
          ...expr,
          mouth: Math.sin(t * 8) > 0 ? 'bark' : 'smile',
        },
      };

    case 'pant':
      return {
        ...base,
        posture: 'sit',
        breathScale: 1 + Math.sin(t * 9) * 0.03,
        tongueOut: 0.95,
        expression: { ...expr, mouth: 'pant' },
      };

    case 'scratch':
      return {
        ...base,
        posture: 'sit',
        headTilt: -0.25,
        rearLeftHip: -0.9 + Math.sin(t * 14) * 0.24,
      };

    case 'shakeBody':
      return {
        ...base,
        posture: 'stand',
        headTilt: Math.sin(t * 22) * 0.26,
        earLeftRot: Math.sin(t * 22) * 0.45,
        earRightRot: -Math.sin(t * 22) * 0.45,
        bodyOffsetY: Math.sin(t * 22) * 2.5,
      };

    case 'lookBack':
      return {
        ...base,
        posture: 'stand',
        headTilt: -0.14,
        lookX: -0.65,
      };

    case 'CAT_SNIFF_OBJECT':
      return {
        ...base,
        posture: 'stand',
        bodyPitch: 0.24,
        headExtendX: 16 + Math.sin(t * 10) * 2.2,
        headLiftY: 18 + Math.sin(t * 5.2) * 3.0,
        sniffPulse: 0.55 + 0.45 * Math.sin(t * 12),
        earLeftRot: expr.earFlatten - 0.14,
        earRightRot: expr.earFlatten - 0.1,
        tailBaseAngle: -0.18 + Math.sin(t * 3.2) * 0.1,
        tailMood: 'curious',
      };

    case 'CAT_FLEHMEN_RESPONSE':
      return {
        ...base,
        posture: 'sit',
        headTilt: 0.12 + Math.sin(t * 1.4) * 0.04,
        headPitch: -0.18,
        headLiftY: -4 + breath * 1.0,
        lookY: -0.25,
        earLeftRot: expr.earFlatten + 0.18,
        earRightRot: expr.earFlatten + 0.14,
        sniffPulse: 0.25 + 0.25 * Math.sin(t * 4.5),
        expression: {
          ...expr,
          eyeOpen: 0.72,
          upperLidDroop: 0.26,
          mouth: 'flehmenLipRaise',
          whiskerTension: 0.45,
        },
      };

    case 'CAT_TURN_BACK':
      return {
        ...base,
        posture: 'sit',
        headTilt: Math.sin(t * 1.4) * 0.12,
        lookX: 0.75,
        earLeftRot: expr.earFlatten + 0.08 + earTwitch,
        earRightRot: expr.earFlatten + 0.12,
        tailBaseAngle: 0.18 + Math.sin(t * 2.1) * 0.18,
        tailTipCurve: Math.sin(t * 2.4 - 0.5) * 0.28,
      };

    case 'CAT_BACK_VIEW_IDLE':
      return {
        ...base,
        posture: 'sit',
        bodyOffsetY: breath * 1.3,
        headTilt: Math.sin(t * 1.1) * 0.03,
        earLeftRot: expr.earFlatten + earTwitch * 0.7,
        earRightRot: expr.earFlatten,
        tailBaseAngle: Math.sin(t * 1.9) * 0.16,
        tailTipCurve: Math.sin(t * 2.2 - 0.7) * 0.25,
      };

    case 'CAT_HEAD_TURN': {
      const turn = Math.sin(t * 1.8);
      return {
        ...base,
        posture: 'sit',
        headTilt: turn * 0.24,
        headExtendX: turn * 6,
        lookX: turn * 0.78,
        earLeftRot: expr.earFlatten - turn * 0.14,
        earRightRot: expr.earFlatten + turn * 0.14,
      };
    }

    case 'CAT_LOOK_AT_OWNER':
      return {
        ...base,
        posture: 'sit',
        headTilt: 0.12 + Math.sin(t * 1.6) * 0.03,
        headLiftY: -3 + breath * 1.0,
        lookX: 0.28,
        lookY: -0.42,
        earLeftRot: expr.earFlatten - 0.15,
        earRightRot: expr.earFlatten - 0.12,
        tailBaseAngle: -0.22 + Math.sin(t * 2.8) * 0.14,
        tailMood: 'happy',
      };

    case 'CAT_LOOK_AWAY':
      return {
        ...base,
        posture: 'sit',
        headTilt: -0.14,
        headExtendX: -4,
        lookX: 0.78,
        lookY: 0.12,
        earLeftRot: expr.earFlatten + 0.12,
        earRightRot: expr.earFlatten + 0.06,
      };

    case 'CAT_RELAXED_SIT':
      return {
        ...base,
        posture: 'sit',
        bodyOffsetY: breath * 1.6,
        breathScale: 1 + breath * 0.02,
        headTilt: 0.05 + Math.sin(t * 1.1) * 0.03,
        tailBaseAngle: Math.sin(t * 1.4) * 0.1,
        tailMood: 'relaxed',
        expression: {
          ...expr,
          eyeOpen: 0.84,
          upperLidDroop: 0.24,
          closedMode: 'relaxedCurve',
          mouth: 'catW',
        },
      };

    case 'CAT_ALERT_SIT':
      return {
        ...base,
        posture: 'sit',
        bodyOffsetY: -2 + breath * 0.9,
        headLiftY: -4,
        headTilt: 0,
        earLeftRot: -0.24,
        earRightRot: -0.24,
        tailBaseAngle: -0.28 + Math.sin(t * 11) * 0.06,
        tailMood: 'alertStiff',
        expression: {
          ...expr,
          eyeOpen: 1.12,
          upperLidDroop: 0,
          pupilScale: 0.82,
          whiskerTension: 0.35,
        },
      };

    case 'CAT_SLOW_BLINK': {
      // Soft affectionate slow blink (3.2s cycle: open -> gentle close -> hold -> slow open)
      const phase = (t % 3.2) / 3.2;
      let open = 1;
      if (phase > 0.22 && phase < 0.42) open = 1 - (phase - 0.22) / 0.2;
      else if (phase >= 0.42 && phase <= 0.62) open = 0.04;
      else if (phase > 0.62 && phase < 0.84) open = (phase - 0.62) / 0.22;
      return {
        ...base,
        posture: 'sit',
        blinkOpen: Math.max(0.04, Math.min(1, open)),
        headTilt: 0.06 + Math.sin(t * 1.2) * 0.03,
        earLeftRot: expr.earFlatten + 0.08,
        earRightRot: expr.earFlatten + 0.08,
        expression: {
          ...expr,
          closedMode: 'relaxedCurve',
          mouth: 'catW',
        },
      };
    }

    case 'CAT_EAR_ROTATION':
      return {
        ...base,
        posture: 'sit',
        earLeftRot: Math.sin(t * 3.1) * 0.34,
        earRightRot: Math.sin(t * 2.4 + 1.4) * 0.34,
        headTilt: Math.sin(t * 1.3) * 0.05,
      };

    case 'CAT_NOSE_MOVEMENT':
      return {
        ...base,
        posture: 'sit',
        headExtendX: 6 + Math.sin(t * 9) * 1.5,
        headLiftY: Math.sin(t * 4.5) * 2.0,
        sniffPulse: 0.5 + 0.5 * Math.sin(t * 16),
        earLeftRot: expr.earFlatten - 0.12,
        earRightRot: expr.earFlatten - 0.08,
      };

    case 'CAT_MOUTH_OPEN': {
      const mPulse = Math.sin(t * 2.4) > -0.35;
      return {
        ...base,
        posture: 'sit',
        headLiftY: -2 + Math.sin(t * 2.4) * 2.5,
        expression: {
          ...expr,
          mouth: mPulse ? 'openSurprised' : 'felineMeow',
          eyeOpen: 1.02,
        },
      };
    }

    case 'CAT_UPPER_LIP_RAISE':
      return {
        ...base,
        posture: 'sit',
        headPitch: -0.1,
        sniffPulse: 0.35 + 0.35 * Math.sin(t * 5.2),
        expression: {
          ...expr,
          mouth: 'flehmenLipRaise',
          whiskerTension: 0.4,
        },
      };

    case 'CAT_APPROACH_OBJECT': {
      const cy = t * 5.6;
      return {
        ...base,
        posture: 'stand',
        bodyOffsetY: -Math.abs(Math.cos(cy)) * 3.5 + 4,
        bodyPitch: 0.14 + Math.sin(cy * 2) * 0.02,
        headExtendX: 14,
        headLiftY: 12,
        sniffPulse: 0.45 + 0.4 * Math.sin(t * 10),
        frontLeftHip: Math.sin(cy) * 0.38,
        frontLeftKnee: Math.max(0, -Math.cos(cy)) * 0.34,
        frontRightHip: Math.sin(cy + Math.PI) * 0.38,
        frontRightKnee: Math.max(0, -Math.cos(cy + Math.PI)) * 0.34,
        rearLeftHip: Math.sin(cy + Math.PI * 0.85) * 0.34,
        rearLeftKnee: Math.max(0, Math.cos(cy + Math.PI * 0.85)) * 0.28,
        rearRightHip: Math.sin(cy - Math.PI * 0.15) * 0.34,
        rearRightKnee: Math.max(0, Math.cos(cy - Math.PI * 0.15)) * 0.28,
        tailMood: 'curious',
      };
    }

    case 'CAT_APPROACH_OWNER': {
      const cy = t * 6.4;
      return {
        ...base,
        posture: 'stand',
        bodyOffsetY: -Math.abs(Math.cos(cy)) * 4.5,
        bodyPitch: -0.02 + Math.sin(cy * 2) * 0.02,
        headExtendX: 6,
        headLiftY: -4,
        lookY: -0.32,
        frontLeftHip: Math.sin(cy) * 0.42,
        frontLeftKnee: Math.max(0, -Math.cos(cy)) * 0.36,
        frontRightHip: Math.sin(cy + Math.PI) * 0.42,
        frontRightKnee: Math.max(0, -Math.cos(cy + Math.PI)) * 0.36,
        rearLeftHip: Math.sin(cy + Math.PI * 0.85) * 0.38,
        rearLeftKnee: Math.max(0, Math.cos(cy + Math.PI * 0.85)) * 0.3,
        rearRightHip: Math.sin(cy - Math.PI * 0.15) * 0.38,
        rearRightKnee: Math.max(0, Math.cos(cy - Math.PI * 0.15)) * 0.3,
        tailBaseAngle: -0.36 + Math.sin(t * 3.8) * 0.18,
        tailMood: 'happy',
      };
    }

    case 'CAT_HIDE':
      return {
        ...base,
        posture: 'lie',
        bodyOffsetY: 6 + breath * 0.8,
        headLiftY: 6,
        earLeftRot: 0.38,
        earRightRot: 0.38,
        tailBaseAngle: 0.68,
        tailMood: 'tucked',
        lookX: Math.sin(t * 1.4) * 0.35,
        expression: {
          ...expr,
          pupilScale: 1.28,
          whiskerTension: -0.45,
          earFlatten: 0.32,
        },
      };

    case 'CAT_RESTING':
      return {
        ...base,
        posture: 'lie',
        bodyOffsetY: breath * 1.3,
        breathScale: 1 + breath * 0.022,
        blinkOpen: Math.max(0.18, Math.min(0.62, 0.38 + Math.sin(t * 0.9) * 0.2)),
        headLiftY: 7,
        headTilt: 0.06,
        tailBaseAngle: Math.sin(t * 1.1) * 0.07,
        tailMood: 'relaxed',
        expression: {
          ...expr,
          eyeOpen: 0.48,
          upperLidDroop: 0.42,
          closedMode: 'relaxedCurve',
        },
      };

    default:
      return base;
  }
}

export function evaluateHumanActing(
  animation: string,
  expressionName: string,
  t: number,
  options?: { lookX?: number; lookY?: number }
): HumanActingPose {
  const expr = resolveExpression('human', expressionName);
  const breath = Math.sin(t * 2.1);
  const blinkOpen = deterministicBlinkV361(t, 3.8, 0.4);
  const hairSway = Math.sin(t * 1.8 - 0.5) * 0.04;

  const base: HumanActingPose = {
    animation,
    posture: 'stand',
    bodyOffsetY: breath * 1.4,
    torsoLean: 0,
    hipShiftX: 0,
    breathScale: 1 + breath * 0.01,
    headTilt: expr.headTiltBias + Math.sin(t * 1.3) * 0.025,
    headNodY: breath * 0.8,
    hairSway,
    lookX: options?.lookX ?? 0,
    lookY: options?.lookY ?? 0,
    blinkOpen: animation === 'blink' ? Math.abs(Math.cos(t * 5.2)) : blinkOpen,
    leftShoulder: 0.14,
    leftElbow: 0.16,
    rightShoulder: -0.14,
    rightElbow: -0.16,
    leftLegHip: 0,
    leftLegKnee: 0,
    rightLegHip: 0,
    rightLegKnee: 0,
    leftGesture: 'relax',
    rightGesture: 'relax',
    expression: expr,
  };

  switch (animation) {
    case 'walk':
    case 'run': {
      const spd = animation === 'walk' ? 5.8 : 9.6;
      const amp = animation === 'walk' ? 0.36 : 0.62;
      const cy = t * spd;
      return {
        ...base,
        posture: 'walk',
        bodyOffsetY: -Math.abs(Math.cos(cy)) * (animation === 'walk' ? 5 : 10),
        torsoLean: animation === 'run' ? 0.12 : 0.03,
        hairSway: Math.sin(cy - 0.8) * 0.12,
        leftLegHip: Math.sin(cy) * amp,
        leftLegKnee: Math.max(0, -Math.cos(cy)) * amp * 0.85,
        rightLegHip: Math.sin(cy + Math.PI) * amp,
        rightLegKnee: Math.max(0, -Math.cos(cy + Math.PI)) * amp * 0.85,
        leftShoulder: -Math.sin(cy) * amp * 0.7,
        leftElbow: -0.25,
        rightShoulder: -Math.sin(cy + Math.PI) * amp * 0.7,
        rightElbow: 0.25,
      };
    }

    case 'explain':
    case 'openPalm':
    case 'showAnatomicalGraphic':
    case 'askQuestion':
      return {
        ...base,
        leftShoulder: 0.52,
        leftElbow: -0.95,
        leftGesture: 'onHip',
        rightShoulder: -0.82 - Math.sin(t * 2.8) * 0.12,
        rightElbow: -0.42,
        rightGesture: 'openPalm',
      };

    case 'point':
    case 'clinicalWarning':
      return {
        ...base,
        leftShoulder: 0.52,
        leftElbow: -0.95,
        leftGesture: 'onHip',
        rightShoulder: -1.18 - Math.sin(t * 3.0) * 0.06,
        rightElbow: -0.88,
        rightGesture: 'pointUp',
      };

    case 'reassureOwner':
    case 'listen':
    case 'smile':
      return {
        ...base,
        leftShoulder: 0.34,
        leftElbow: -1.12,
        rightShoulder: -0.34,
        rightElbow: 1.12,
        leftGesture: 'crossed',
        rightGesture: 'crossed',
      };

    case 'think':
      return {
        ...base,
        headTilt: 0.1,
        rightShoulder: -0.78,
        rightElbow: -1.45,
        rightGesture: 'chinThink',
      };

    case 'holdClipboard':
    case 'writeNotes':
      return {
        ...base,
        leftShoulder: 0.28,
        leftElbow: -1.15,
        rightShoulder: -0.35 + (animation === 'writeNotes' ? Math.sin(t * 8) * 0.06 : 0),
        rightElbow: 1.05,
        leftGesture: 'clipboard',
        prop: 'clipboard',
      };

    case 'holdTablet':
      return {
        ...base,
        leftShoulder: 0.3,
        leftElbow: -1.1,
        rightShoulder: -0.3,
        rightElbow: 1.1,
        prop: 'tablet',
      };

    case 'lookAtPhone':
      return {
        ...base,
        headNodY: 8,
        lookY: 0.55,
        rightShoulder: -0.45,
        rightElbow: -1.25,
        prop: 'phone',
      };

    case 'bendDown':
    case 'petCat':
    case 'petDog':
    case 'feedAnimal':
    case 'fillWaterBowl':
      return {
        ...base,
        posture: 'bend',
        bodyOffsetY: 28,
        torsoLean: 0.32,
        headTilt: 0.08,
        lookY: 0.45,
        rightShoulder: -0.68 + Math.sin(t * 4.2) * 0.14,
        rightElbow: -0.18,
        rightGesture: 'petDown',
        leftShoulder: 0.22,
        leftElbow: -0.35,
      };

    case 'kneel':
    case 'examineAnimal':
    case 'auscultation':
    case 'palpation':
    case 'checkTemperature':
    case 'inspectEar':
    case 'inspectEye':
      return {
        ...base,
        posture: 'kneel',
        bodyOffsetY: 66,
        torsoLean: 0.16,
        lookY: 0.38,
        rightShoulder: -0.75 + Math.sin(t * 2.4) * 0.08,
        rightElbow: -0.25,
        rightGesture: animation === 'auscultation' ? 'stethoscope' : 'petDown',
        leftShoulder: 0.25,
        leftElbow: -0.42,
        prop:
          animation === 'auscultation' || animation === 'examineAnimal'
            ? 'stethoscopeExam'
            : animation === 'checkTemperature'
              ? 'thermometer'
              : undefined,
      };

    case 'openDoor':
    case 'closeDoor':
      return {
        ...base,
        rightShoulder: -0.92,
        rightElbow: -0.22,
        rightGesture: 'openPalm',
      };

    case 'nod':
      return {
        ...base,
        headNodY: Math.sin(t * 5.6) * 5.5,
      };

    case 'shakeHead':
      return {
        ...base,
        headTilt: Math.sin(t * 6.5) * 0.12,
        lookX: Math.sin(t * 6.5) * 0.25,
      };

    case 'carryPetCarrier':
      return {
        ...base,
        rightShoulder: -0.18,
        rightElbow: -0.05,
        prop: 'carrier',
      };

    case 'sit':
      return {
        ...base,
        posture: 'sit',
        bodyOffsetY: 42,
      };

    case 'playWithAnimal':
      return {
        ...base,
        rightShoulder: -0.98 + Math.sin(t * 5.2) * 0.28,
        rightElbow: -0.32,
        rightGesture: 'wave',
      };

    case 'surprise':
      return {
        ...base,
        leftShoulder: 0.72,
        leftElbow: -1.18,
        rightShoulder: -0.72,
        rightElbow: 1.18,
      };

    default:
      return base;
  }
}
