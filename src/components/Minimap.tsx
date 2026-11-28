import React from 'react';
import { EXIT_POS, SAFE_POS, WORLD_HEIGHT, WORLD_WIDTH } from '../data/mission1';
import { DroppedKnife, Hero, HeroId, Obstacle, Outlaw } from '../types/game';

interface MinimapProps {
  heroes: Hero[];
  outlaws: Outlaw[];
  obstacles: Obstacle[];
  droppedKnife: DroppedKnife | null;
  selectedHeroId: HeroId;
  goldCollected: boolean;
  camera: { x: number; y: number };
  onPanTo: (worldX: number, worldY: number) => void;
}

export const Minimap: React.FC<MinimapProps> = ({
  heroes,
  outlaws,
  obstacles,
  droppedKnife,
  selectedHeroId,
  goldCollected,
  camera,
  onPanTo,
}) => {
  const mapW = 78;
  const mapH = 110;
  const sx = mapW / WORLD_WIDTH;
  const sy = mapH / WORLD_HEIGHT;

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    onPanTo(px / sx, py / sy);
  };

  return (
    <div className="rounded-xl bg-[#1A0F0B]/88 border border-[#F4A261]/30 p-1 shadow-lg backdrop-blur-sm">
      <svg
        width={mapW}
        height={mapH}
        viewBox={`0 0 ${mapW} ${mapH}`}
        onPointerDown={handlePointerDown}
        className="block rounded-lg bg-[#3A2016] cursor-pointer"
        aria-label="خريطة المعسكر المصغرة"
      >
        {/* Obstacles */}
        {obstacles.map((ob) => {
          if (ob.kind === 'cactus') return null;
          return (
            <rect
              key={ob.id}
              x={ob.x * sx}
              y={ob.y * sy}
              width={Math.max(2, ob.w * sx)}
              height={Math.max(2, ob.h * sy)}
              fill={ob.kind === 'building' ? '#7C3A21' : '#522C1D'}
              rx={0.8}
            />
          );
        })}

        {/* Safe marker */}
        <circle
          cx={SAFE_POS.x * sx}
          cy={SAFE_POS.y * sy}
          r={goldCollected ? 2.5 : 4}
          fill={goldCollected ? '#8AB17D' : '#E9C46A'}
        />

        {/* Exit marker */}
        <circle
          cx={EXIT_POS.x * sx}
          cy={EXIT_POS.y * sy}
          r={4.2}
          fill="none"
          stroke={goldCollected ? '#52B788' : '#E9C46A'}
          strokeWidth={1.6}
        />

        {/* Dropped Knife marker */}
        {droppedKnife && droppedKnife.flightProgress >= 1 && (
          <g>
            <circle
              cx={droppedKnife.x * sx}
              cy={droppedKnife.y * sy}
              r={4.8}
              fill="rgba(255, 224, 130, 0.28)"
              stroke="#FFE082"
              strokeWidth={1}
            />
            <polygon
              points={`${droppedKnife.x * sx},${droppedKnife.y * sy - 3} ${droppedKnife.x * sx + 2.6},${droppedKnife.y * sy} ${droppedKnife.x * sx},${droppedKnife.y * sy + 3} ${droppedKnife.x * sx - 2.6},${droppedKnife.y * sy}`}
              fill="#FFFFFF"
              stroke="#1E110C"
              strokeWidth={0.6}
            />
          </g>
        )}

        {/* Outlaws */}
        {outlaws.map((o) => {
          if (o.state === 'KO') return null;
          const color = o.state === 'ALERT' ? '#EF233C' : o.state === 'STUNNED' ? '#9CA3AF' : '#F4A261';
          return <circle key={o.id} cx={o.x * sx} cy={o.y * sy} r={2.2} fill={color} />;
        })}

        {/* Heroes */}
        {heroes.map((h) => {
          if (h.hp <= 0) return null;
          const active = h.id === selectedHeroId;
          return (
            <g key={h.id}>
              {active && (
                <circle
                  cx={h.x * sx}
                  cy={h.y * sy}
                  r={4.8}
                  fill="none"
                  stroke="#FDF0D5"
                  strokeWidth={1}
                />
              )}
              <circle cx={h.x * sx} cy={h.y * sy} r={2.6} fill={h.color} />
            </g>
          );
        })}

        {/* Camera viewport indicator */}
        <rect
          x={Math.max(0, camera.x * sx - 13)}
          y={Math.max(0, camera.y * sy - 18)}
          width={26}
          height={36}
          fill="none"
          stroke="rgba(253, 240, 213, 0.45)"
          strokeWidth={1}
          rx={2}
        />
      </svg>
    </div>
  );
};
