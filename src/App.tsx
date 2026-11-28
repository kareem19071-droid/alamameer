import React, { useCallback, useEffect, useRef, useState } from 'react';
import { LocateFixed, RotateCcw, Volume2, VolumeX, ZoomIn, ZoomOut } from 'lucide-react';
import { AbilityBar } from './components/AbilityBar';
import { BriefingModal } from './components/BriefingModal';
import { Minimap } from './components/Minimap';
import { ResultModal } from './components/ResultModal';
import {
  createHidingZones,
  createInitialHeroes,
  createInitialObstacles,
  createInitialOutlaws,
  createLanterns,
  EXIT_POS,
  SAFE_POS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './data/mission1';
import { renderWorld } from './engine/renderer';
import {
  clampPointOutsideObstacles,
  dist,
  getAbilityDef,
  SimulationState,
  stepSimulation,
  triggerAbility,
  WorldCallbacks,
} from './engine/stealthEngine';
import { DroppedKnife, GamePhase, Hero, HeroId, MissionStats, Outlaw } from './types/game';
import { soundEngine } from './utils/audio';

function createFreshSimulation(): SimulationState {
  return {
    heroes: createInitialHeroes(),
    outlaws: createInitialOutlaws(),
    obstacles: createInitialObstacles(),
    hidingZones: createHidingZones(),
    ripples: [],
    coins: [],
    tracers: [],
    ropes: [],
    droppedKnife: null,
    callouts: [],
    safeProgress: 0,
    goldCollected: false,
    stats: {
      elapsedTime: 0,
      alarmsTriggered: 0,
      outlawsNeutralized: 0,
      bodiesHidden: 0,
      shotsFired: 0,
    },
    footstepTimers: { karim: 0, ahmed: 0, abdelwahab: 0, abdelrahman: 0, ali: 0 },
  };
}

interface CommentaryToast {
  speaker: string;
  text: string;
  color: string;
  id: number;
}

export function App() {
  const [phase, setPhase] = useState<GamePhase>('BRIEFING');
  const [selectedHeroId, setSelectedHeroId] = useState<HeroId>('karim');
  const [selectedHeroIds, setSelectedHeroIds] = useState<HeroId[]>(['karim']);
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [activeTargetingAbilityId, setActiveTargetingAbilityId] = useState<string | null>(null);
  const [tacticalMode, setTacticalMode] = useState(false);
  const [muted, setMuted] = useState(false);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [commentary, setCommentary] = useState<CommentaryToast | null>(null);

  // React snapshot for HUD/Minimap/Modals synced smoothly
  const [hudState, setHudState] = useState<{
    heroes: Hero[];
    outlaws: Outlaw[];
    droppedKnife: DroppedKnife | null;
    goldCollected: boolean;
    stats: MissionStats;
    camera: { x: number; y: number };
    atExitCount: number;
  }>(() => {
    const initial = createFreshSimulation();
    return {
      heroes: initial.heroes,
      outlaws: initial.outlaws,
      droppedKnife: null,
      goldCollected: false,
      stats: initial.stats,
      camera: { x: 185, y: 1295 },
      atExitCount: 0,
    };
  });

  const simRef = useRef<SimulationState>(createFreshSimulation());
  const lanternsRef = useRef(createLanterns());
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const cameraRef = useRef({ x: 185, y: 1295, zoom: 1 });
  const cameraFollowRef = useRef(true);
  const selectedHeroRef = useRef<HeroId>('karim');
  const selectedHeroIdsRef = useRef<HeroId[]>(['karim']);
  const multiSelectModeRef = useRef(false);
  const targetingRef = useRef<string | null>(null);
  const tacticalRef = useRef(false);
  const phaseRef = useRef<GamePhase>('BRIEFING');
  const commentaryTimeoutRef = useRef<number | null>(null);
  const keysPressedRef = useRef<Set<string>>(new Set());
  const keyADownAtRef = useRef<number>(0);
  const selectionBoxRef = useRef<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const aimWorldPosRef = useRef<{ x: number; y: number } | null>(null);
  const lastCanvasHeroClickRef = useRef<{ id: HeroId; time: number } | null>(null);
  const mouseHoverRef = useRef<{
    active: boolean;
    x: number;
    y: number;
    width: number;
    height: number;
  }>({ active: false, x: 0, y: 0, width: 0, height: 0 });

  // Sync refs
  selectedHeroRef.current = selectedHeroId;
  selectedHeroIdsRef.current = selectedHeroIds;
  multiSelectModeRef.current = multiSelectMode;
  targetingRef.current = activeTargetingAbilityId;
  tacticalRef.current = tacticalMode;
  phaseRef.current = phase;

  const pushCommentary = useCallback((speaker: string, text: string, color = '#E9C46A') => {
    const id = Date.now() + Math.random();
    setCommentary({ speaker, text, color, id });
    if (commentaryTimeoutRef.current) window.clearTimeout(commentaryTimeoutRef.current);
    commentaryTimeoutRef.current = window.setTimeout(() => {
      setCommentary((curr) => (curr && curr.id === id ? null : curr));
    }, 3600);
  }, []);

  const callbacksRef = useRef<WorldCallbacks>({
    onCommentary: (speaker, text, color) => pushCommentary(speaker, text, color),
    onAlertTriggered: () => {},
    onHeroKilled: () => setPhase('LOST'),
    onGoldCollected: () => {},
    onMissionWon: () => setPhase('WON'),
  });

  callbacksRef.current = {
    onCommentary: (speaker, text, color) => pushCommentary(speaker, text, color),
    onAlertTriggered: () => {},
    onHeroKilled: () => setPhase('LOST'),
    onGoldCollected: () => {},
    onMissionWon: () => setPhase('WON'),
  };

  const resetGame = useCallback(
    (startImmediately: boolean) => {
      const fresh = createFreshSimulation();
      simRef.current = fresh;
      cameraRef.current = { x: 185, y: 1295, zoom: zoomLevel };
      cameraFollowRef.current = true;
      selectionBoxRef.current = null;
      aimWorldPosRef.current = null;
      setSelectedHeroId('karim');
      setSelectedHeroIds(['karim']);
      setMultiSelectMode(false);
      setActiveTargetingAbilityId(null);
      setTacticalMode(false);
      setPhase(startImmediately ? 'PLAYING' : 'BRIEFING');
      setHudState({
        heroes: fresh.heroes.map((h) => ({ ...h })),
        outlaws: fresh.outlaws.map((o) => ({ ...o })),
        droppedKnife: null,
        goldCollected: false,
        stats: { ...fresh.stats },
        camera: { x: 185, y: 1295 },
        atExitCount: 0,
      });
      if (startImmediately) {
        soundEngine.unlock();
        pushCommentary('كريم', 'يلا يا أمامير، الخزنة في المقر الشمالي. امشوا في الظل!', '#E9C46A');
      }
    },
    [pushCommentary, zoomLevel]
  );

  // Main requestAnimationFrame Loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAcc = 0;

    const loop = (now: number) => {
      const rawDt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const sim = simRef.current;
      if (phaseRef.current === 'PLAYING') {
        const result = stepSimulation(sim, rawDt, tacticalRef.current, callbacksRef.current);
        if (result === 'WON') {
          setPhase('WON');
        } else if (result === 'LOST') {
          soundEngine.playDefeat();
          setPhase('LOST');
        }
      }

      // Keyboard WASD / Arrow keys & Mouse Edge Scrolling Camera Panning
      if (phaseRef.current === 'PLAYING') {
        const keys = keysPressedRef.current;
        let panX = 0;
        let panY = 0;

        // KeyA pans left only if held >= 180ms so quick 'A' tap selects all 5 cleanly without camera jump
        const keyAHeldForPan = keys.has('KeyA') && performance.now() - keyADownAtRef.current >= 180;
        if (keyAHeldForPan || keys.has('ArrowLeft')) panX -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) panX += 1;
        if (keys.has('KeyW') || keys.has('ArrowUp')) panY -= 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) panY += 1;

        if (panX !== 0 || panY !== 0) {
          const len = Math.hypot(panX, panY);
          const keySpeed = (440 / cameraRef.current.zoom) * rawDt;
          cameraFollowRef.current = false;
          cameraRef.current.x += (panX / len) * keySpeed;
          cameraRef.current.y += (panY / len) * keySpeed;
        } else if (mouseHoverRef.current.active && !gestureRef.current.active) {
          const mh = mouseHoverRef.current;
          const edgeZone = 60;
          let edgeVx = 0;
          let edgeVy = 0;

          if (mh.x >= 0 && mh.x < edgeZone) {
            edgeVx = -((edgeZone - mh.x) / edgeZone);
          } else if (mh.x <= mh.width && mh.x > mh.width - edgeZone) {
            edgeVx = (mh.x - (mh.width - edgeZone)) / edgeZone;
          }

          if (mh.y >= 0 && mh.y < edgeZone) {
            edgeVy = -((edgeZone - mh.y) / edgeZone);
          } else if (mh.y <= mh.height && mh.y > mh.height - edgeZone) {
            edgeVy = (mh.y - (mh.height - edgeZone)) / edgeZone;
          }

          if (edgeVx !== 0 || edgeVy !== 0) {
            const maxEdgeSpeed = (500 / cameraRef.current.zoom) * rawDt;
            cameraFollowRef.current = false;
            cameraRef.current.x += edgeVx * maxEdgeSpeed;
            cameraRef.current.y += edgeVy * maxEdgeSpeed;
          }
        }
      }

      // Smooth camera follow
      if (cameraFollowRef.current) {
        const activeHero = sim.heroes.find((h) => h.id === selectedHeroRef.current);
        if (activeHero) {
          cameraRef.current.x += (activeHero.x - cameraRef.current.x) * Math.min(1, rawDt * 6.5);
          cameraRef.current.y += (activeHero.y - cameraRef.current.y) * Math.min(1, rawDt * 6.5);
        }
      }
      cameraRef.current.x = Math.max(120, Math.min(WORLD_WIDTH - 120, cameraRef.current.x));
      cameraRef.current.y = Math.max(160, Math.min(WORLD_HEIGHT - 160, cameraRef.current.y));

      // Render Canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = window.devicePixelRatio || 1;
          const logicalW = canvas.width / dpr;
          const logicalH = canvas.height / dpr;
          ctx.save();
          ctx.scale(dpr, dpr);
          renderWorld({
            ctx,
            width: logicalW,
            height: logicalH,
            camera: cameraRef.current,
            sim,
            lanterns: lanternsRef.current,
            selectedHeroId: selectedHeroRef.current,
            selectedHeroIds: selectedHeroIdsRef.current,
            selectionBox: selectionBoxRef.current,
            activeTargetingAbilityId: targetingRef.current,
            aimWorldPos: aimWorldPosRef.current,
            tacticalMode: tacticalRef.current,
            timeNow: now / 1000,
          });
          ctx.restore();
        }
      }

      // Sync React HUD ~10 times/sec (keeps React ultra fast)
      hudSyncAcc += rawDt;
      if (hudSyncAcc >= 0.1) {
        hudSyncAcc = 0;
        const atExitCount = sim.heroes.filter(
          (h) => h.hp > 0 && dist(h.x, h.y, EXIT_POS.x, EXIT_POS.y) <= EXIT_POS.radius + 14
        ).length;
        setHudState({
          heroes: sim.heroes.map((h) => ({ ...h, cooldowns: { ...h.cooldowns }, ammo: { ...h.ammo } })),
          outlaws: sim.outlaws.map((o) => ({ ...o })),
          droppedKnife: sim.droppedKnife ? { ...sim.droppedKnife } : null,
          goldCollected: sim.goldCollected,
          stats: { ...sim.stats },
          camera: { x: cameraRef.current.x, y: cameraRef.current.y },
          atExitCount,
        });
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // ResizeObserver for sharp DPR canvas
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);
    return () => ro.disconnect();
  }, []);

  // Pointer Interaction State for Touch + Mouse (Edge scroll, Drag Pan, Box Select, Left/Right Click)
  const gestureRef = useRef<{
    active: boolean;
    pointerId: number;
    pointerType: string;
    button: number;
    shiftKey: boolean;
    ctrlKey: boolean;
    startedOnHero: boolean;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    dragging: boolean;
    boxSelecting: boolean;
    longPressFired: boolean;
    timerId: number | null;
  }>({
    active: false,
    pointerId: -1,
    pointerType: 'touch',
    button: 0,
    shiftKey: false,
    ctrlKey: false,
    startedOnHero: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    dragging: false,
    boxSelecting: false,
    longPressFired: false,
    timerId: null,
  });

  const screenToWorld = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const cam = cameraRef.current;
    return {
      x: (sx - rect.width / 2) / cam.zoom + cam.x,
      y: (sy - rect.height / 2) / cam.zoom + cam.y,
    };
  };

  const selectSingleHero = useCallback((id: HeroId) => {
    setSelectedHeroId(id);
    setSelectedHeroIds([id]);
    setActiveTargetingAbilityId(null);
    cameraFollowRef.current = true;
  }, []);

  const toggleHeroInSelection = useCallback((id: HeroId) => {
    const current = selectedHeroIdsRef.current;
    if (current.includes(id)) {
      if (current.length <= 1) return;
      const next = current.filter((hId) => hId !== id);
      setSelectedHeroIds(next);
      if (selectedHeroRef.current === id) {
        setSelectedHeroId(next[0]);
      }
    } else {
      setSelectedHeroIds([...current, id]);
      setSelectedHeroId(id);
    }
    setActiveTargetingAbilityId(null);
  }, []);

  const selectAllHeroes = useCallback(() => {
    const aliveIds = simRef.current.heroes.filter((h) => h.hp > 0).map((h) => h.id);
    if (aliveIds.length === 0) return;
    setSelectedHeroIds(aliveIds);
    if (!aliveIds.includes(selectedHeroRef.current)) {
      setSelectedHeroId(aliveIds[0]);
    }
    setActiveTargetingAbilityId(null);
    soundEngine.playTap();
  }, []);

  const clearToSingleHero = useCallback(() => {
    const primary = selectedHeroRef.current;
    setSelectedHeroIds([primary]);
    setActiveTargetingAbilityId(null);
    soundEngine.playTap();
  }, []);

  const issueMoveOrder = (wx: number, wy: number, running: boolean) => {
    const sim = simRef.current;
    const selectedList = sim.heroes.filter(
      (h) => h.hp > 0 && selectedHeroIdsRef.current.includes(h.id)
    );
    if (selectedList.length === 0) return;

    // Order primary hero first so index 0 takes the center spot
    selectedList.sort((a, b) =>
      a.id === selectedHeroRef.current ? -1 : b.id === selectedHeroRef.current ? 1 : 0
    );

    // Snap near safe if tapping safe directly
    let baseX = wx;
    let baseY = wy;
    if (!sim.goldCollected && dist(wx, wy, SAFE_POS.x, SAFE_POS.y) < 38) {
      baseX = SAFE_POS.x;
      baseY = SAFE_POS.y + 38;
    }

    const total = selectedList.length;
    selectedList.forEach((hero, idx) => {
      let ox = 0;
      let oy = 0;
      if (total === 2) {
        ox = idx === 0 ? -18 : 18;
      } else if (total > 2 && idx > 0) {
        const ringAngle = ((idx - 1) / (total - 1)) * Math.PI * 2 - Math.PI / 2;
        const radius = total >= 4 ? 36 : 30;
        ox = Math.cos(ringAngle) * radius;
        oy = Math.sin(ringAngle) * radius;
      }

      const clamped = clampPointOutsideObstacles(baseX + ox, baseY + oy, 15, sim.obstacles);

      if (tacticalRef.current) {
        hero.queued = {
          ...(hero.queued || {}),
          moveTarget: { x: clamped.x, y: clamped.y, running },
        };
      } else {
        hero.moveTarget = clamped;
        hero.pendingAbility = null;
        hero.running = running;
        if (running) hero.crouched = false;
      }
    });

    if (!tacticalRef.current) {
      const primaryColor = selectedList[0].color;
      sim.ripples.push({
        id: `mv_${Date.now()}`,
        x: baseX,
        y: baseY,
        maxRadius: running ? 32 : total > 1 ? 28 : 20,
        age: 0,
        duration: 0.4,
        color: running ? '#F4A261' : primaryColor,
      });
    }
    soundEngine.playTap();
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phaseRef.current !== 'PLAYING') return;
    soundEngine.unlock();
    e.currentTarget.setPointerCapture(e.pointerId);

    if (gestureRef.current.timerId) {
      window.clearTimeout(gestureRef.current.timerId);
    }

    const startX = e.clientX;
    const startY = e.clientY;
    const worldStart = screenToWorld(startX, startY);
    const isMouse = e.pointerType === 'mouse';
    const isPanButton = isMouse && (e.button === 1 || e.button === 2);
    const startedOnHero = simRef.current.heroes.some(
      (h) => h.hp > 0 && dist(worldStart.x, worldStart.y, h.x, h.y) <= 24
    );

    gestureRef.current = {
      active: true,
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      button: e.button,
      shiftKey: e.shiftKey,
      ctrlKey: e.ctrlKey || e.metaKey,
      startedOnHero,
      startX,
      startY,
      lastX: startX,
      lastY: startY,
      dragging: false,
      boxSelecting: false,
      longPressFired: false,
      timerId: isPanButton
        ? null
        : window.setTimeout(() => {
            if (
              gestureRef.current.active &&
              !gestureRef.current.dragging &&
              !gestureRef.current.boxSelecting &&
              !targetingRef.current
            ) {
              gestureRef.current.longPressFired = true;
              const world = screenToWorld(startX, startY);
              issueMoveOrder(world.x, world.y, true);
              const sim = simRef.current;
              sim.callouts.push({
                id: `run_${Date.now()}`,
                x: world.x,
                y: world.y - 12,
                text: 'جري سريع!',
                color: '#F4A261',
                age: 0,
                duration: 1.0,
              });
            }
          }, 280),
    };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    aimWorldPosRef.current = screenToWorld(e.clientX, e.clientY);
    if (e.pointerType === 'mouse') {
      const rect = e.currentTarget.getBoundingClientRect();
      mouseHoverRef.current = {
        active: true,
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        width: rect.width,
        height: rect.height,
      };
    }

    const g = gestureRef.current;
    if (!g.active || g.pointerId !== e.pointerId) return;

    const dxTotal = e.clientX - g.startX;
    const dyTotal = e.clientY - g.startY;
    const isMousePan = g.pointerType === 'mouse' && (g.button === 1 || g.button === 2);
    const isMouseBox =
      g.pointerType === 'mouse' && g.button === 0 && !g.startedOnHero && !targetingRef.current;
    const isTouchDrag = g.pointerType !== 'mouse';
    const dragThreshold = isMousePan ? 5 : 10;

    if (!g.dragging && !g.boxSelecting && Math.hypot(dxTotal, dyTotal) > dragThreshold) {
      if (isMousePan || isTouchDrag) {
        g.dragging = true;
      } else if (isMouseBox) {
        g.boxSelecting = true;
      }
      if (g.timerId) {
        window.clearTimeout(g.timerId);
        g.timerId = null;
      }
    }

    if (g.boxSelecting) {
      const wStart = screenToWorld(g.startX, g.startY);
      const wCurr = screenToWorld(e.clientX, e.clientY);
      selectionBoxRef.current = { x1: wStart.x, y1: wStart.y, x2: wCurr.x, y2: wCurr.y };
    } else if (g.dragging && (isMousePan || isTouchDrag)) {
      const dx = (e.clientX - g.lastX) / cameraRef.current.zoom;
      const dy = (e.clientY - g.lastY) / cameraRef.current.zoom;
      cameraFollowRef.current = false;
      cameraRef.current.x = Math.max(120, Math.min(WORLD_WIDTH - 120, cameraRef.current.x - dx));
      cameraRef.current.y = Math.max(160, Math.min(WORLD_HEIGHT - 160, cameraRef.current.y - dy));
    }

    g.lastX = e.clientX;
    g.lastY = e.clientY;
  };

  const handleCanvasPointerLeave = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'mouse') {
      mouseHoverRef.current.active = false;
      aimWorldPosRef.current = null;
    }
  };

  const handleCanvasWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (phaseRef.current !== 'PLAYING') return;
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    const nextZoom = Math.max(0.7, Math.min(1.8, Number((cameraRef.current.zoom * factor).toFixed(2))));
    cameraRef.current.zoom = nextZoom;
    setZoomLevel(nextZoom);
  };

  const handleRightClickAction = (world: { x: number; y: number }) => {
    // 1. Cancel ability targeting if active
    if (targetingRef.current) {
      setActiveTargetingAbilityId(null);
      soundEngine.playTap();
      return;
    }

    const sim = simRef.current;
    const hero = sim.heroes.find((h) => h.id === selectedHeroRef.current);
    if (!hero || hero.hp <= 0) return;

    // 2. Quick command on conscious outlaw or downed body
    let clickedOutlaw: Outlaw | null = null;
    let bestD = 40;
    for (const o of sim.outlaws) {
      const d = dist(world.x, world.y, o.x, o.y);
      if (d < bestD) {
        bestD = d;
        clickedOutlaw = o;
      }
    }

    if (clickedOutlaw) {
      if (clickedOutlaw.state !== 'KO' && clickedOutlaw.state !== 'STUNNED') {
        const primaryId =
          hero.id === 'karim'
            ? hero.hasKnife === false
              ? 'karim_punch'
              : 'knife'
            : hero.id === 'ahmed'
            ? 'rifle'
            : hero.id === 'abdelrahman'
            ? 'punch'
            : hero.id === 'ali'
            ? 'rope'
            : 'coin';
        if (tacticalRef.current) {
          hero.queued = {
            ...(hero.queued || {}),
            ability: {
              id: primaryId,
              targetX: clickedOutlaw.x,
              targetY: clickedOutlaw.y,
              targetEnemyId: primaryId === 'coin' ? undefined : clickedOutlaw.id,
            },
          };
          soundEngine.playTap();
        } else {
          triggerAbility(
            sim,
            hero,
            primaryId,
            clickedOutlaw.x,
            clickedOutlaw.y,
            primaryId === 'coin' ? undefined : clickedOutlaw.id,
            callbacksRef.current
          );
        }
        return;
      } else if (hero.id === 'abdelrahman' && !hero.carryingEnemyId && !clickedOutlaw.carriedBy) {
        if (tacticalRef.current) {
          hero.queued = {
            ...(hero.queued || {}),
            ability: {
              id: 'carry',
              targetX: clickedOutlaw.x,
              targetY: clickedOutlaw.y,
              targetEnemyId: clickedOutlaw.id,
            },
          };
          soundEngine.playTap();
        } else {
          triggerAbility(sim, hero, 'carry', clickedOutlaw.x, clickedOutlaw.y, clickedOutlaw.id, callbacksRef.current);
        }
        return;
      }
    }

    // Quick right-click on dropped knife sends Karim running to pick it up
    if (sim.droppedKnife && sim.droppedKnife.flightProgress >= 1 && dist(world.x, world.y, sim.droppedKnife.x, sim.droppedKnife.y) <= 28) {
      const karim = sim.heroes.find((h) => h.id === 'karim' && h.hp > 0);
      if (karim) {
        selectSingleHero('karim');
        karim.moveTarget = { x: sim.droppedKnife.x, y: sim.droppedKnife.y };
        karim.pendingAbility = null;
        karim.running = true;
        karim.crouched = false;
        soundEngine.playTap();
        return;
      }
    }

    // 3. Otherwise cancel queued tactical action (if in tactical mode and clicking near hero) or quick run command
    if (tacticalRef.current && hero.queued && dist(world.x, world.y, hero.x, hero.y) < 32) {
      hero.queued = null;
      soundEngine.playTap();
      return;
    }

    issueMoveOrder(world.x, world.y, true);
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const g = gestureRef.current;
    if (!g.active || g.pointerId !== e.pointerId) return;
    if (g.timerId) {
      window.clearTimeout(g.timerId);
      g.timerId = null;
    }
    const wasDragging = g.dragging;
    const wasBoxSelecting = g.boxSelecting;
    const wasLongPress = g.longPressFired;
    const isMouse = g.pointerType === 'mouse';
    const button = g.button;
    const shiftRun = g.shiftKey;
    const modToggle = g.shiftKey || g.ctrlKey;
    g.active = false;
    g.boxSelecting = false;

    if (wasBoxSelecting) {
      const box = selectionBoxRef.current;
      selectionBoxRef.current = null;
      if (box && phaseRef.current === 'PLAYING') {
        const minX = Math.min(box.x1, box.x2);
        const maxX = Math.max(box.x1, box.x2);
        const minY = Math.min(box.y1, box.y2);
        const maxY = Math.max(box.y1, box.y2);
        const inside = simRef.current.heroes.filter(
          (h) => h.hp > 0 && h.x >= minX - 12 && h.x <= maxX + 12 && h.y >= minY - 12 && h.y <= maxY + 12
        );
        if (inside.length > 0) {
          setSelectedHeroIds(inside.map((h) => h.id));
          setSelectedHeroId(inside[0].id);
          setActiveTargetingAbilityId(null);
          soundEngine.playTap();
        }
      }
      return;
    }

    if (wasDragging || wasLongPress || phaseRef.current !== 'PLAYING') return;

    const world = screenToWorld(e.clientX, e.clientY);

    // Handle Right-Click quick action / cancel
    if (isMouse && button === 2) {
      handleRightClickAction(world);
      return;
    }

    // Ignore middle-click release without drag
    if (isMouse && button === 1) {
      return;
    }

    const sim = simRef.current;
    const currentAbilityId = targetingRef.current;

    // If targeting an ability
    if (currentAbilityId) {
      const hero = sim.heroes.find((h) => h.id === selectedHeroRef.current);
      const def = hero ? getAbilityDef(hero, currentAbilityId) : undefined;
      if (hero && def) {
        if (def.targetType === 'enemy') {
          let bestEnemy: Outlaw | null = null;
          let bestD = 46;
          for (const o of sim.outlaws) {
            if (o.state === 'KO') continue;
            const d = dist(world.x, world.y, o.x, o.y);
            if (d < bestD) {
              bestD = d;
              bestEnemy = o;
            }
          }
          if (bestEnemy) {
            if (tacticalRef.current) {
              hero.queued = {
                ...(hero.queued || {}),
                ability: {
                  id: def.id,
                  targetX: bestEnemy.x,
                  targetY: bestEnemy.y,
                  targetEnemyId: bestEnemy.id,
                },
              };
              soundEngine.playTap();
            } else {
              triggerAbility(sim, hero, def.id, bestEnemy.x, bestEnemy.y, bestEnemy.id, callbacksRef.current);
            }
            setActiveTargetingAbilityId(null);
            return;
          } else {
            sim.callouts.push({
              id: `hint_${Date.now()}`,
              x: world.x,
              y: world.y - 10,
              text: 'اضغط على حارس!',
              color: '#F4A261',
              age: 0,
              duration: 1.1,
            });
            setActiveTargetingAbilityId(null);
            return;
          }
        } else if (def.targetType === 'body') {
          let bestBody: Outlaw | null = null;
          let bestD = 48;
          for (const o of sim.outlaws) {
            if ((o.state !== 'KO' && o.state !== 'STUNNED') || o.carriedBy) continue;
            const d = dist(world.x, world.y, o.x, o.y);
            if (d < bestD) {
              bestD = d;
              bestBody = o;
            }
          }
          if (bestBody) {
            if (tacticalRef.current) {
              hero.queued = {
                ...(hero.queued || {}),
                ability: {
                  id: def.id,
                  targetX: bestBody.x,
                  targetY: bestBody.y,
                  targetEnemyId: bestBody.id,
                },
              };
              soundEngine.playTap();
            } else {
              triggerAbility(sim, hero, def.id, bestBody.x, bestBody.y, bestBody.id, callbacksRef.current);
            }
            setActiveTargetingAbilityId(null);
            return;
          } else {
            setActiveTargetingAbilityId(null);
            return;
          }
        } else if (def.targetType === 'ground') {
          if (tacticalRef.current) {
            hero.queued = {
              ...(hero.queued || {}),
              ability: { id: def.id, targetX: world.x, targetY: world.y },
            };
            soundEngine.playTap();
          } else {
            triggerAbility(sim, hero, def.id, world.x, world.y, undefined, callbacksRef.current);
          }
          setActiveTargetingAbilityId(null);
          return;
        }
      }
      setActiveTargetingAbilityId(null);
      return;
    }

    // Tap / Left-Click on a Hero directly on canvas to select (double-click = all, shift/ctrl/multi = toggle)
    for (const h of sim.heroes) {
      if (h.hp <= 0) continue;
      if (dist(world.x, world.y, h.x, h.y) <= 24) {
        const nowTs = performance.now();
        const prevClick = lastCanvasHeroClickRef.current;
        lastCanvasHeroClickRef.current = { id: h.id, time: nowTs };

        if (prevClick && prevClick.id === h.id && nowTs - prevClick.time < 340) {
          selectAllHeroes();
          return;
        }
        if (modToggle || multiSelectModeRef.current) {
          toggleHeroInSelection(h.id);
        } else {
          selectSingleHero(h.id);
        }
        soundEngine.playTap();
        return;
      }
    }

    // Tap / Left-Click on dropped knife directly on canvas sends Karim to pick it up
    if (
      sim.droppedKnife &&
      sim.droppedKnife.flightProgress >= 1 &&
      dist(world.x, world.y, sim.droppedKnife.x, sim.droppedKnife.y) <= 26
    ) {
      handlePickupKnife();
      return;
    }

    // Normal / Group move order (Shift+Click runs on PC)
    issueMoveOrder(world.x, world.y, shiftRun);
  };

  const handlePickupKnife = useCallback(() => {
    const sim = simRef.current;
    const dk = sim.droppedKnife;
    const karim = sim.heroes.find((h) => h.id === 'karim' && h.hp > 0);
    if (!dk || dk.flightProgress < 1 || !karim) return;

    selectSingleHero('karim');

    if (dist(karim.x, karim.y, dk.x, dk.y) <= 28) {
      karim.hasKnife = true;
      sim.droppedKnife = null;
      soundEngine.playKnifePickup();
      pushCommentary(karim.nameAr, 'أهو كده! السكين رجع في إيدي، جاهزين نكمّل ع الهادي.', '#E9C46A');
      return;
    }

    if (tacticalRef.current) {
      karim.queued = {
        ...(karim.queued || {}),
        moveTarget: { x: dk.x, y: dk.y, running: false },
      };
    } else {
      karim.moveTarget = { x: dk.x, y: dk.y };
      karim.pendingAbility = null;
      karim.running = false;
      sim.ripples.push({
        id: `kp_${Date.now()}`,
        x: dk.x,
        y: dk.y,
        maxRadius: 24,
        age: 0,
        duration: 0.45,
        color: '#E9C46A',
      });
    }
    soundEngine.playTap();
  }, [pushCommentary, selectSingleHero]);

  const handleSelectHero = (id: HeroId, toggleModifier = false) => {
    soundEngine.playTap();
    if (toggleModifier || multiSelectMode) {
      toggleHeroInSelection(id);
    } else {
      selectSingleHero(id);
    }
  };

  const handleToggleCrouch = () => {
    const primary = simRef.current.heroes.find((h) => h.id === selectedHeroId);
    if (!primary) return;
    const nextCrouched = !primary.crouched;
    for (const h of simRef.current.heroes) {
      if (h.hp > 0 && selectedHeroIds.includes(h.id)) {
        h.crouched = nextCrouched;
        if (nextCrouched) h.running = false;
      }
    }
    soundEngine.playTap();
  };

  const handleSelectAbility = useCallback(
    (abilityId: string) => {
      const hero = simRef.current.heroes.find((h) => h.id === selectedHeroRef.current);
      if (!hero) return;
      const def = getAbilityDef(hero, abilityId);
      if (!def) return;

      if (hero.id === 'karim') {
        if ((abilityId === 'knife' || abilityId === 'knife_throw') && hero.hasKnife === false) {
          pushCommentary(hero.nameAr, 'بدون سكين! امشي التقط السكين من على الأرض الأول.', '#E76F51');
          return;
        }
        if (abilityId === 'karim_punch' && hero.hasKnife !== false) {
          return;
        }
      }

      if ((hero.cooldowns[abilityId] || 0) > 0) return;
      if (def.maxAmmo !== undefined && (hero.ammo[abilityId] || 0) <= 0) return;

      // Immediate self-abilities (Disguise or Abdelrahman Drop body)
      if (def.targetType === 'self' || (abilityId === 'carry' && hero.carryingEnemyId)) {
        if (tacticalRef.current && abilityId === 'disguise') {
          hero.queued = {
            ...(hero.queued || {}),
            ability: { id: def.id, targetX: hero.x, targetY: hero.y },
          };
          soundEngine.playTap();
        } else {
          triggerAbility(simRef.current, hero, abilityId, hero.x, hero.y, undefined, callbacksRef.current);
        }
        setActiveTargetingAbilityId(null);
        return;
      }

      soundEngine.playTap();
      setActiveTargetingAbilityId((prev) => (prev === abilityId ? null : abilityId));
    },
    [pushCommentary]
  );

  const handleToggleTacticalMode = () => {
    const next = !tacticalMode;
    soundEngine.playTacticalToggle(next);
    if (!next) {
      // Cancel pending queued items if user cancels tactical mode
      for (const h of simRef.current.heroes) {
        h.queued = null;
      }
    } else {
      pushCommentary('التخطيط التكتيكي', 'اختار كل بطل وحدد حركته أو قدرته، وبعدها اضغط «نفّذ».', '#38BDF8');
    }
    setActiveTargetingAbilityId(null);
    setTacticalMode(next);
  };

  const handleExecuteTacticalPlan = () => {
    const sim = simRef.current;
    let executedAny = false;
    for (const hero of sim.heroes) {
      if (!hero.queued) continue;
      const q = hero.queued;
      if (q.moveTarget) {
        hero.moveTarget = { x: q.moveTarget.x, y: q.moveTarget.y };
        hero.running = q.moveTarget.running;
        if (hero.running) hero.crouched = false;
        executedAny = true;
      }
      if (q.ability) {
        triggerAbility(
          sim,
          hero,
          q.ability.id,
          q.ability.targetX,
          q.ability.targetY,
          q.ability.targetEnemyId,
          callbacksRef.current
        );
        executedAny = true;
      }
      hero.queued = null;
    }
    setActiveTargetingAbilityId(null);
    setTacticalMode(false);
    soundEngine.playTacticalToggle(false);
    if (executedAny) {
      pushCommentary('تنفيذ متزامن', 'فريق الأمامير بيتحرك مع بعض!', '#38BDF8');
    }
  };

  const handleToggleMute = () => {
    soundEngine.muted = !muted;
    setMuted(!muted);
  };

  const handleToggleZoom = () => {
    const next = cameraRef.current.zoom > 1.1 ? 1 : 1.3;
    cameraRef.current.zoom = next;
    setZoomLevel(next);
    soundEngine.playTap();
  };

  // Keyboard shortcuts: WASD / Arrows to pan, A / Ctrl+A to select all, Escape to clear multi-select, 1-5 to select hero, Space to toggle tactical pause
  useEffect(() => {
    const heroOrder: HeroId[] = ['karim', 'ahmed', 'abdelwahab', 'abdelrahman', 'ali'];

    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'PLAYING') return;

      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyA') {
        e.preventDefault();
        selectAllHeroes();
        return;
      }

      if (e.code === 'KeyA') {
        e.preventDefault();
        if (!e.repeat) {
          keyADownAtRef.current = performance.now();
          selectAllHeroes();
        }
        keysPressedRef.current.add('KeyA');
        return;
      }

      if (e.code === 'Escape') {
        e.preventDefault();
        if (targetingRef.current) {
          setActiveTargetingAbilityId(null);
          soundEngine.playTap();
        } else {
          clearToSingleHero();
        }
        return;
      }

      if (
        e.code === 'KeyW' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        e.preventDefault();
        keysPressedRef.current.add(e.code);
        return;
      }

      if (
        e.code === 'Digit1' ||
        e.code === 'Digit2' ||
        e.code === 'Digit3' ||
        e.code === 'Digit4' ||
        e.code === 'Digit5'
      ) {
        const idx = Number(e.code.replace('Digit', '')) - 1;
        const heroId = heroOrder[idx];
        if (heroId) {
          soundEngine.playTap();
          selectSingleHero(heroId);
        }
        return;
      }

      if (e.code === 'KeyQ' || e.code === 'KeyE' || e.code === 'KeyF') {
        if (selectedHeroRef.current === 'karim') {
          e.preventDefault();
          const abilityId =
            e.code === 'KeyQ' ? 'knife_throw' : e.code === 'KeyE' ? 'karim_punch' : 'knife';
          handleSelectAbility(abilityId);
        }
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        const next = !tacticalRef.current;
        soundEngine.playTacticalToggle(next);
        if (!next) {
          for (const h of simRef.current.heroes) {
            h.queued = null;
          }
        } else {
          pushCommentary('التخطيط التكتيكي', 'اختار كل بطل وحدد حركته أو قدرته، وبعدها اضغط «نفّذ».', '#38BDF8');
        }
        setActiveTargetingAbilityId(null);
        setTacticalMode(next);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysPressedRef.current.delete(e.code);
    };

    const onBlur = () => {
      keysPressedRef.current.clear();
      mouseHoverRef.current.active = false;
      aimWorldPosRef.current = null;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [clearToSingleHero, handleSelectAbility, pushCommentary, selectAllHeroes, selectSingleHero]);

  const handlePanFromMinimap = (wx: number, wy: number) => {
    cameraFollowRef.current = false;
    cameraRef.current.x = Math.max(120, Math.min(WORLD_WIDTH - 120, wx));
    cameraRef.current.y = Math.max(160, Math.min(WORLD_HEIGHT - 160, wy));
  };

  const handleCenterOnHero = () => {
    cameraFollowRef.current = true;
    soundEngine.playTap();
  };

  const mins = Math.floor(hudState.stats.elapsedTime / 60);
  const secs = Math.floor(hudState.stats.elapsedTime % 60);
  const timerStr = `${mins}:${secs.toString().padStart(2, '0')}`;

  return (
    <div className="h-dvh w-full bg-[#0E0705] flex justify-center items-stretch overflow-hidden">
      {/* Portrait Phone Layout Shell (Full-bleed on phones, framed on wide desktops) */}
      <div className="relative w-full max-w-[460px] h-dvh flex flex-col bg-[#1A0E0A] border-x border-[#F4A261]/15 shadow-2xl overflow-hidden">
        {/* Compact Top Mission Header */}
        <header className="shrink-0 z-20 bg-[#1A0E0A]/95 border-b border-[#F4A261]/20 px-3 py-2 flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold text-[#F4A261] truncate">
              فريق الأمامير · غروب الحافة
            </div>
            <div className="text-xs font-extrabold text-[#FDF0D5] truncate">
              {hudState.goldCollected
                ? `اهرب لبوابة الخروج (${hudState.atExitCount}/٥)`
                : 'تسلّل وافتح خزنة الذهب'}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-xs font-bold tabular-nums text-[#E9C46A] px-1.5">
              {timerStr}
            </span>
            <button
              type="button"
              onClick={handleCenterOnHero}
              aria-label="التركيز على البطل"
              className="w-9 h-9 rounded-lg bg-[#2A1812] border border-[#F4A261]/20 flex items-center justify-center text-[#FDF0D5] active:scale-95"
            >
              <LocateFixed className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleToggleZoom}
              aria-label="تكبير أو تصغير الكاميرا"
              className="w-9 h-9 rounded-lg bg-[#2A1812] border border-[#F4A261]/20 flex items-center justify-center text-[#FDF0D5] active:scale-95"
            >
              {zoomLevel > 1 ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
              className="w-9 h-9 rounded-lg bg-[#2A1812] border border-[#F4A261]/20 flex items-center justify-center text-[#FDF0D5] active:scale-95"
            >
              {muted ? <VolumeX className="w-4 h-4 text-[#E76F51]" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => resetGame(true)}
              aria-label="إعادة المهمة"
              className="w-9 h-9 rounded-lg bg-[#2A1812] border border-[#F4A261]/20 flex items-center justify-center text-[#FDF0D5] active:scale-95"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Main Interactive 2D Canvas Viewport */}
        <div ref={containerRef} className="relative flex-1 min-h-0 w-full overflow-hidden">
          <canvas
            ref={canvasRef}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            onPointerCancel={handleCanvasPointerUp}
            onPointerLeave={handleCanvasPointerLeave}
            onWheel={handleCanvasWheel}
            onContextMenu={(e) => e.preventDefault()}
            className="block w-full h-full touch-none cursor-crosshair"
          />

          {/* Top-Left Minimap Overlay (RTL: anchored left) */}
          <div className="absolute top-2.5 left-2.5 z-10">
            <Minimap
              heroes={hudState.heroes}
              outlaws={hudState.outlaws}
              obstacles={simRef.current.obstacles}
              droppedKnife={hudState.droppedKnife}
              selectedHeroId={selectedHeroId}
              goldCollected={hudState.goldCollected}
              camera={hudState.camera}
              onPanTo={handlePanFromMinimap}
            />
          </div>

          {/* Egyptian Arabic Tactical Commentary Banner */}
          {commentary && phase === 'PLAYING' && (
            <div className="pointer-events-none absolute top-2.5 right-2.5 left-[100px] z-10">
              <div className="rounded-xl bg-[#140B08]/88 border border-[#F4A261]/30 px-3 py-2 backdrop-blur-sm shadow-lg">
                <div className="text-[11px] font-extrabold" style={{ color: commentary.color }}>
                  {commentary.speaker}
                </div>
                <div className="text-xs text-[#FDF0D5] leading-snug mt-0.5">{commentary.text}</div>
              </div>
            </div>
          )}

          {/* Ability Targeting Prompt Banner */}
          {activeTargetingAbilityId && phase === 'PLAYING' && (
            <div className="absolute bottom-2.5 inset-x-3 z-10 flex items-center justify-between gap-2 rounded-xl bg-[#E76F51] text-[#140B08] px-3 py-2 shadow-lg">
              <span className="text-xs font-extrabold">
                اختار الهدف على الخريطة لتنفيذ القدرة...
              </span>
              <button
                type="button"
                onClick={() => setActiveTargetingAbilityId(null)}
                className="px-2.5 py-1 rounded-lg bg-[#140B08]/15 text-xs font-bold"
              >
                إلغاء
              </button>
            </div>
          )}
        </div>

        {/* Bottom Mobile Thumb-Zone Squad & Ability Dock */}
        <div className="shrink-0 z-20">
          <AbilityBar
            heroes={hudState.heroes}
            selectedHeroId={selectedHeroId}
            selectedHeroIds={selectedHeroIds}
            multiSelectMode={multiSelectMode}
            activeTargetingAbilityId={activeTargetingAbilityId}
            tacticalMode={tacticalMode}
            droppedKnife={hudState.droppedKnife}
            onSelectHero={handleSelectHero}
            onToggleMultiSelectMode={() => {
              soundEngine.playTap();
              setMultiSelectMode((prev) => !prev);
            }}
            onSelectAllHeroes={selectAllHeroes}
            onToggleCrouch={handleToggleCrouch}
            onSelectAbility={handleSelectAbility}
            onPickupKnife={handlePickupKnife}
            onToggleTacticalMode={handleToggleTacticalMode}
            onExecuteTacticalPlan={handleExecuteTacticalPlan}
          />
        </div>

        {/* Briefing & Result Modals */}
        {phase === 'BRIEFING' && (
          <BriefingModal
            heroes={hudState.heroes}
            onStartMission={() => resetGame(true)}
          />
        )}

        {(phase === 'WON' || phase === 'LOST') && (
          <ResultModal
            won={phase === 'WON'}
            stats={hudState.stats}
            onRestart={() => resetGame(true)}
          />
        )}
      </div>
    </div>
  );
}

export default App;
