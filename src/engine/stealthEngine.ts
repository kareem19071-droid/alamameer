import { EXIT_POS, SAFE_POS, WORLD_HEIGHT, WORLD_WIDTH } from '../data/mission1';
import {
  AbilityDef,
  BulletTracer,
  CoinLure,
  DroppedKnife,
  FloatingCallout,
  Hero,
  HeroId,
  HidingZone,
  MissionStats,
  NoiseRipple,
  Obstacle,
  Outlaw,
  RopeEffect,
} from '../types/game';
import { soundEngine } from '../utils/audio';

export interface WorldCallbacks {
  onCommentary: (speakerAr: string, textAr: string, color?: string) => void;
  onAlertTriggered: () => void;
  onHeroKilled: (heroNameAr: string) => void;
  onGoldCollected: () => void;
  onMissionWon: () => void;
}

export interface SimulationState {
  heroes: Hero[];
  outlaws: Outlaw[];
  obstacles: Obstacle[];
  hidingZones: HidingZone[];
  ripples: NoiseRipple[];
  coins: CoinLure[];
  tracers: BulletTracer[];
  ropes: RopeEffect[];
  droppedKnife: DroppedKnife | null;
  callouts: FloatingCallout[];
  safeProgress: number;
  goldCollected: boolean;
  stats: MissionStats;
  footstepTimers: Record<HeroId, number>;
}

