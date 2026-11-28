import { EXIT_POS, SAFE_POS, WORLD_HEIGHT, WORLD_WIDTH } from '../data/mission1';
import { DroppedKnife, Hero, HeroId, HidingZone, Lantern, Obstacle, Outlaw } from '../types/game';
import { castVisionRay, getAbilityDef, hasLineOfSight, SimulationState } from './stealthEngine';

export interface RenderParams {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  camera: { x: number; y: number; zoom: number };
  sim: SimulationState;
  lanterns: Lantern[];
  selectedHeroId: HeroId;
  selectedHeroIds: HeroId[];
  selectionBox: { x1: number; y1: number; x2: number; y2: number } | null;
  activeTargetingAbilityId: string | null;
  aimWorldPos: { x: number; y: number } | null;
  tacticalMode: boolean;
  timeNow: number;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function renderWorld({
  ctx,
  width,
  height,
  camera,
  sim,
  lanterns,
  selectedHeroId,
  selectedHeroIds,
  selectionBox,
  activeTargetingAbilityId,
  aimWorldPos,
  tacticalMode,
  timeNow,
}: RenderParams) {
  ctx.save();
  ctx.fillStyle = '#1E110C';
  ctx.fillRect(0, 0, width, height);

  // Camera transform
  ctx.translate(width / 2, height / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  // 1. Dusty Desert Ground & Sunset Gradient
  const groundGrad = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  groundGrad.addColorStop(0, '#8A4F32');
  groundGrad.addColorStop(0.45, '#A2623D');
  groundGrad.addColorStop(1, '#7D462B');
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Dirt Trails / Roads connecting the camp
  ctx.save();
  ctx.strokeStyle = 'rgba(215, 155, 102, 0.35)';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 76;
  ctx.beginPath();
  ctx.moveTo(185, 1345);
  ctx.lineTo(520, 1220);
  ctx.lineTo(520, 720);
  ctx.lineTo(520, 250);
  ctx.moveTo(520, 1140);
  ctx.lineTo(875, 1140);
  ctx.lineTo(885, 1355);
  ctx.moveTo(220, 740);
  ctx.lineTo(820, 740);
  ctx.stroke();

  // Subtle wagon wheel tracks
  ctx.strokeStyle = 'rgba(72, 34, 18, 0.16)';
  ctx.lineWidth = 4;
  ctx.setLineDash([18, 12]);
  ctx.beginPath();
  ctx.moveTo(506, 1220);
  ctx.lineTo(506, 260);
  ctx.moveTo(534, 1220);
  ctx.lineTo(534, 260);
  ctx.stroke();
  ctx.restore();

  // Boss Courtyard Stone Pad around Safe
  ctx.fillStyle = 'rgba(68, 42, 32, 0.45)';
  drawRoundedRect(ctx, 415, 130, 210, 165, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(233, 196, 106, 0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 2. Shadow Zones (Long dusk building shadows)
  for (const z of sim.hidingZones) {
    if (z.kind !== 'shadow' || !z.w || !z.h) continue;
    ctx.fillStyle = 'rgba(18, 10, 18, 0.42)';
    drawRoundedRect(ctx, z.x - z.w / 2, z.y - z.h / 2, z.w, z.h, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 90, 140, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 3. Warm Lantern Pools
  for (const l of lanterns) {
    const flicker = 1 + Math.sin(timeNow * 7 + l.x) * 0.03;
    const r = l.radius * flicker;
    const lg = ctx.createRadialGradient(l.x, l.y, 4, l.x, l.y, r);
    lg.addColorStop(0, 'rgba(255, 209, 102, 0.34)');
    lg.addColorStop(0.5, 'rgba(244, 162, 97, 0.14)');
    lg.addColorStop(1, 'rgba(244, 162, 97, 0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(l.x, l.y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Exit Extraction Zone
  const exitPulse = 0.5 + 0.5 * Math.sin(timeNow * 4);
  ctx.save();
  ctx.beginPath();
  ctx.arc(EXIT_POS.x, EXIT_POS.y, EXIT_POS.radius, 0, Math.PI * 2);
  ctx.fillStyle = sim.goldCollected
    ? `rgba(42, 157, 143, ${0.22 + exitPulse * 0.18})`
    : 'rgba(233, 196, 106, 0.10)';
  ctx.fill();
  ctx.lineWidth = sim.goldCollected ? 3 : 2;
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = sim.goldCollected ? '#52B788' : 'rgba(233, 196, 106, 0.45)';
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = '700 13px Cairo, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = sim.goldCollected ? '#B7E4C7' : 'rgba(253, 240, 213, 0.65)';
  ctx.fillText(sim.goldCollected ? 'بوابة الهروب (اخرجوا هنا!)' : 'بوابة الخروج', EXIT_POS.x, EXIT_POS.y + 5);
  ctx.restore();

  // 5. Outlaw Vision Cones (Raycasted & Occluded by Buildings/Crates)
  for (const outlaw of sim.outlaws) {
    if (outlaw.state === 'KO' || outlaw.state === 'STUNNED') continue;
    drawVisionCone(ctx, outlaw, sim.obstacles);
  }

  // 6. Noise Ripples
  for (const r of sim.ripples) {
    const p = r.age / r.duration;
    const rad = r.maxRadius * (0.2 + 0.8 * p);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p);
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 7. Safe (الخزنة)
  drawSafe(ctx, sim.safeProgress, sim.goldCollected, timeNow);

  // 8. Obstacles (Buildings, Crates, Barrels, Rocks, Cacti)
  for (const ob of sim.obstacles) {
    drawObstacle(ctx, ob);
  }

  // 9. Downed / KO / Stunned Outlaws on ground (unless carried)
  for (const outlaw of sim.outlaws) {
    if ((outlaw.state === 'KO' || outlaw.state === 'STUNNED') && !outlaw.carriedBy) {
      drawDownedOutlaw(ctx, outlaw, timeNow);
    }
  }

  // 10. Active Targeting Preview (Range & Aim Line & Valid Targets)
  const selectedHero = sim.heroes.find((h) => h.id === selectedHeroId);
  if (selectedHero && activeTargetingAbilityId) {
    const def = getAbilityDef(selectedHero, activeTargetingAbilityId);
    if (def) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(selectedHero.x, selectedHero.y, def.range, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(233, 196, 106, 0.08)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.strokeStyle = '#E9C46A';
      ctx.stroke();
      ctx.setLineDash([]);

      // Aim line for knife_throw (and ranged abilities)
      if (def.id === 'knife_throw' || def.id === 'rifle' || def.id === 'rope' || def.id === 'coin') {
        if (aimWorldPos) {
          let aimX = aimWorldPos.x;
          let aimY = aimWorldPos.y;
          let snappedEnemy = false;

          if (def.targetType === 'enemy') {
            let bestD = 46;
            for (const o of sim.outlaws) {
              if (o.state === 'KO') continue;
              const od = Math.hypot(aimWorldPos.x - o.x, aimWorldPos.y - o.y);
              if (od < bestD) {
                bestD = od;
                aimX = o.x;
                aimY = o.y;
                snappedEnemy = true;
              }
            }
          }

          const dx = aimX - selectedHero.x;
          const dy = aimY - selectedHero.y;
          const d = Math.hypot(dx, dy);
          if (d > def.range && d > 0.001 && !snappedEnemy) {
            aimX = selectedHero.x + (dx / d) * def.range;
            aimY = selectedHero.y + (dy / d) * def.range;
          }

          const inRange = Math.hypot(aimX - selectedHero.x, aimY - selectedHero.y) <= def.range;
          const needsLos = def.id === 'knife_throw' || def.id === 'rifle' || def.id === 'rope';
          const losClear = !needsLos || hasLineOfSight(selectedHero.x, selectedHero.y, aimX, aimY, sim.obstacles);
          const validAim = inRange && losClear;

          ctx.save();
          ctx.beginPath();
          ctx.moveTo(selectedHero.x, selectedHero.y);
          ctx.lineTo(aimX, aimY);
          ctx.strokeStyle = validAim ? '#FFE082' : '#EF233C';
          ctx.lineWidth = snappedEnemy ? 2.8 : 2;
          ctx.setLineDash([6, 4]);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.beginPath();
          ctx.arc(aimX, aimY, snappedEnemy ? 14 : 9, 0, Math.PI * 2);
          ctx.strokeStyle = validAim ? '#FFE082' : '#EF233C';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();
        } else if (def.id === 'knife_throw') {
          // Touch-friendly preview aim lines to enemies within range & clear LOS
          for (const outlaw of sim.outlaws) {
            if (outlaw.state === 'KO') continue;
            const d = Math.hypot(outlaw.x - selectedHero.x, outlaw.y - selectedHero.y);
            if (d <= def.range && hasLineOfSight(selectedHero.x, selectedHero.y, outlaw.x, outlaw.y, sim.obstacles)) {
              ctx.save();
              ctx.beginPath();
              ctx.moveTo(selectedHero.x, selectedHero.y);
              ctx.lineTo(outlaw.x, outlaw.y);
              ctx.strokeStyle = 'rgba(255, 224, 130, 0.55)';
              ctx.lineWidth = 2;
              ctx.setLineDash([6, 4]);
              ctx.stroke();
              ctx.restore();
            }
          }
        }
      }

      // Highlight valid targets
      if (def.targetType === 'enemy') {
        for (const outlaw of sim.outlaws) {
          if (outlaw.state === 'KO') continue;
          const inRange = Math.hypot(outlaw.x - selectedHero.x, outlaw.y - selectedHero.y) <= def.range;
          const needsLos = def.id === 'knife_throw' || def.id === 'rifle' || def.id === 'rope';
          const losOk = !needsLos || hasLineOfSight(selectedHero.x, selectedHero.y, outlaw.x, outlaw.y, sim.obstacles);
          ctx.beginPath();
          ctx.arc(outlaw.x, outlaw.y, 22, 0, Math.PI * 2);
          ctx.strokeStyle = inRange && losOk ? '#E76F51' : 'rgba(233, 196, 106, 0.4)';
          ctx.lineWidth = inRange && losOk ? 2.8 : 2;
          ctx.stroke();
        }
      } else if (def.targetType === 'body') {
        for (const outlaw of sim.outlaws) {
          if ((outlaw.state !== 'KO' && outlaw.state !== 'STUNNED') || outlaw.carriedBy) continue;
          ctx.beginPath();
          ctx.arc(outlaw.x, outlaw.y, 22, 0, Math.PI * 2);
          ctx.strokeStyle = '#8AB17D';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  // 11. Move Target Markers & Queued Tactical Plan Lines
  for (const hero of sim.heroes) {
    if (hero.hp <= 0) continue;
    if (hero.moveTarget) {
      ctx.save();
      ctx.strokeStyle = hero.color;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(hero.x, hero.y);
      ctx.lineTo(hero.moveTarget.x, hero.moveTarget.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(hero.moveTarget.x, hero.moveTarget.y, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (hero.queued) {
      drawQueuedPlan(ctx, hero, sim.outlaws, timeNow);
    }
  }

  // 12. Conscious Outlaws
  for (const outlaw of sim.outlaws) {
    if (outlaw.state !== 'KO' && outlaw.state !== 'STUNNED') {
      drawStandingOutlaw(ctx, outlaw);
    }
  }

  // 13. Heroes
  for (const hero of sim.heroes) {
    if (hero.hp <= 0) continue;
    const isPrimary = hero.id === selectedHeroId;
    const isSelected = selectedHeroIds.includes(hero.id);
    drawHero(ctx, hero, isPrimary, isSelected, sim.outlaws, timeNow);
  }

  // 14. Bushes (drawn above crouched/hidden units with partial transparency when occupied!)
  for (const z of sim.hidingZones) {
    if (z.kind !== 'bush') continue;
    const occupied =
      sim.heroes.some((h) => h.hp > 0 && Math.hypot(h.x - z.x, h.y - z.y) <= z.radius + 8) ||
      sim.outlaws.some((o) => o.hidden && Math.hypot(o.x - z.x, o.y - z.y) <= z.radius + 8);
    drawBush(ctx, z, occupied, timeNow);
  }

  // 15. Coins in flight / on ground & Thrown/Dropped Knife
  for (const c of sim.coins) {
    const t = c.flightProgress;
    const cx = c.startX + (c.x - c.startX) * t;
    const arc = Math.sin(t * Math.PI) * 32;
    const cy = c.startY + (c.y - c.startY) * t - arc;
    ctx.save();
    ctx.fillStyle = '#FFD166';
    ctx.strokeStyle = '#7C3A21';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  if (sim.droppedKnife) {
    drawDroppedKnife(ctx, sim.droppedKnife, timeNow);
  }

  // 16. Bullet Tracers & Rope Throws
  for (const tr of sim.tracers) {
    const p = tr.age / tr.duration;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p);
    ctx.strokeStyle = tr.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(tr.x1, tr.y1);
    ctx.lineTo(tr.x2, tr.y2);
    ctx.stroke();
    ctx.restore();
  }

  for (const rp of sim.ropes) {
    const p = rp.age / rp.duration;
    const fly = Math.min(1, p * 2.2);
    const rx = rp.x1 + (rp.x2 - rp.x1) * fly;
    const ry = rp.y1 + (rp.y2 - rp.y1) * fly;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - Math.max(0, (p - 0.5) * 2));
    ctx.strokeStyle = '#E9C46A';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(rp.x1, rp.y1);
    ctx.quadraticCurveTo(
      (rp.x1 + rx) / 2,
      (rp.y1 + ry) / 2 - 18 * Math.sin(fly * Math.PI),
      rx,
      ry
    );
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rx, ry, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 17. Floating Callouts (Arabic speech & status pops)
  for (const c of sim.callouts) {
    const p = c.age / c.duration;
    const alpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.font = '700 13px Cairo, sans-serif';
    ctx.textAlign = 'center';
    const textW = ctx.measureText(c.text).width;
    ctx.fillStyle = 'rgba(20, 11, 8, 0.82)';
    drawRoundedRect(ctx, c.x - textW / 2 - 8, c.y - p * 18 - 15, textW + 16, 22, 6);
    ctx.fill();
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, c.x, c.y - p * 18);
    ctx.restore();
  }

  // 18. Drag Selection Box (world-space)
  if (selectionBox) {
    const minX = Math.min(selectionBox.x1, selectionBox.x2);
    const minY = Math.min(selectionBox.y1, selectionBox.y2);
    const w = Math.abs(selectionBox.x2 - selectionBox.x1);
    const h = Math.abs(selectionBox.y2 - selectionBox.y1);
    ctx.save();
    ctx.fillStyle = 'rgba(233, 196, 106, 0.14)';
    ctx.strokeStyle = '#E9C46A';
    ctx.lineWidth = 2 / camera.zoom;
    ctx.fillRect(minX, minY, w, h);
    ctx.strokeRect(minX, minY, w, h);
    ctx.restore();
  }

  ctx.restore();

  // Tactical Slow-Motion Vignette Overlay (screen-space)
  if (tacticalMode) {
    ctx.save();
    const vig = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.25,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.75
    );
    vig.addColorStop(0, 'rgba(15, 23, 42, 0.08)');
    vig.addColorStop(1, 'rgba(12, 18, 32, 0.45)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}

function drawVisionCone(ctx: CanvasRenderingContext2D, outlaw: Outlaw, obstacles: Obstacle[]) {
  const rays = 26;
  const startA = outlaw.angle - outlaw.visionAngle;
  const stepA = (outlaw.visionAngle * 2) / rays;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(outlaw.x, outlaw.y);
  for (let i = 0; i <= rays; i++) {
    const pt = castVisionRay(outlaw.x, outlaw.y, startA + stepA * i, outlaw.visionRange, obstacles);
    ctx.lineTo(pt.x, pt.y);
  }
  ctx.closePath();

  let fill = 'rgba(244, 162, 97, 0.21)';
  let stroke = 'rgba(244, 162, 97, 0.48)';
  if (outlaw.state === 'ALERT' || outlaw.alertMeter >= 75) {
    fill = 'rgba(214, 40, 40, 0.34)';
    stroke = 'rgba(255, 92, 92, 0.85)';
  } else if (outlaw.state === 'SUSPICIOUS' || outlaw.state === 'INVESTIGATE' || outlaw.alertMeter >= 25) {
    fill = 'rgba(231, 111, 81, 0.28)';
    stroke = 'rgba(231, 111, 81, 0.72)';
  }

  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = stroke;
  ctx.stroke();
  ctx.restore();
}

function drawSafe(ctx: CanvasRenderingContext2D, progress: number, collected: boolean, timeNow: number) {
  const { x, y } = SAFE_POS;
  ctx.save();
  // Drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  drawRoundedRect(ctx, x - 20, y - 14, 44, 38, 6);
  ctx.fill();

  // Safe iron body
  ctx.fillStyle = collected ? '#4A3B32' : '#2F3640';
  drawRoundedRect(ctx, x - 22, y - 20, 44, 40, 6);
  ctx.fill();
  ctx.strokeStyle = collected ? '#7F6A56' : '#E9C46A';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  if (!collected) {
    // Vault dial
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#E9C46A';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#2F3640';
    ctx.fill();

    // Shimmer beacon
    const pulse = 0.5 + 0.5 * Math.sin(timeNow * 5);
    ctx.beginPath();
    ctx.arc(x, y, 30 + pulse * 6, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(233, 196, 106, ${0.45 - pulse * 0.2})`;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Cracking progress ring
    if (progress > 0) {
      ctx.beginPath();
      ctx.arc(x, y, 32, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
      ctx.strokeStyle = '#52B788';
      ctx.lineWidth = 5;
      ctx.stroke();
    }
  } else {
    ctx.font = '700 11px Cairo, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8AB17D';
    ctx.fillText('مفتوحة', x, y + 4);
  }
  ctx.font = '700 12px Cairo, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FDF0D5';
  ctx.fillText(collected ? 'تم استرداد الذهب' : 'خزنة الذهب', x, y - 28);
  ctx.restore();
}

function drawObstacle(ctx: CanvasRenderingContext2D, ob: Obstacle) {
  ctx.save();
  if (ob.kind === 'building') {
    // 2.5D Isometric-style dusk shadow
    ctx.fillStyle = 'rgba(20, 10, 12, 0.34)';
    ctx.beginPath();
    ctx.moveTo(ob.x + ob.w, ob.y);
    ctx.lineTo(ob.x + ob.w + 26, ob.y + 20);
    ctx.lineTo(ob.x + ob.w + 26, ob.y + ob.h + 22);
    ctx.lineTo(ob.x + 22, ob.y + ob.h + 22);
    ctx.lineTo(ob.x, ob.y + ob.h);
    ctx.closePath();
    ctx.fill();

    // Front adobe wall facade (bottom face for 2.5D depth)
    const wallH = 22;
    ctx.fillStyle = ob.wallColor || '#B56B45';
    ctx.fillRect(ob.x, ob.y + ob.h - wallH, ob.w, wallH);
    ctx.strokeStyle = '#3D1E12';
    ctx.lineWidth = 2;
    ctx.strokeRect(ob.x, ob.y + ob.h - wallH, ob.w, wallH);

    // Pitched Roof
    ctx.fillStyle = ob.roofColor || '#7C3A21';
    drawRoundedRect(ctx, ob.x - 3, ob.y, ob.w + 6, ob.h - wallH + 4, 5);
    ctx.fill();
    ctx.strokeStyle = '#3D1E12';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Roof ridge & timber plank lines
    ctx.strokeStyle = 'rgba(40, 18, 10, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ob.x + 8, ob.y + (ob.h - wallH) / 2);
    ctx.lineTo(ob.x + ob.w - 8, ob.y + (ob.h - wallH) / 2);
    ctx.stroke();

    // Door & warm window glow on front wall
    ctx.fillStyle = '#2B160D';
    ctx.fillRect(ob.x + ob.w / 2 - 11, ob.y + ob.h - 17, 22, 17);
    ctx.fillStyle = '#F4A261';
    ctx.fillRect(ob.x + 18, ob.y + ob.h - 14, 14, 8);
    ctx.fillRect(ob.x + ob.w - 32, ob.y + ob.h - 14, 14, 8);

    if (ob.labelAr) {
      ctx.font = '700 13px Cairo, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(253, 240, 213, 0.85)';
      ctx.fillText(ob.labelAr, ob.x + ob.w / 2, ob.y + (ob.h - wallH) / 2 - 8);
    }
  } else if (ob.kind === 'crate') {
    ctx.fillStyle = 'rgba(20, 10, 8, 0.32)';
    ctx.fillRect(ob.x + 6, ob.y + 6, ob.w, ob.h);
    ctx.fillStyle = '#9C6644';
    ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
    ctx.strokeStyle = '#4A2C18';
    ctx.lineWidth = 2;
    ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);
    ctx.beginPath();
    ctx.moveTo(ob.x + 4, ob.y + 4);
    ctx.lineTo(ob.x + ob.w - 4, ob.y + ob.h - 4);
    ctx.moveTo(ob.x + ob.w - 4, ob.y + 4);
    ctx.lineTo(ob.x + 4, ob.y + ob.h - 4);
    ctx.stroke();
  } else if (ob.kind === 'barrel') {
    const cx = ob.x + ob.w / 2;
    const cy = ob.y + ob.h / 2;
    const r = ob.w / 2;
    ctx.fillStyle = 'rgba(20, 10, 8, 0.32)';
    ctx.beginPath();
    ctx.arc(cx + 5, cy + 5, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7F4F24';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2B1B12';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.58, 0, Math.PI * 2);
    ctx.strokeStyle = '#582F0E';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else if (ob.kind === 'rock') {
    ctx.fillStyle = '#4E2A1E';
    drawRoundedRect(ctx, ob.x, ob.y, ob.w, ob.h, 8);
    ctx.fill();
    ctx.strokeStyle = '#2E1710';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (ob.kind === 'cactus') {
    const cx = ob.x + ob.w / 2;
    const cy = ob.y + ob.h / 2;
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(cx + 6, cy + 6, 12, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3A6B35';
    ctx.beginPath();
    ctx.arc(cx, cy, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx - 10, cy - 3, 5, 0, Math.PI * 2);
    ctx.arc(cx + 10, cy + 2, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBush(ctx: CanvasRenderingContext2D, z: HidingZone, occupied: boolean, timeNow: number) {
  ctx.save();
  ctx.globalAlpha = occupied ? 0.56 : 0.92;
  const sway = Math.sin(timeNow * 1.8 + z.x) * 1.4;
  ctx.fillStyle = 'rgba(20, 12, 8, 0.25)';
  ctx.beginPath();
  ctx.arc(z.x + 5, z.y + 6, z.radius, 0, Math.PI * 2);
  ctx.fill();

  const blobs = [
    { dx: 0, dy: 0, r: z.radius * 0.72, c: '#3D5A38' },
    { dx: -z.radius * 0.36 + sway, dy: -z.radius * 0.2, r: z.radius * 0.52, c: '#4F7344' },
    { dx: z.radius * 0.35 + sway, dy: z.radius * 0.18, r: z.radius * 0.5, c: '#486A3F' },
    { dx: -z.radius * 0.2, dy: z.radius * 0.34, r: z.radius * 0.46, c: '#5B824E' },
  ];
  for (const b of blobs) {
    ctx.fillStyle = b.c;
    ctx.beginPath();
    ctx.arc(z.x + b.dx, z.y + b.dy, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawStandingOutlaw(ctx: CanvasRenderingContext2D, o: Outlaw) {
  ctx.save();
  ctx.translate(o.x, o.y);

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(3, 5, 13, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.rotate(o.angle);

  // Gun barrel
  ctx.fillStyle = '#333';
  ctx.fillRect(6, 3, 14, 3.5);

  // Shoulders / Poncho
  ctx.fillStyle = o.role === 'captain' ? '#7B1E1E' : o.role === 'lookout' ? '#5E3A2E' : '#4A3228';
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1E110C';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Wide-brim Bandit Hat
  ctx.fillStyle = o.role === 'captain' ? '#261414' : '#332018';
  ctx.beginPath();
  ctx.arc(0, 0, o.role === 'captain' ? 11.5 : 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = o.role === 'captain' ? '#E63946' : '#8D5B4C';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();

  // Alert Meter & Status Marker above head
  if (o.alertMeter > 4 || o.state === 'ALERT' || o.state === 'INVESTIGATE') {
    const pct = Math.min(1, o.alertMeter / 100);
    ctx.fillStyle = 'rgba(20, 11, 8, 0.8)';
    drawRoundedRect(ctx, -16, -28, 32, 6, 3);
    ctx.fill();
    ctx.fillStyle = o.state === 'ALERT' ? '#EF233C' : '#F4A261';
    drawRoundedRect(ctx, -15, -27, 30 * pct, 4, 2);
    ctx.fill();

    ctx.font = '800 14px Cairo, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = o.state === 'ALERT' ? '#EF233C' : '#FFD166';
    ctx.fillText(o.state === 'ALERT' ? '!' : '؟', 0, -32);
  }

  if (o.calloutText && o.calloutTimer && o.calloutTimer > 0) {
    ctx.font = '700 11px Cairo, sans-serif';
    ctx.textAlign = 'center';
    const w = ctx.measureText(o.calloutText).width;
    ctx.fillStyle = 'rgba(20, 11, 8, 0.82)';
    drawRoundedRect(ctx, -w / 2 - 6, -54, w + 12, 18, 5);
    ctx.fill();
    ctx.fillStyle = '#FFD166';
    ctx.fillText(o.calloutText, 0, -41);
  }

  ctx.restore();
}

function drawDownedOutlaw(ctx: CanvasRenderingContext2D, o: Outlaw, timeNow: number) {
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.globalAlpha = o.hidden ? 0.45 : 0.92;
  ctx.fillStyle = '#3E2723';
  drawRoundedRect(ctx, -15, -8, 30, 16, 6);
  ctx.fill();
  ctx.strokeStyle = '#1E110C';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  if (o.state === 'STUNNED') {
    if (o.tiedUp) {
      // Coiled rope bindings
      ctx.strokeStyle = '#E9C46A';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-7, -8);
      ctx.lineTo(-4, 8);
      ctx.moveTo(0, -8);
      ctx.lineTo(2, 8);
      ctx.moveTo(6, -8);
      ctx.lineTo(8, 8);
      ctx.stroke();

      ctx.font = '700 10px Cairo, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#C4B5FD';
      ctx.fillText(`مربوط ${Math.ceil(o.stunTimer)}ث`, 0, -13);
    } else {
      // Spinning dizzy stars
      for (let i = 0; i < 3; i++) {
        const a = timeNow * 5 + (i * Math.PI * 2) / 3;
        ctx.fillStyle = '#FFD166';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 10, -14 + Math.sin(a) * 4, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    ctx.font = '700 10px Cairo, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = o.hidden ? '#8AB17D' : '#E76F51';
    ctx.fillText(o.hidden ? 'مخبّى' : 'فاقد الوعي', 0, -13);
  }
  ctx.restore();
}

function drawHero(
  ctx: CanvasRenderingContext2D,
  h: Hero,
  isPrimary: boolean,
  isSelected: boolean,
  outlaws: Outlaw[],
  timeNow: number
) {
  ctx.save();
  ctx.translate(h.x, h.y);

  // Selection ring (primary gets solid pulsing ring, multi-selected gets bright secondary ring)
  if (isSelected) {
    const pulse = isPrimary ? 1 + Math.sin(timeNow * 6) * 0.06 : 1;
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, 20 * pulse, 0, Math.PI * 2);
    ctx.strokeStyle = isPrimary ? h.color : '#FDF0D5';
    ctx.lineWidth = isPrimary ? 2.8 : 2;
    if (!isPrimary) {
      ctx.setLineDash([5, 3]);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Hidden / Disguise aura
  if ((h.inBush || h.inShadow) && h.crouched) {
    ctx.globalAlpha = 0.72;
  }

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(2, 4, h.crouched ? 11 : 13, h.crouched ? 8 : 10, 0, 0, Math.PI * 2);
  ctx.fill();

  const scale = h.crouched ? 0.85 : 1;
  ctx.save();
  ctx.scale(scale, scale);
  ctx.rotate(h.angle);

  // Carrying body on shoulder (Abdelrahman)
  if (h.carryingEnemyId) {
    const body = outlaws.find((o) => o.id === h.carryingEnemyId);
    if (body) {
      ctx.fillStyle = '#4A3228';
      drawRoundedRect(ctx, -14, -14, 18, 28, 6);
      ctx.fill();
    }
  }

  // Weapon / Hero silhouette cues
  if (h.id === 'ahmed') {
    ctx.fillStyle = '#2B2D42';
    ctx.fillRect(6, 2, 18, 3);
  } else if (h.id === 'karim' && h.hasKnife !== false) {
    ctx.fillStyle = '#E5E7EB';
    ctx.fillRect(8, 5, 9, 2.5);
  } else if (h.id === 'ali') {
    ctx.strokeStyle = '#E9C46A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-5, 9, 4.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Hero cloak/body
  ctx.fillStyle = h.hitFlash > 0 ? '#FF4D4D' : h.disguiseTimer > 0 ? '#5E3A2E' : h.color;
  ctx.beginPath();
  ctx.ellipse(0, 0, h.id === 'abdelrahman' ? 14 : 11, h.id === 'abdelrahman' ? 16 : 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#140B08';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Cowboy / Character Hat
  ctx.fillStyle = h.disguiseTimer > 0 ? '#332018' : '#261712';
  ctx.beginPath();
  ctx.arc(0, 0, h.id === 'abdelrahman' ? 9.5 : 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = h.color;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();

  // Disguise timer indicator
  if (h.disguiseTimer > 0) {
    ctx.beginPath();
    ctx.arc(0, 0, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (h.disguiseTimer / 7.0));
    ctx.strokeStyle = '#2A9D8F';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  // Name & HP bar if damaged or selected
  if (isSelected || h.hp < h.maxHp) {
    const pct = Math.max(0, h.hp / h.maxHp);
    ctx.fillStyle = 'rgba(20, 11, 8, 0.8)';
    drawRoundedRect(ctx, -16, -28, 32, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = pct > 0.4 ? '#52B788' : '#EF233C';
    drawRoundedRect(ctx, -15, -27, 30 * pct, 3, 1.5);
    ctx.fill();
  }

  if (isSelected || (h.inBush && h.crouched)) {
    ctx.font = '700 11px Cairo, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = h.inBush && h.crouched ? '#B7E4C7' : '#FDF0D5';
    const label = h.inBush && h.crouched ? 'مختبئ' : h.nameAr.split(' ')[0];
    ctx.fillText(label, 0, -32);
  }

  ctx.restore();
}

function drawQueuedPlan(ctx: CanvasRenderingContext2D, hero: Hero, outlaws: Outlaw[], timeNow: number) {
  const q = hero.queued;
  if (!q) return;
  ctx.save();
  ctx.strokeStyle = '#38BDF8';
  ctx.fillStyle = '#38BDF8';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 5]);

  let fromX = hero.x;
  let fromY = hero.y;

  if (q.moveTarget) {
    ctx.beginPath();
    ctx.moveTo(fromX, fromY);
    ctx.lineTo(q.moveTarget.x, q.moveTarget.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(q.moveTarget.x, q.moveTarget.y, 7 + Math.sin(timeNow * 6) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    fromX = q.moveTarget.x;
    fromY = q.moveTarget.y;
  }

  if (q.ability) {
    let tx = q.ability.targetX;
    let ty = q.ability.targetY;
    if (q.ability.targetEnemyId) {
      const e = outlaws.find((o) => o.id === q.ability!.targetEnemyId);
      if (e) {
        tx = e.x;
        ty = e.y;
      }
    }
    ctx.strokeStyle = '#F4A261';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(fromX, fromY);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(tx, ty, 12, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawDroppedKnife(ctx: CanvasRenderingContext2D, dk: DroppedKnife, timeNow: number) {
  const t = dk.flightProgress;
  const kx = dk.startX + (dk.x - dk.startX) * t;
  const arc = t < 1 ? Math.sin(t * Math.PI) * 20 : 0;
  const ky = dk.startY + (dk.y - dk.startY) * t - arc;
  const rot = t < 1 ? dk.angle + t * Math.PI * 4 : -0.65;

  ctx.save();
  ctx.translate(kx, ky);

  // Soft pulsing glow when lying on the ground
  if (t >= 1) {
    const pulse = 0.5 + 0.5 * Math.sin(timeNow * 4.5);
    const glowR = 20 + pulse * 6;
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, glowR);
    glow.addColorStop(0, 'rgba(255, 224, 130, 0.52)');
    glow.addColorStop(0.55, 'rgba(233, 196, 106, 0.22)');
    glow.addColorStop(1, 'rgba(233, 196, 106, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, glowR, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, 12 + pulse * 3, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255, 224, 130, ${0.5 - pulse * 0.2})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Knife icon (handle + crossguard + gleaming blade)
  ctx.save();
  ctx.rotate(rot);
  // Drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(-9, -1, 19, 4);
  // Handle
  ctx.fillStyle = '#5C3A21';
  ctx.fillRect(-10, -2.5, 6.5, 5);
  // Brass crossguard
  ctx.fillStyle = '#E9C46A';
  ctx.fillRect(-3.8, -4.5, 2.5, 9);
  // Steel blade
  ctx.beginPath();
  ctx.moveTo(-1.3, -2.8);
  ctx.lineTo(9, -1.6);
  ctx.lineTo(12.5, 0);
  ctx.lineTo(9, 1.8);
  ctx.lineTo(-1.3, 2.8);
  ctx.closePath();
  ctx.fillStyle = '#F3F4F6';
  ctx.fill();
  ctx.strokeStyle = '#1E110C';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.restore();

  if (t >= 1) {
    ctx.font = '700 10px Cairo, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFE082';
    ctx.fillText('سكين كريم', 0, -16);
  }

  ctx.restore();
}
