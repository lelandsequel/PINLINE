import { useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { localPointToLatLon, pinLatLon, playingHoleGeometry, projectLatLonToLocal, radToDeg } from '../lib/geo';
import type { Hazard, Hole, LatLon, LocalPoint, PinSheet } from '../types/golf';

interface HoleMapProps {
  hole: Hole;
  ball: LatLon;
  target: LatLon | null;
  pinSheet: PinSheet | null;
  accuracyYards: number | null;
  simMode: boolean;
  onBallChange: (position: LatLon) => void;
  onTargetChange: (position: LatLon | null) => void;
}

const X_EXTENT = 82;

function doglegOffset(hole: Hole, y: number): number {
  if (!hole.dogleg) return 0;
  const { atYards, offsetYards } = hole.dogleg;
  if (y <= atYards) return 0;
  const greenY = playingHoleGeometry(hole).greenY;
  const progress = Math.max(0, Math.min(1, (y - atYards) / Math.max(1, greenY - atYards)));
  return offsetYards * progress;
}

function clampLocal(point: LocalPoint, yMax: number): LocalPoint {
  return {
    x: Math.max(-74, Math.min(74, point.x)),
    y: Math.max(-18, Math.min(yMax - 8, point.y)),
  };
}

export function HoleMap({
  hole,
  ball,
  target,
  pinSheet,
  accuracyYards,
  simMode,
  onBallChange,
  onTargetChange,
}: HoleMapProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingBall = useRef(false);
  const [placementMode, setPlacementMode] = useState<'target' | 'ball'>('target');

  const geometry = useMemo(() => {
    const greenCenter = projectLatLonToLocal(hole.green.center, hole);
    const greenX = greenCenter.x;
    const greenY = greenCenter.y;
    const yMax = greenY + hole.green.depthYards / 2 + 36;
    const yMin = -32;
    const viewHeight = yMax - yMin;
    const sx = (x: number) => X_EXTENT + x;
    const sy = (y: number) => yMax - y;
    const point = (p: LocalPoint) => `${sx(p.x)},${sy(p.y)}`;

    const samples: LocalPoint[] = [];
    const step = Math.max(12, Math.round(greenY / 28));
    for (let y = 0; y < greenY; y += step) {
      samples.push({ x: doglegOffset(hole, y), y });
    }
    samples.push({ x: greenX, y: greenY });

    const left: string[] = [];
    const right: string[] = [];
    samples.forEach((sample, index) => {
      const t = sample.y / Math.max(1, greenY);
      const width = hole.fairwayWidthYards * (0.78 + 0.22 * Math.sin(Math.PI * Math.min(1, t + 0.08)));
      if (hole.par === 3 && sample.y < greenY * 0.45) return;
      left.push(point({ x: sample.x - width / 2, y: sample.y }));
      right.unshift(point({ x: sample.x + width / 2, y: sample.y }));
      if (index === 0) {
        left.push(point({ x: sample.x - width / 2, y: Math.max(0, sample.y - 10) }));
      }
    });

    const centerline = samples.map((sample) => point(sample)).join(' ');
    return {
      yMax,
      yMin,
      viewHeight,
      greenX,
      greenY,
      sx,
      sy,
      point,
      samples,
      centerline,
      fairwayPolygon: [...left, ...right].join(' '),
    };
  }, [hole]);

  const toLocal = (event: ReactPointerEvent<SVGSVGElement>): LocalPoint | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const transformed = point.matrixTransform(ctm.inverse());
    return clampLocal(
      {
        x: transformed.x - X_EXTENT,
        y: geometry.yMax - transformed.y,
      },
      geometry.yMax,
    );
  };

  const placePoint = (event: ReactPointerEvent<SVGSVGElement>) => {
    const local = toLocal(event);
    if (!local) return;
    const coordinate = localPointToLatLon(local, hole);
    if (placementMode === 'ball') onBallChange(coordinate);
    else onTargetChange(coordinate);
  };

  const handlePointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (draggingBall.current) return;
    placePoint(event);
  };

  const handlePointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (!draggingBall.current) return;
    const local = toLocal(event);
    if (local) onBallChange(localPointToLatLon(local, hole));
  };

  const ballLocal = clampLocal(projectLatLonToLocal(ball, hole), geometry.yMax);
  const targetLocal = target ? clampLocal(projectLatLonToLocal(target, hole), geometry.yMax) : null;
  const pinLocal = projectLatLonToLocal(pinLatLon(hole, pinSheet), hole);
  const greenFrontY = geometry.greenY - hole.green.depthYards / 2;
  const greenBackY = geometry.greenY + hole.green.depthYards / 2;
  const greenRotationDeg = radToDeg(playingHoleGeometry(hole).approachAngleRad);

  const renderHazard = (hazard: Hazard) => {
    const cx = geometry.sx(hazard.x + doglegOffset(hole, hazard.y));
    const cy = geometry.sy(hazard.y);
    const transform = `translate(${cx} ${cy}) rotate(${hazard.rotationDeg ?? 0})`;
    if (hazard.type === 'bunker') {
      return (
        <g key={hazard.id} transform={transform}>
          <ellipse rx={hazard.widthYards / 2} ry={hazard.lengthYards / 2} fill="#cfa75e" opacity="0.92" />
          <ellipse rx={hazard.widthYards / 2 - 2} ry={hazard.lengthYards / 2 - 2} fill="#e5c983" opacity="0.8" />
        </g>
      );
    }
    if (hazard.type === 'water') {
      return (
        <g key={hazard.id} transform={transform}>
          <path
            d={`M ${-hazard.widthYards / 2} 0 C ${-hazard.widthYards / 3} ${-hazard.lengthYards / 2}, ${hazard.widthYards / 4} ${-hazard.lengthYards / 2}, ${hazard.widthYards / 2} 0 C ${hazard.widthYards / 3} ${hazard.lengthYards / 2}, ${-hazard.widthYards / 4} ${hazard.lengthYards / 2}, ${-hazard.widthYards / 2} 0 Z`}
            fill="#0c7ea8"
            stroke="#58c7ed"
            strokeWidth="1.7"
            opacity="0.95"
          />
        </g>
      );
    }
    if (hazard.type === 'trees') {
      return (
        <g key={hazard.id} transform={transform} opacity="0.92">
          {[-0.32, 0, 0.32].map((xFactor) =>
            [-0.28, 0.05, 0.34].map((yFactor, treeIndex) => (
              <circle
                key={`${xFactor}-${yFactor}`}
                cx={xFactor * hazard.widthYards + treeIndex * 2}
                cy={yFactor * hazard.lengthYards}
                r={Math.max(4, hazard.widthYards / 8)}
                fill="#173f2b"
                stroke="#2e6b45"
                strokeWidth="1"
              />
            )),
          )}
        </g>
      );
    }
    return (
      <g key={hazard.id} transform={transform}>
        <path
          d={`M ${-hazard.widthYards / 2} ${-hazard.lengthYards / 3} L ${-hazard.widthYards / 5} ${-hazard.lengthYards / 2} L ${hazard.widthYards / 2} ${-hazard.lengthYards / 4} L ${hazard.widthYards / 3} ${hazard.lengthYards / 2} L ${-hazard.widthYards / 3} ${hazard.lengthYards / 2} Z`}
          fill="#5a3d27"
          stroke="#9a6a38"
          strokeWidth="1.5"
          opacity="0.72"
        />
      </g>
    );
  };

  const ballX = geometry.sx(ballLocal.x);
  const ballY = geometry.sy(ballLocal.y);
  const targetX = targetLocal ? geometry.sx(targetLocal.x) : null;
  const targetY = targetLocal ? geometry.sy(targetLocal.y) : null;
  const pinX = geometry.sx(pinLocal.x);
  const pinY = geometry.sy(pinLocal.y);

  return (
    <section className="panel map-panel" aria-label="Interactive hole map">
      <div className="map-toolbar">
        <div>
          <p className="panel-kicker">Hole {hole.number} · Par {hole.par} · Hcp {hole.handicapIndex}</p>
          <h2 className="panel-title">{hole.name}</h2>
        </div>
        <div className="map-mode-group" aria-label="Map placement mode">
          <button type="button" className={placementMode === 'target' ? 'active' : ''} onClick={() => setPlacementMode('target')}>
            Target
          </button>
          <button type="button" className={placementMode === 'ball' ? 'active' : ''} onClick={() => setPlacementMode('ball')}>
            Ball
          </button>
        </div>
      </div>

      <svg
        ref={svgRef}
        className="hole-map-svg"
        viewBox={`0 0 ${X_EXTENT * 2} ${geometry.viewHeight}`}
        role="img"
        aria-label={`Yardage book map for hole ${hole.number}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={() => {
          draggingBall.current = false;
        }}
        onPointerCancel={() => {
          draggingBall.current = false;
        }}
      >
        <rect width={X_EXTENT * 2} height={geometry.viewHeight} fill="#101612" />
        <rect x="8" y="8" width={X_EXTENT * 2 - 16} height={geometry.viewHeight - 16} rx="18" fill="#151c17" stroke="rgba(244,245,242,0.12)" />

        <g opacity="0.22">
          {Array.from({ length: Math.floor(geometry.viewHeight / 50) }, (_, index) => (
            <line
              key={index}
              x1="14"
              x2={X_EXTENT * 2 - 14}
              y1={(index + 1) * 50}
              y2={(index + 1) * 50}
              stroke="rgba(244,245,242,0.12)"
              strokeDasharray="2 7"
            />
          ))}
        </g>

        <polygon points={geometry.fairwayPolygon} fill="#28543a" stroke="#3e7b51" strokeWidth="1.5" opacity="0.98" />
        <polyline points={geometry.centerline} fill="none" stroke="rgba(244,245,242,0.16)" strokeWidth="1" strokeDasharray="5 7" />

        {hole.hazards.map(renderHazard)}

        <g transform={`rotate(${greenRotationDeg} ${geometry.sx(geometry.greenX)} ${geometry.sy(geometry.greenY)})`}>
          <ellipse cx={geometry.sx(geometry.greenX)} cy={geometry.sy(geometry.greenY)} rx={hole.green.widthYards / 2 + 5} ry={hole.green.depthYards / 2 + 5} fill="#347a4d" opacity="0.78" />
          <ellipse cx={geometry.sx(geometry.greenX)} cy={geometry.sy(geometry.greenY)} rx={hole.green.widthYards / 2} ry={hole.green.depthYards / 2} fill="#48a464" stroke="#9ad7a8" strokeWidth="1.4" />
          <line x1={geometry.sx(geometry.greenX - hole.green.widthYards / 2)} x2={geometry.sx(geometry.greenX + hole.green.widthYards / 2)} y1={geometry.sy(greenFrontY)} y2={geometry.sy(greenFrontY)} stroke="rgba(244,245,242,0.26)" strokeDasharray="3 4" />
          <line x1={geometry.sx(geometry.greenX - hole.green.widthYards / 2)} x2={geometry.sx(geometry.greenX + hole.green.widthYards / 2)} y1={geometry.sy(greenBackY)} y2={geometry.sy(greenBackY)} stroke="rgba(244,245,242,0.26)" strokeDasharray="3 4" />
        </g>

        <g transform={`translate(${geometry.sx(0)} ${geometry.sy(0)})`}>
          <rect x="-11" y="-4" width="22" height="8" rx="2" fill="#d4af37" opacity="0.9" />
          <text y="20" textAnchor="middle" fill="#d4af37" fontSize="10" fontWeight="800">TEE</text>
        </g>

        {targetLocal && targetX !== null && targetY !== null && (
          <g pointerEvents="none">
            <line x1={ballX} y1={ballY} x2={targetX} y2={targetY} stroke="#d4af37" strokeWidth="2.1" strokeDasharray="7 5" />
            <line x1={targetX} y1={targetY} x2={pinX} y2={pinY} stroke="#34d399" strokeWidth="2.1" strokeDasharray="3 5" />
            <g transform={`translate(${targetX} ${targetY})`}>
              <circle r="11" fill="none" stroke="#d4af37" strokeWidth="2.2" />
              <line x1="-16" x2="16" y1="0" y2="0" stroke="#d4af37" strokeWidth="1.4" />
              <line x1="0" x2="0" y1="-16" y2="16" stroke="#d4af37" strokeWidth="1.4" />
            </g>
          </g>
        )}

        <g pointerEvents="none">
          <line x1={pinX} y1={pinY} x2={pinX} y2={pinY - 20} stroke="#f4f5f2" strokeWidth="1.7" />
          <path d={`M ${pinX} ${pinY - 20} L ${pinX + 13} ${pinY - 16} L ${pinX} ${pinY - 12} Z`} fill="#ef4444" />
          <circle cx={pinX} cy={pinY} r="3.4" fill="#f4f5f2" stroke="#090b0a" strokeWidth="1" />
        </g>

        {accuracyYards !== null && !simMode && (
          <circle cx={ballX} cy={ballY} r={Math.max(5, Math.min(24, accuracyYards))} fill="rgba(52,211,153,0.12)" stroke="rgba(52,211,153,0.34)" strokeWidth="1" />
        )}

        <g
          data-testid="ball-marker"
          transform={`translate(${ballX} ${ballY})`}
          onPointerDown={(event) => {
            event.stopPropagation();
            draggingBall.current = true;
            event.currentTarget.setPointerCapture?.(event.pointerId);
          }}
          onPointerUp={(event) => {
            draggingBall.current = false;
            event.currentTarget.releasePointerCapture?.(event.pointerId);
          }}
        >
          <circle r="18" fill="transparent" />
          <circle r="8.5" fill="#f4f5f2" stroke="#090b0a" strokeWidth="2.2" />
          <circle cx="-2.5" cy="-2.5" r="2" fill="#aeb6af" />
        </g>

        <g pointerEvents="none" fontFamily="IBM Plex Mono, monospace" fontWeight="700">
          <text x="12" y="18" fill="#d4af37" fontSize="6.5" letterSpacing="0.4">RED ROCK CHAMPIONSHIP</text>
          <text x={X_EXTENT * 2 - 12} y="18" textAnchor="end" fill="#f4f5f2" fontSize="8">{hole.lengthYards}Y</text>
          <g transform={`translate(${X_EXTENT * 2 - 20} 44)`}>
            <g transform={`rotate(${-hole.bearingDeg})`}>
              <path d="M0 9 L0 -8 M0 -8 L-3.8 -1.5 M0 -8 L3.8 -1.5" stroke="#f4f5f2" strokeWidth="1.5" fill="none" />
            </g>
            <text y="20" textAnchor="middle" fill="#89948c" fontSize="7">N</text>
          </g>
          <g transform="translate(14 48)">
            <line data-testid="scale-bar-line" x1="0" x2="50" y1="0" y2="0" stroke="#f4f5f2" strokeWidth="1.4" />
            <line x1="0" x2="0" y1="-3.5" y2="3.5" stroke="#f4f5f2" strokeWidth="1.4" />
            <line x1="50" x2="50" y1="-3.5" y2="3.5" stroke="#f4f5f2" strokeWidth="1.4" />
            <text x="25" y="12" textAnchor="middle" fill="#89948c" fontSize="6.5">50Y</text>
          </g>
        </g>
      </svg>

      <div className="map-help">
        <span>Tap map: {placementMode === 'target' ? 'drop target reticle' : 'move sim ball'}</span>
        <span>Drag ball anytime for live caddie math</span>
        {target && (
          <button type="button" className="ghost-button" onClick={() => onTargetChange(null)}>
            Clear target
          </button>
        )}
      </div>
    </section>
  );
}