let uidCounter = 1;
export function nextId(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${uidCounter}`;
}

export function normalizeAngle(a: number): number {
  let res = a;
  while (res > Math.PI) res -= Math.PI * 2;
  while (res < -Math.PI) res += Math.PI * 2;
  return res;
}

export function lerpAngle(a: number, b: number, t: number): number {
  const diff = normalizeAngle(b - a);
  return normalizeAngle(a + diff * Math.min(1, t));
}

export function dist(x1: number, y1: number, x2: number, y2: number): number {
  return Math.hypot(x2 - x1, y2 - y1);
}

// Ray vs AABB returning distance fraction t in [0, 1] or null
function rayIntersectsRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): number | null {
  const dx = x2 - x1;
  const dy = y2 - y1;
  let tmin = 0;
  let tmax = 1;

  if (Math.abs(dx) < 1e-8) {
    if (x1 < rx || x1 > rx + rw) return null;
  } else {
    const invD = 1 / dx;
    let t1 = (rx - x1) * invD;
    let t2 = (rx + rw - x1) * invD;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dy) < 1e-8) {
    if (y1 < ry || y1 > ry + rh) return null;
  } else {
    const invD = 1 / dy;
    let t1 = (ry - y1) * invD;
    let t2 = (ry + rh - y1) * invD;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  return tmin;
}

export function hasLineOfSight(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  obstacles: Obstacle[]
): boolean {
  for (let i = 0; i < obstacles.length; i++) {
    const ob = obstacles[i];
    if (!ob.blocksSight) continue;
    const hit = rayIntersectsRect(x1, y1, x2, y2, ob.x, ob.y, ob.w, ob.h);
    if (hit !== null && hit < 0.995) {
      return false;
    }
  }
  return true;
}

export function castVisionRay(
  ox: number,
  oy: number,
  angle: number,
  maxDist: number,
  obstacles: Obstacle[]
): { x: number; y: number } {
  const ex = ox + Math.cos(angle) * maxDist;
  const ey = oy + Math.sin(angle) * maxDist;
  let bestT = 1;
  for (let i = 0; i < obstacles.length; i++) {
    const ob = obstacles[i];
    if (!ob.blocksSight) continue;
    const t = rayIntersectsRect(ox, oy, ex, ey, ob.x, ob.y, ob.w, ob.h);
    if (t !== null && t < bestT) {
      bestT = t;
    }
  }
  return {
    x: ox + (ex - ox) * bestT,
    y: oy + (ey - oy) * bestT,
  };
}

export function clampPointOutsideObstacles(
  x: number,
  y: number,
  radius: number,
  obstacles: Obstacle[]
): { x: number; y: number } {
  let px = Math.max(54, Math.min(WORLD_WIDTH - 54, x));
  let py = Math.max(60, Math.min(WORLD_HEIGHT - 54, y));

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i];
      const closestX = Math.max(ob.x, Math.min(px, ob.x + ob.w));
      const closestY = Math.max(ob.y, Math.min(py, ob.y + ob.h));
      const dx = px - closestX;
      const dy = py - closestY;
      const d2 = dx * dx + dy * dy;
      if (d2 < radius * radius) {
        const d = Math.sqrt(d2);
        if (d > 0.0001) {
          const push = radius - d;
          px += (dx / d) * push;
          py += (dy / d) * push;
        } else {
          // Inside rect: push to nearest edge
          const leftPen = px - ob.x;
          const rightPen = ob.x + ob.w - px;
          const topPen = py - ob.y;
          const botPen = ob.y + ob.h - py;
          const minPen = Math.min(leftPen, rightPen, topPen, botPen);
          if (minPen === leftPen) px = ob.x - radius;
          else if (minPen === rightPen) px = ob.x + ob.w + radius;
          else if (minPen === topPen) py = ob.y - radius;
          else py = ob.y + ob.h + radius;
        }
      }
    }
  }
  return { x: px, y: py };
}

export function isPointInBush(x: number, y: number, zones: HidingZone[]): boolean {
  for (let i = 0; i < zones.length; i++) {
    const z = zones[i];
    if (z.kind === 'bush' && dist(x, y, z.x, z.y) <= z.radius + 4) {
      return true;
    }
  }
  return false;
}

export function isPointInShadow(x: number, y: number, zones: HidingZone[]): boolean {
  for (let i = 0; i < zones.length; i++) {
    const z = zones[i];
    if (z.kind === 'shadow' && z.w && z.h) {
      if (x >= z.x - z.w / 2 && x <= z.x + z.w / 2 && y >= z.y - z.h / 2 && y <= z.y + z.h / 2) {
        return true;
      }
    }
  }
  return false;
}

function addCallout(sim: SimulationState, x: number, y: number, text: string, color = '#FDF0D5') {
  sim.callouts.push({
    id: nextId('call'),
    x,
    y,
    text,
    color,
    age: 0,
    duration: 1.85,
  });
}

function addRipple(sim: SimulationState, x: number, y: number, maxRadius: number, color = '#F4A261') {
  sim.ripples.push({
    id: nextId('rip'),
    x,
    y,
    maxRadius,
    age: 0,
    duration: 0.75,
    color,
  });
}

export function emitNoise(
  sim: SimulationState,
  x: number,
  y: number,
  radius: number,
  color: string,
  makeInvestigate: boolean
) {
  addRipple(sim, x, y, radius, color);
  for (const outlaw of sim.outlaws) {
    if (outlaw.state === 'KO' || outlaw.state === 'STUNNED') continue;
    const d = dist(x, y, outlaw.x, outlaw.y);
    if (d <= radius) {
      if (outlaw.state === 'ALERT') continue;
      if (makeInvestigate) {
        outlaw.state = 'INVESTIGATE';
        outlaw.investigatePoint = { x, y };
        outlaw.investigateTimer = 5.5;
        outlaw.alertMeter = Math.max(outlaw.alertMeter, 45);
        outlaw.calloutText = 'إيه الصوت ده؟';
        outlaw.calloutTimer = 2.0;
      } else {
        outlaw.targetAngle = Math.atan2(y - outlaw.y, x - outlaw.x);
        outlaw.alertMeter = Math.min(85, outlaw.alertMeter + 18);
      }
    }
  }
}

export function getAbilityDef(hero: Hero, abilityId: string): AbilityDef | undefined {
  return hero.abilities.find((a) => a.id === abilityId);
}

export function triggerAbility(
  sim: SimulationState,
  hero: Hero,
  abilityId: string,
  targetX: number,
  targetY: number,
  targetEnemyId: string | undefined,
  callbacks: WorldCallbacks
): boolean {
  const def = getAbilityDef(hero, abilityId);
  if (!def) return false;
  if (
    (abilityId === 'knife' || abilityId === 'knife_throw') &&
    hero.id === 'karim' &&
    hero.hasKnife === false
  ) {
    addCallout(sim, hero.x, hero.y - 26, 'بدون سكين!', '#E76F51');
    callbacks.onCommentary(hero.nameAr, 'السكين وقع ع الأرض! لازم أروح ألتقطه الأول.', '#E76F51');
    return false;
  }
  if (abilityId === 'karim_punch' && hero.id === 'karim' && hero.hasKnife !== false) {
    return false;
  }
  if ((hero.cooldowns[abilityId] || 0) > 0) return false;
  if (def.maxAmmo !== undefined && (hero.ammo[abilityId] || 0) <= 0) {
    addCallout(sim, hero.x, hero.y - 26, 'الذخيرة خلصت!', '#E76F51');
    return false;
  }

  // Self abilities execute immediately
  if (abilityId === 'disguise') {
    hero.disguiseTimer = 7.0;
    hero.cooldowns[abilityId] = def.cooldown;
    hero.crouched = false;
    soundEngine.playDisguise();
    addCallout(sim, hero.x, hero.y - 28, 'تنكّر تكتيكي!', '#2A9D8F');
    callbacks.onCommentary(hero.nameAr, 'حد واخد باله؟ أنا واحد من العصابة دلوقتي!', '#2A9D8F');
    return true;
  }

  // Barakat Drop if already carrying
  if (abilityId === 'carry' && hero.carryingEnemyId) {
    const body = sim.outlaws.find((o) => o.id === hero.carryingEnemyId);
    if (body) {
      const dropPos = clampPointOutsideObstacles(hero.x + Math.cos(hero.angle) * 20, hero.y + Math.sin(hero.angle) * 20, 16, sim.obstacles);
      body.x = dropPos.x;
      body.y = dropPos.y;
      body.carriedBy = null;
      const inBush = isPointInBush(body.x, body.y, sim.hidingZones);
      body.hidden = inBush;
      if (inBush) {
        sim.stats.bodiesHidden += 1;
        addCallout(sim, body.x, body.y - 22, 'اتخبّى في الشجر!', '#8AB17D');
        callbacks.onCommentary(hero.nameAr, 'كده تمام، ولا كأن حاجة حصلت.', '#F4A261');
      } else {
        addCallout(sim, body.x, body.y - 22, 'اتنزل على الأرض', '#E9C46A');
      }
    }
    hero.carryingEnemyId = null;
    hero.cooldowns[abilityId] = 0.6;
    soundEngine.playTap();
    return true;
  }

  // Check target range; if out of range, set pendingAbility and walk towards it
  let tx = targetX;
  let ty = targetY;
  let enemy: Outlaw | undefined;
  if (targetEnemyId) {
    enemy = sim.outlaws.find((o) => o.id === targetEnemyId);
    if (enemy) {
      tx = enemy.x;
      ty = enemy.y;
    }
  }

  const d = dist(hero.x, hero.y, tx, ty);
  if (d > def.range) {
    hero.pendingAbility = { id: def.id, targetX: tx, targetY: ty, targetEnemyId };
    hero.moveTarget = clampPointOutsideObstacles(tx, ty, 18, sim.obstacles);
    hero.interactSafeTarget = false;
    return true;
  }

  // Execute in range!
  return executeAbilityInRange(sim, hero, def, tx, ty, enemy, callbacks);
}

function executeAbilityInRange(
  sim: SimulationState,
  hero: Hero,
  def: AbilityDef,
  tx: number,
  ty: number,
  enemy: Outlaw | undefined,
  callbacks: WorldCallbacks
): boolean {
  hero.pendingAbility = null;

  if (def.id === 'knife') {
    if (hero.id === 'karim' && hero.hasKnife === false) return false;
    if (!enemy || enemy.state === 'KO') return false;
    hero.moveTarget = null;
    hero.angle = Math.atan2(enemy.y - hero.y, enemy.x - hero.x);
    // Quick lunge toward target
    const lunge = clampPointOutsideObstacles(
      enemy.x - Math.cos(hero.angle) * 14,
      enemy.y - Math.sin(hero.angle) * 14,
      14,
      sim.obstacles
    );
    hero.x = lunge.x;
    hero.y = lunge.y;
    enemy.state = 'KO';
    enemy.alertMeter = 0;
    enemy.investigatePoint = null;
    sim.stats.outlawsNeutralized += 1;
    hero.cooldowns[def.id] = def.cooldown;
    soundEngine.playKnife();
    addCallout(sim, enemy.x, enemy.y - 26, 'طعنة صامتة!', '#E9C46A');
    const lines = [
      'على الهادي يا زميلي... نام في العسل.',
      'ولا نفس، الطريق سالك يا أمامير.',
      'سكين كريم ما بتغلطش.',
    ];
    callbacks.onCommentary(hero.nameAr, lines[sim.stats.outlawsNeutralized % lines.length], '#E9C46A');
    return true;
  }

  if (def.id === 'knife_throw') {
    if (hero.id === 'karim' && hero.hasKnife === false) return false;
    if (!enemy || enemy.state === 'KO') return false;
    if (!hasLineOfSight(hero.x, hero.y, enemy.x, enemy.y, sim.obstacles)) {
      addCallout(sim, hero.x, hero.y - 26, 'في حاجز في السكة!', '#E76F51');
      return false;
    }
    hero.moveTarget = null;
    hero.angle = Math.atan2(enemy.y - hero.y, enemy.x - hero.x);
    hero.hasKnife = false;
    hero.cooldowns[def.id] = def.cooldown;
    enemy.state = 'KO';
    enemy.alertMeter = 0;
    enemy.investigatePoint = null;
    sim.stats.outlawsNeutralized += 1;

    const landPos = clampPointOutsideObstacles(enemy.x, enemy.y, 12, sim.obstacles);
    sim.droppedKnife = {
      startX: hero.x + Math.cos(hero.angle) * 14,
      startY: hero.y + Math.sin(hero.angle) * 14,
      x: landPos.x,
      y: landPos.y,
      flightProgress: 0,
      angle: hero.angle,
    };

    soundEngine.playKnifeThrow();
    addCallout(sim, enemy.x, enemy.y - 26, 'رمية سكين صامتة!', '#E9C46A');
    callbacks.onCommentary(
      hero.nameAr,
      'رمية معلم في المقتل! بس السكين وقع ع الأرض — لازم أرجع ألتقطه.',
      '#E9C46A'
    );
    return true;
  }

  if (def.id === 'karim_punch') {
    if (hero.id === 'karim' && hero.hasKnife !== false) return false;
    if (!enemy || enemy.state === 'KO') return false;
    hero.moveTarget = null;
    hero.angle = Math.atan2(enemy.y - hero.y, enemy.x - hero.x);
    const step = clampPointOutsideObstacles(
      enemy.x - Math.cos(hero.angle) * 16,
      enemy.y - Math.sin(hero.angle) * 16,
      14,
      sim.obstacles
    );
    hero.x = step.x;
    hero.y = step.y;
    enemy.state = 'STUNNED';
    enemy.stunTimer = 8.0;
    enemy.tiedUp = false;
    enemy.alertMeter = 0;
    enemy.investigatePoint = null;
    sim.stats.outlawsNeutralized += 1;
    hero.cooldowns[def.id] = def.cooldown;
    soundEngine.playPunch();
    emitNoise(sim, enemy.x, enemy.y, def.noiseRadius, '#F4A261', false);
    addCallout(sim, enemy.x, enemy.y - 26, 'لكمة بدون سكين!', '#F4A261');
    callbacks.onCommentary(
      hero.nameAr,
      'إيدي فاضية من غير سكين، بس لكمة سريعة تدوّخه لحد ما أرجع للسكين!',
      '#F4A261'
    );
    return true;
  }

  if (def.id === 'rifle') {
    if (!enemy || enemy.state === 'KO') return false;
    if (!hasLineOfSight(hero.x, hero.y, enemy.x, enemy.y, sim.obstacles)) {
      addCallout(sim, hero.x, hero.y - 26, 'في حاجز في السكة!', '#E76F51');
      return false;
    }
    hero.moveTarget = null;
    hero.crouched = false;
    hero.angle = Math.atan2(enemy.y - hero.y, enemy.x - hero.x);
    hero.ammo[def.id] = Math.max(0, (hero.ammo[def.id] || 0) - 1);
    hero.cooldowns[def.id] = def.cooldown;
    sim.stats.shotsFired += 1;
    sim.stats.outlawsNeutralized += 1;

    enemy.state = 'KO';
    enemy.alertMeter = 0;
    enemy.investigatePoint = null;

    sim.tracers.push({
      id: nextId('tr'),
      x1: hero.x + Math.cos(hero.angle) * 18,
      y1: hero.y + Math.sin(hero.angle) * 18,
      x2: enemy.x,
      y2: enemy.y,
      age: 0,
      duration: 0.25,
      color: '#FFE082',
    });

    soundEngine.playRifle();
    emitNoise(sim, hero.x, hero.y, def.noiseRadius, '#E76F51', true);
    addCallout(sim, enemy.x, enemy.y - 26, 'إصابة مباشرة!', '#E76F51');
    callbacks.onCommentary(hero.nameAr, 'في الجون! غيروا مكانكم بسرعة الصوت عالي!', '#E76F51');
    return true;
  }

  if (def.id === 'coin') {
    hero.moveTarget = null;
    hero.angle = Math.atan2(ty - hero.y, tx - hero.x);
    const land = clampPointOutsideObstacles(tx, ty, 12, sim.obstacles);
    hero.cooldowns[def.id] = def.cooldown;
    sim.coins.push({
      id: nextId('coin'),
      startX: hero.x,
      startY: hero.y,
      x: land.x,
      y: land.y,
      flightProgress: 0,
      life: 6.5,
    });
    soundEngine.playTap();
    callbacks.onCommentary(hero.nameAr, 'شوف الباشا هيروح يدور على القرش فين!', '#2A9D8F');
    return true;
  }

  if (def.id === 'punch') {
    if (!enemy || enemy.state === 'KO') return false;
    hero.moveTarget = null;
    hero.angle = Math.atan2(enemy.y - hero.y, enemy.x - hero.x);
    const step = clampPointOutsideObstacles(
      enemy.x - Math.cos(hero.angle) * 16,
      enemy.y - Math.sin(hero.angle) * 16,
      14,
      sim.obstacles
    );
    hero.x = step.x;
    hero.y = step.y;
    enemy.state = 'STUNNED';
    enemy.stunTimer = 11.0;
    enemy.alertMeter = 0;
    enemy.investigatePoint = null;
    sim.stats.outlawsNeutralized += 1;
    hero.cooldowns[def.id] = def.cooldown;
    soundEngine.playPunch();
    emitNoise(sim, enemy.x, enemy.y, def.noiseRadius, '#F4A261', false);
    addCallout(sim, enemy.x, enemy.y - 26, 'دوخة بالضربة القاضية!', '#F4A261');
    callbacks.onCommentary(hero.nameAr, 'تصبح على خير يا بطل!', '#F4A261');
    return true;
  }

  if (def.id === 'carry') {
    if (!enemy || (enemy.state !== 'KO' && enemy.state !== 'STUNNED') || enemy.carriedBy) {
      return false;
    }
    hero.moveTarget = null;
    hero.carryingEnemyId = enemy.id;
    enemy.carriedBy = hero.id;
    enemy.hidden = false;
    hero.cooldowns[def.id] = 0.6;
    soundEngine.playTap();
    addCallout(sim, hero.x, hero.y - 28, 'شال الجثة — ودّيها الشجر!', '#F4A261');
    return true;
  }

  if (def.id === 'rope') {
    if (!enemy || enemy.state === 'KO') return false;
    if (!hasLineOfSight(hero.x, hero.y, enemy.x, enemy.y, sim.obstacles)) {
      addCallout(sim, hero.x, hero.y - 26, 'في حاجز في السكة!', '#9B8CFF');
      return false;
    }
    hero.moveTarget = null;
    hero.angle = Math.atan2(enemy.y - hero.y, enemy.x - hero.x);
    enemy.state = 'STUNNED';
    enemy.stunTimer = 6.0;
    enemy.tiedUp = true;
    enemy.alertMeter = 0;
    enemy.investigatePoint = null;
    sim.stats.outlawsNeutralized += 1;
    hero.cooldowns[def.id] = def.cooldown;

    sim.ropes.push({
      id: nextId('rope'),
      x1: hero.x + Math.cos(hero.angle) * 12,
      y1: hero.y + Math.sin(hero.angle) * 12,
      x2: enemy.x,
      y2: enemy.y,
      age: 0,
      duration: 0.35,
    });

    soundEngine.playRope();
    addCallout(sim, enemy.x, enemy.y - 26, 'اتربط بالحبل!', '#C4B5FD');
    callbacks.onCommentary(hero.nameAr, 'الحبل لفه تمام! ٦ ثواني ومش هيتحرك من مكانه.', '#9B8CFF');
    return true;
  }

  return false;
}

export function stepSimulation(
  sim: SimulationState,
  dt: number,
  tacticalSlowMo: boolean,
  callbacks: WorldCallbacks
): 'CONTINUE' | 'WON' | 'LOST' {
  const effectiveDt = tacticalSlowMo ? dt * 0.05 : dt;
  if (!tacticalSlowMo) {
    sim.stats.elapsedTime += dt;
  }

  // Update visual FX timers
  for (let i = sim.ripples.length - 1; i >= 0; i--) {
    sim.ripples[i].age += effectiveDt;
    if (sim.ripples[i].age >= sim.ripples[i].duration) sim.ripples.splice(i, 1);
  }
  for (let i = sim.tracers.length - 1; i >= 0; i--) {
    sim.tracers[i].age += effectiveDt;
    if (sim.tracers[i].age >= sim.tracers[i].duration) sim.tracers.splice(i, 1);
  }
  for (let i = sim.ropes.length - 1; i >= 0; i--) {
    sim.ropes[i].age += effectiveDt;
    if (sim.ropes[i].age >= sim.ropes[i].duration) sim.ropes.splice(i, 1);
  }
  for (let i = sim.callouts.length - 1; i >= 0; i--) {
    sim.callouts[i].age += dt;
    if (sim.callouts[i].age >= sim.callouts[i].duration) sim.callouts.splice(i, 1);
  }

  // Update flying/landed coins
  for (let i = sim.coins.length - 1; i >= 0; i--) {
    const c = sim.coins[i];
    if (c.flightProgress < 1) {
      c.flightProgress = Math.min(1, c.flightProgress + effectiveDt * 2.8);
      if (c.flightProgress >= 1) {
        soundEngine.playCoin();
        emitNoise(sim, c.x, c.y, 215, '#E9C46A', true);
        addCallout(sim, c.x, c.y - 16, 'رنّة قرش!', '#E9C46A');
      }
    } else {
      c.life -= effectiveDt;
      if (c.life <= 0) sim.coins.splice(i, 1);
    }
  }

  // Update dropped/thrown knife flight & Karim-only pickup
  if (sim.droppedKnife) {
    if (sim.droppedKnife.flightProgress < 1) {
      sim.droppedKnife.flightProgress = Math.min(1, sim.droppedKnife.flightProgress + effectiveDt * 4.5);
      if (sim.droppedKnife.flightProgress >= 1) {
        addCallout(sim, sim.droppedKnife.x, sim.droppedKnife.y - 18, 'السكين وقع هنا', '#E9C46A');
      }
    } else {
      const karim = sim.heroes.find((h) => h.id === 'karim' && h.hp > 0);
      if (karim && dist(karim.x, karim.y, sim.droppedKnife.x, sim.droppedKnife.y) <= 28) {
        karim.hasKnife = true;
        sim.droppedKnife = null;
        soundEngine.playKnifePickup();
        addCallout(sim, karim.x, karim.y - 28, 'التقط السكين!', '#8AB17D');
        callbacks.onCommentary(
          karim.nameAr,
          'أهو كده! السكين رجع في إيدي، جاهزين نكمّل ع الهادي.',
          '#E9C46A'
        );
      }
    }
  }

  // Update Heroes
  for (const hero of sim.heroes) {
    if (hero.hp <= 0) continue;
    hero.hitFlash = Math.max(0, hero.hitFlash - dt * 3.5);
    if (hero.disguiseTimer > 0) {
      hero.disguiseTimer = Math.max(0, hero.disguiseTimer - effectiveDt);
    }
    for (const k of Object.keys(hero.cooldowns)) {
      if (hero.cooldowns[k] > 0) {
        hero.cooldowns[k] = Math.max(0, hero.cooldowns[k] - effectiveDt);
      }
    }

    // Track pending ability enemy target live
    if (hero.pendingAbility) {
      const def = getAbilityDef(hero, hero.pendingAbility.id);
      if (def) {
        let tx = hero.pendingAbility.targetX;
        let ty = hero.pendingAbility.targetY;
        let targetEnemy: Outlaw | undefined;
        if (hero.pendingAbility.targetEnemyId) {
          targetEnemy = sim.outlaws.find((o) => o.id === hero.pendingAbility!.targetEnemyId);
          if (!targetEnemy || (def.id !== 'carry' && targetEnemy.state === 'KO')) {
            hero.pendingAbility = null;
          } else {
            tx = targetEnemy.x;
            ty = targetEnemy.y;
            hero.pendingAbility.targetX = tx;
            hero.pendingAbility.targetY = ty;
            hero.moveTarget = clampPointOutsideObstacles(tx, ty, 18, sim.obstacles);
          }
        }
        if (hero.pendingAbility) {
          const d = dist(hero.x, hero.y, tx, ty);
          const needsLos = def.id === 'rifle' || def.id === 'rope' || def.id === 'knife_throw';
          const losOk = !needsLos || hasLineOfSight(hero.x, hero.y, tx, ty, sim.obstacles);
          if (d <= def.range && losOk) {
            executeAbilityInRange(sim, hero, def, tx, ty, targetEnemy, callbacks);
          }
        }
      }
    }

    // Move hero toward moveTarget
    if (hero.moveTarget) {
      const dx = hero.moveTarget.x - hero.x;
      const dy = hero.moveTarget.y - hero.y;
      const d = Math.hypot(dx, dy);
      if (d < 6) {
        hero.moveTarget = null;
        hero.running = false;
        hero.vx = 0;
        hero.vy = 0;
      } else {
        let spd = hero.speed;
        if (hero.crouched) spd *= 0.65;
        else if (hero.running) spd *= 1.48;
        if (hero.carryingEnemyId) spd *= 0.72;

        const step = Math.min(d, spd * effectiveDt);
        const nx = hero.x + (dx / d) * step;
        const ny = hero.y + (dy / d) * step;
        const resolved = clampPointOutsideObstacles(nx, ny, 14, sim.obstacles);
        hero.vx = (resolved.x - hero.x) / Math.max(0.001, effectiveDt);
        hero.vy = (resolved.y - hero.y) / Math.max(0.001, effectiveDt);
        hero.x = resolved.x;
        hero.y = resolved.y;
        hero.angle = lerpAngle(hero.angle, Math.atan2(dy, dx), effectiveDt * 12);
        hero.animTime += effectiveDt * (hero.running ? 11 : 7);

        // Footstep noise while running
        if (hero.running && !tacticalSlowMo) {
          sim.footstepTimers[hero.id] = (sim.footstepTimers[hero.id] || 0) - effectiveDt;
          if (sim.footstepTimers[hero.id] <= 0) {
            sim.footstepTimers[hero.id] = 0.55;
            emitNoise(sim, hero.x, hero.y, 100, 'rgba(244,162,97,0.45)', false);
          }
        }
      }
    } else {
      hero.vx = 0;
      hero.vy = 0;
      hero.running = false;
    }

    // Update bush & shadow states
    hero.inBush = isPointInBush(hero.x, hero.y, sim.hidingZones);
    hero.inShadow = isPointInShadow(hero.x, hero.y, sim.hidingZones);

    // Update carried body position
    if (hero.carryingEnemyId) {
      const carried = sim.outlaws.find((o) => o.id === hero.carryingEnemyId);
      if (carried) {
        carried.x = hero.x - Math.cos(hero.angle) * 10;
        carried.y = hero.y - Math.sin(hero.angle) * 10;
      }
    }

    // Passive slight recovery when safe & not seen
    if (hero.hp < hero.maxHp && hero.hitFlash <= 0 && !tacticalSlowMo) {
      hero.hp = Math.min(hero.maxHp, hero.hp + effectiveDt * 2.5);
    }
  }

  // Safe Cracking check
  if (!sim.goldCollected) {
    const crackingHero = sim.heroes.find(
      (h) => h.hp > 0 && dist(h.x, h.y, SAFE_POS.x, SAFE_POS.y) <= SAFE_POS.radius + 26
    );
    if (crackingHero && !tacticalSlowMo) {
      sim.safeProgress = Math.min(1, sim.safeProgress + effectiveDt * 0.52);
      if (sim.safeProgress >= 1) {
        sim.goldCollected = true;
        soundEngine.playSafeOpen();
        addCallout(sim, SAFE_POS.x, SAFE_POS.y - 36, 'الذهب معانا!', '#E9C46A');
        callbacks.onGoldCollected();
        callbacks.onCommentary(
          crackingHero.nameAr,
          'فتحنا الخزنة! الدهب في إيدين الأمامير، يلا كلنا على بوابة الخروج!',
          '#E9C46A'
        );
      }
    } else if (!crackingHero && sim.safeProgress > 0 && sim.safeProgress < 1) {
      sim.safeProgress = Math.max(0, sim.safeProgress - effectiveDt * 0.15);
    }
  }

  // Update Outlaws AI & Vision
  for (const outlaw of sim.outlaws) {
    if (outlaw.calloutTimer && outlaw.calloutTimer > 0) {
      outlaw.calloutTimer = Math.max(0, outlaw.calloutTimer - dt);
    }
    if (outlaw.state === 'KO') continue;

    if (outlaw.state === 'STUNNED') {
      if (!outlaw.carriedBy) {
        outlaw.stunTimer -= effectiveDt;
        if (outlaw.stunTimer <= 0) {
          const wasTied = outlaw.tiedUp;
          outlaw.tiedUp = false;
          outlaw.state = 'SUSPICIOUS';
          outlaw.alertMeter = 40;
          outlaw.calloutText = wasTied ? 'أخيراً فكّيت الحبل!' : 'آه... دماغي!';
          outlaw.calloutTimer = 2.0;
        }
      }
      continue;
    }

    // Vision Check against Heroes (3-second grace period at mission start)
    let spottedHero: Hero | null = null;
    let bestFillRate = 0;

    if (sim.stats.elapsedTime >= 3.0) {
      for (const hero of sim.heroes) {
        if (hero.hp <= 0) continue;
        if (hero.disguiseTimer > 0) continue; // Disguised Abdelwahab blends in!

        const d = dist(outlaw.x, outlaw.y, hero.x, hero.y);
        const effectiveRange = hero.inShadow && hero.crouched ? outlaw.visionRange * 0.68 : outlaw.visionRange;

        if (d > effectiveRange) continue;
        if (hero.inBush && hero.crouched && d > 34) continue; // Hidden in bush!

        const angleToHero = Math.atan2(hero.y - outlaw.y, hero.x - outlaw.x);
        const angleDiff = Math.abs(normalizeAngle(angleToHero - outlaw.angle));

        // Very close peripheral awareness (28px) or inside vision cone
        if (d > 28 && angleDiff > outlaw.visionAngle) continue;
        if (!hasLineOfSight(outlaw.x, outlaw.y, hero.x, hero.y, sim.obstacles)) continue;

        const distFactor = 1.45 - (d / effectiveRange) * 0.9;
        let stanceMult = 1.0;
        if (hero.crouched) stanceMult = hero.inShadow ? 0.42 : 0.68;
        else if (hero.running) stanceMult = 1.55;

        const rate = 95 * distFactor * stanceMult;
        if (rate > bestFillRate) {
          bestFillRate = rate;
          spottedHero = hero;
        }
      }
    }

    // Check unhidden bodies if not already alerted
    if (!spottedHero && outlaw.state !== 'ALERT') {
      for (const other of sim.outlaws) {
        if (other.id === outlaw.id) continue;
        if ((other.state !== 'KO' && other.state !== 'STUNNED') || other.hidden || other.carriedBy) continue;
        const d = dist(outlaw.x, outlaw.y, other.x, other.y);
        if (d < 165) {
          const ang = Math.atan2(other.y - outlaw.y, other.x - outlaw.x);
          if (Math.abs(normalizeAngle(ang - outlaw.angle)) <= outlaw.visionAngle * 1.1) {
            if (hasLineOfSight(outlaw.x, outlaw.y, other.x, other.y, sim.obstacles)) {
              if (outlaw.state !== 'INVESTIGATE') {
                outlaw.state = 'INVESTIGATE';
                outlaw.investigatePoint = { x: other.x, y: other.y };
                outlaw.investigateTimer = 5.0;
                outlaw.alertMeter = Math.max(outlaw.alertMeter, 55);
                outlaw.calloutText = 'يا ساتر! صاحبي واقع!';
                outlaw.calloutTimer = 2.2;
                callbacks.onCommentary(outlaw.nameAr, 'إيه ده؟ في واحد مضروب ع الأرض!', '#F4A261');
              }
            }
          }
        }
      }
    }

    if (spottedHero) {
      outlaw.lastSeenHeroId = spottedHero.id;
      outlaw.targetAngle = Math.atan2(spottedHero.y - outlaw.y, spottedHero.x - outlaw.x);
      outlaw.alertMeter = Math.min(100, outlaw.alertMeter + bestFillRate * effectiveDt);

      if (outlaw.alertMeter >= 100 && outlaw.state !== 'ALERT') {
        outlaw.state = 'ALERT';
        outlaw.investigatePoint = { x: spottedHero.x, y: spottedHero.y };
        outlaw.investigateTimer = 8.0;
        sim.stats.alarmsTriggered += 1;
        soundEngine.playAlert();
        outlaw.calloutText = 'امسكوهم!!';
        outlaw.calloutTimer = 2.2;
        callbacks.onAlertTriggered();
        callbacks.onCommentary(outlaw.nameAr, 'الحقونا! الأمامير دخلوا المعسكر!', '#D62828');
      } else if (outlaw.alertMeter >= 25 && outlaw.state === 'PATROL') {
        outlaw.state = 'SUSPICIOUS';
        outlaw.calloutText = 'مين هناك؟';
        outlaw.calloutTimer = 1.4;
      }
    } else {
      // Decay alert meter gradually
      if (outlaw.state === 'ALERT') {
        outlaw.alertMeter = Math.max(0, outlaw.alertMeter - effectiveDt * 12);
        if (outlaw.alertMeter <= 0) {
          outlaw.state = 'INVESTIGATE';
          outlaw.investigateTimer = 4.0;
        }
      } else {
        outlaw.alertMeter = Math.max(0, outlaw.alertMeter - effectiveDt * 22);
        if (outlaw.alertMeter <= 5 && outlaw.state === 'SUSPICIOUS') {
          outlaw.state = 'PATROL';
        }
      }
    }

    // Outlaw Action by State
    if (outlaw.state === 'ALERT') {
      const target =
        sim.heroes.find((h) => h.id === outlaw.lastSeenHeroId && h.hp > 0) ||
        spottedHero;
      if (target) {
        const d = dist(outlaw.x, outlaw.y, target.x, target.y);
        const canShoot =
          d <= outlaw.visionRange + 45 &&
          !(target.inBush && target.crouched && d > 42) &&
          hasLineOfSight(outlaw.x, outlaw.y, target.x, target.y, sim.obstacles);

        outlaw.angle = lerpAngle(outlaw.angle, Math.atan2(target.y - outlaw.y, target.x - outlaw.x), effectiveDt * 9);

        if (canShoot) {
          outlaw.shootCooldown -= effectiveDt;
          if (outlaw.shootCooldown <= 0) {
            outlaw.shootCooldown = 1.15;
            soundEngine.playRifle();
            target.hp = Math.max(0, target.hp - 36);
            target.hitFlash = 1.0;
            sim.tracers.push({
              id: nextId('tr'),
              x1: outlaw.x + Math.cos(outlaw.angle) * 14,
              y1: outlaw.y + Math.sin(outlaw.angle) * 14,
              x2: target.x,
              y2: target.y,
              age: 0,
              duration: 0.2,
              color: '#FF6B6B',
            });
            addCallout(sim, target.x, target.y - 26, 'إصابة!', '#D62828');
            if (target.hp <= 0) {
              sim.stats.lostHeroName = target.nameAr;
              callbacks.onHeroKilled(target.nameAr);
              return 'LOST';
            }
          }
        } else {
          // Chase last known position
          const chasePt = outlaw.investigatePoint || { x: target.x, y: target.y };
          const cd = dist(outlaw.x, outlaw.y, chasePt.x, chasePt.y);
          if (cd > 16) {
            const spd = outlaw.speed * 1.45;
            const nx = outlaw.x + ((chasePt.x - outlaw.x) / cd) * spd * effectiveDt;
            const ny = outlaw.y + ((chasePt.y - outlaw.y) / cd) * spd * effectiveDt;
            const res = clampPointOutsideObstacles(nx, ny, 14, sim.obstacles);
            outlaw.x = res.x;
            outlaw.y = res.y;
            outlaw.animTime += effectiveDt * 9;
          }
        }
      }
    } else if (outlaw.state === 'SUSPICIOUS') {
      outlaw.angle = lerpAngle(outlaw.angle, outlaw.targetAngle, effectiveDt * 6);
    } else if (outlaw.state === 'INVESTIGATE' && outlaw.investigatePoint) {
      const ix = outlaw.investigatePoint.x;
      const iy = outlaw.investigatePoint.y;
      const idist = dist(outlaw.x, outlaw.y, ix, iy);
      if (idist > 20) {
        outlaw.targetAngle = Math.atan2(iy - outlaw.y, ix - outlaw.x);
        outlaw.angle = lerpAngle(outlaw.angle, outlaw.targetAngle, effectiveDt * 6);
        const spd = outlaw.speed * 1.05;
        const nx = outlaw.x + ((ix - outlaw.x) / idist) * spd * effectiveDt;
        const ny = outlaw.y + ((iy - outlaw.y) / idist) * spd * effectiveDt;
        const res = clampPointOutsideObstacles(nx, ny, 14, sim.obstacles);
        outlaw.x = res.x;
        outlaw.y = res.y;
        outlaw.animTime += effectiveDt * 6;
      } else {
        outlaw.investigateTimer -= effectiveDt;
        // Look left & right while investigating
        outlaw.angle = lerpAngle(
          outlaw.angle,
          outlaw.targetAngle + Math.sin(outlaw.investigateTimer * 2.2) * 0.7,
          effectiveDt * 4
        );
        if (outlaw.investigateTimer <= 0) {
          outlaw.state = 'PATROL';
          outlaw.investigatePoint = null;
        }
      }
    } else if (outlaw.state === 'PATROL' && outlaw.patrol.length > 0) {
      const wp = outlaw.patrol[outlaw.patrolIndex];
      const wd = dist(outlaw.x, outlaw.y, wp.x, wp.y);
      if (wd > 8) {
        outlaw.targetAngle = Math.atan2(wp.y - outlaw.y, wp.x - outlaw.x);
        outlaw.angle = lerpAngle(outlaw.angle, outlaw.targetAngle, effectiveDt * 5.5);
        const nx = outlaw.x + ((wp.x - outlaw.x) / wd) * outlaw.speed * effectiveDt;
        const ny = outlaw.y + ((wp.y - outlaw.y) / wd) * outlaw.speed * effectiveDt;
        const res = clampPointOutsideObstacles(nx, ny, 14, sim.obstacles);
        outlaw.x = res.x;
        outlaw.y = res.y;
        outlaw.animTime += effectiveDt * 5.5;
      } else {
        if (wp.lookAngle !== undefined) {
          outlaw.angle = lerpAngle(outlaw.angle, wp.lookAngle, effectiveDt * 3.5);
        }
        outlaw.waitTimer -= effectiveDt;
        if (outlaw.waitTimer <= 0) {
          outlaw.patrolIndex = (outlaw.patrolIndex + 1) % outlaw.patrol.length;
          outlaw.waitTimer = outlaw.patrol[outlaw.patrolIndex].waitTime;
        }
      }
    }
  }

  // Victory Check: Gold collected AND all 4 heroes inside Exit Zone
  if (sim.goldCollected) {
    const allAtExit = sim.heroes.every(
      (h) => h.hp > 0 && dist(h.x, h.y, EXIT_POS.x, EXIT_POS.y) <= EXIT_POS.radius + 14
    );
    if (allAtExit) {
      soundEngine.playVictory();
      callbacks.onMissionWon();
      return 'WON';
    }
  }

  return 'CONTINUE';
}
