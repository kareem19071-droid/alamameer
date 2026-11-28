export type HeroId = 'karim' | 'ahmed' | 'abdelwahab' | 'abdelrahman' | 'ali';

export type AbilityId =
  | 'knife'
  | 'knife_throw'
  | 'karim_punch'
  | 'rifle'
  | 'coin'
  | 'disguise'
  | 'punch'
  | 'carry'
  | 'rope';

export type TargetType = 'enemy' | 'ground' | 'self' | 'body';

export interface AbilityDef {
  id: AbilityId;
  nameAr: string;
  shortAr: string;
  descriptionAr: string;
  cooldown: number;
  range: number;
  noiseRadius: number;
  targetType: TargetType;
  maxAmmo?: number;
  shortcutKey?: string;
}

export interface QueuedAction {
  moveTarget?: { x: number; y: number; running: boolean };
  ability?: {
    id: AbilityId;
    targetX: number;
    targetY: number;
    targetEnemyId?: string;
  };
}

export interface Hero {
  id: HeroId;
  nameAr: string;
  titleAr: string;
  color: string;
  accentColor: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  hp: number;
  maxHp: number;
  speed: number;
  crouched: boolean;
  running: boolean;
  inBush: boolean;
  inShadow: boolean;
  moveTarget: { x: number; y: number } | null;
  pendingAbility: {
    id: AbilityId;
    targetX: number;
    targetY: number;
    targetEnemyId?: string;
  } | null;
  abilities: AbilityDef[];
  cooldowns: Record<string, number>;
  ammo: Record<string, number>;
  disguiseTimer: number;
  carryingEnemyId: string | null;
  hasKnife?: boolean;
  queued: QueuedAction | null;
  animTime: number;
  hitFlash: number;
  interactSafeTarget: boolean;
}

export type OutlawState = 'PATROL' | 'SUSPICIOUS' | 'INVESTIGATE' | 'ALERT' | 'STUNNED' | 'KO';

export interface PatrolPoint {
  x: number;
  y: number;
  waitTime: number;
  lookAngle?: number;
}

export interface Outlaw {
  id: string;
  nameAr: string;
  role: 'guard' | 'lookout' | 'captain';
  x: number;
  y: number;
  angle: number;
  targetAngle: number;
  speed: number;
  visionRange: number;
  visionAngle: number; // radians half-angle or full cone
  state: OutlawState;
  alertMeter: number; // 0 to 100
  patrol: PatrolPoint[];
  patrolIndex: number;
  waitTimer: number;
  investigatePoint: { x: number; y: number } | null;
  investigateTimer: number;
  stunTimer: number;
  shootCooldown: number;
  hidden: boolean;
  carriedBy: HeroId | null;
  lastSeenHeroId: HeroId | null;
  animTime: number;
  tiedUp?: boolean;
  calloutText?: string;
  calloutTimer?: number;
}

export type ObstacleKind = 'building' | 'crate' | 'barrel' | 'rock' | 'cactus';

export interface Obstacle {
  id: string;
  kind: ObstacleKind;
  x: number;
  y: number;
  w: number;
  h: number;
  labelAr?: string;
  blocksSight: boolean;
  roofColor?: string;
  wallColor?: string;
}

export interface HidingZone {
  id: string;
  kind: 'bush' | 'shadow';
  x: number;
  y: number;
  radius: number;
  w?: number;
  h?: number;
}

export interface Lantern {
  x: number;
  y: number;
  radius: number;
}

export interface NoiseRipple {
  id: string;
  x: number;
  y: number;
  maxRadius: number;
  age: number;
  duration: number;
  color: string;
}

export interface CoinLure {
  id: string;
  x: number;
  y: number;
  startX: number;
  startY: number;
  flightProgress: number;
  life: number;
}

export interface BulletTracer {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  age: number;
  duration: number;
  color: string;
}

export interface RopeEffect {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  age: number;
  duration: number;
}

export interface DroppedKnife {
  startX: number;
  startY: number;
  x: number;
  y: number;
  flightProgress: number;
  angle: number;
}

export interface FloatingCallout {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  age: number;
  duration: number;
}

export type GamePhase = 'BRIEFING' | 'PLAYING' | 'WON' | 'LOST';

export interface MissionStats {
  elapsedTime: number;
  alarmsTriggered: number;
  outlawsNeutralized: number;
  bodiesHidden: number;
  shotsFired: number;
  lostHeroName?: string;
}
