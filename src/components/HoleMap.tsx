import { useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { localPointToLatLon, pinLatLon, playingHoleGeometry, projectLatLonToLocal, radToDeg } from '../lib/geo';
import type { Hazard, Hole, LatLon, LocalPoint, PinSheet, Polygon2D } from '../types/golf';

interface HoleMapProps {
  courseName?: string;
  hole: Hole;
  ball: LatLon;
  target: LatLon | null;
  pinSheet: PinSheet | null;
  accuracyYards: number | null;
  simMode: boolean;
  onBallChange: (position: LatLon) => void;
  onTargetChange: (position: LatLon | null) => void;
}

const BASE_X_EXTENT = 82;

function doglegOffset(hole: Hole, y: number): number {
  if (!hole.dogleg) return 0;
  const { atYards, offsetYards } = hole.dogleg;
  if (y <= atYards) return 0;
  const greenY = playingHoleGeometry(hole).greenY;
  const progress = Math.max(0, Math.min(1, (y - atYards) / Math.max(1, greenY - atYards)));
  return offsetYards * progress;
}

function clampLocal(point: LocalPoint, xExtent: number, yMax: number): LocalPoint {
  return {
    x: Math.max(-(xExtent - 8), Math.min(xExtent - 8, point.x)),
    y: Math.max(-18, Math.min(yMax - 8, point.y)),
  };
}

export function HoleMap({
  courseName = 'PINLINE',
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

  const hasOsmGeometry = Boolean(hole.greenHolePolygon && hole.greenHolePolygon.length >= 3);

  const geometry = useMemo(() => {
    const greenCenter = projectLatLonToLocal(hole.green.center, hole);
    const greenX = greenCenter.x;
    const greenY = greenCenter.y;

    let maxAbsX = BASE_X_EXTENT;
    let maxYFeature = greenY + hole.green.depthYards / 2;
    let minYFeature = -22;

    if (hasOsmGeometry) {
      const scanPoly = (poly?: Polygon2D) => {
        if (!poly) return;
        for (const [px, py] of poly) {
          if (Math.abs(px) + 16 > maxAbsX) maxAbsX = Math.min(126, Math.ceil(Math.abs(px) + 16));
          if (py > maxYFeature) maxYFeature = py;
          if (py < minYFeature) minYFeature = Math.max(-32, py);
        }
      };
      scanPoly(hole.centerline);
      scanPoly(hole.greenHolePolygon);
    }

    const xExtent = maxAbsX;
    const yMax = maxYFeature + 34;
    const yMin = minYFeature;
    const viewHeight = yMax - yMin;
    const viewWidth = xExtent * 2;
    const sx = (x: number) => xExtent + x;
    const sy = (y: number) => yMax - y;
    const point = (p: LocalPoint) => `${sx(p.x)},${sy(p.y)}`;
    const polyToPoints = (poly: Polygon2D) => poly.map(([px, py]) => `${sx(px).toFixed(1)},${sy(py).toFixed(1)}`).join(' ');

    const samples: LocalPoint[] = [];
    if (hole.centerline && hole.centerline.length >= 2) {
      for (const [cx, cy] of hole.centerline) {
        samples.push({ x: cx, y: cy });
      }
    } else {
      const step = Math.max(12, Math.round(greenY / 28));
      for (let y = 0; y < greenY; y += step) {
        samples.push({ x: doglegOffset(hole, y), y });
      }
      samples.push({ x: greenX, y: greenY });
    }

    const left: string[] = [];
    const right: string[] = [];
    if (!hasOsmGeometry) {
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
    }

    const centerline = samples.map((sample) => point(sample)).join(' ');
    return {
      xExtent,
      viewWidth,
      yMax,
      yMin,
      viewHeight,
      greenX,
      greenY,
      sx,
      sy,
      point,
      polyToPoints,
      samples,
      centerline,
      fairwayPolygon: [...left, ...right].join(' '),
    };
  }, [hole, hasOsmGeometry]);

  const toLocal = (event: ReactPointerEvent<SVGSVGElement>): LocalPoint | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const pt = svg.createSVGPoint();
    pt.x = event.clientX;
    pt.y = event.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const transformed = pt.matrixTransform(ctm.inverse());
    return clampLocal(
      {
        x: transformed.x - geometry.xExtent,
        y: geometry.yMax - transformed.y,
      },
      geometry.xExtent,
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

  const ballLocal = clampLocal(projectLatLonToLocal(ball, hole), geometry.xExtent, geometry.yMax);
  const targetLocal = target ? clampLocal(projectLatLonToLocal(target, hole), geometry.xExtent, geometry.yMax) : null;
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
  const mapClipId = `hole-map-clip-${hole.id}`;

  return (
    <section className="panel map-panel" aria-label="Interactive hole map">
      <div className="map-toolbar">
        <div>
          <p className="panel-kicker">
            Hole {hole.number} · Par {hole.par} · Hcp {hole.handicapIndex}
            {hasOsmGeometry ? ' · OSM GPS' : ''}
          </p>
          <h2 className="panel-title">{hole.name}</h2>
        </div>
        <div className="map-mode-group" aria-label="Map placement mode">
          <button type="button" className={placementMode === 'target' ? 'active' : ''} onClick={() => setPlacementMode('target')}>
            Target
          </button>
          <button type="button" className={placementMode === 'ball' ? 'active' : ''} onClick={() => setPlacementMode('ball')}>
            Ball
          </button>
          <button type="button" onClick={() => onBallChange(hole.tee)} title="Move ball to tee box">
            Tee
          </button>
        </div>
      </div>

      <svg
        ref={svgRef}
        className="hole-map-svg"
        viewBox={`0 0 ${geometry.viewWidth} ${geometry.viewHeight}`}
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
        <defs>
          <clipPath id={mapClipId}>
            <rect x="9" y="9" width={geometry.viewWidth - 18} height={geometry.viewHeight - 18} rx="17" />
          </clipPath>
        </defs>

        <rect width={geometry.viewWidth} height={geometry.viewHeight} fill="#101612" />
        <rect x="8" y="8" width={geometry.viewWidth - 16} height={geometry.viewHeight - 16} rx="18" fill="#151c17" stroke="rgba(244,245,242,0.12)" />

        <g clipPath={`url(#${mapClipId})`}>
          <g opacity="0.22">
            {Array.from({ length: Math.floor(geometry.viewHeight / 50) }, (_, index) => (
              <line
                key={index}
                x1="14"
                x2={geometry.viewWidth - 14}
                y1={(index + 1) * 50}
                y2={(index + 1) * 50}
                stroke="rgba(244,245,242,0.12)"
                strokeDasharray="2 7"
              />
            ))}
          </g>

          {hasOsmGeometry ? (
            <>
              {(hole.waterPolygons ?? []).map((poly, idx) => (
                <polygon
                  key={`wt-${idx}`}
                  points={geometry.polyToPoints(poly)}
                  fill="#0b6f96"
                  stroke="#38bdf8"
                  strokeWidth="1.2"
                  opacity="0.88"
                />
              ))}
              {(hole.fairwayPolygons ?? []).map((poly, idx) => (
                <polygon
                  key={`fw-${idx}`}
                  points={geometry.polyToPoints(poly)}
                  fill="#28543a"
                  stroke="#3e7b51"
                  strokeWidth="1.3"
                  opacity="0.96"
                />
              ))}
              <polyline points={geometry.centerline} fill="none" stroke="rgba(244,245,242,0.18)" strokeWidth="1" strokeDasharray="5 7" />
              {(hole.bunkerPolygons ?? []).map((poly, idx) => (
                <polygon
                  key={`bk-${idx}`}
                  points={geometry.polyToPoints(poly)}
                  fill="#d8b66f"
                  stroke="#8c6f33"
                  strokeWidth="0.9"
                  opacity="0.92"
                />
              ))}
              {hole.greenHolePolygon && (
                <g>
                  <polygon
                    points={geometry.polyToPoints(hole.greenHolePolygon)}
                    fill="#347a4d"
                    stroke="#347a4d"
                    strokeWidth="6"
                    strokeLinejoin="round"
                    opacity="0.55"
                  />
                  <polygon
                    points={geometry.polyToPoints(hole.greenHolePolygon)}
                    fill="#48a464"
                    stroke="#9ad7a8"
                    strokeWidth="1.4"
                    strokeLinejoin="round"
                  />
                </g>
              )}
            </>
          ) : (
            <>
              <polygon points={geometry.fairwayPolygon} fill="#28543a" stroke="#3e7b51" strokeWidth="1.5" opacity="0.98" />
              <polyline points={geometry.centerline} fill="none" stroke="rgba(244,245,242,0.16)" strokeWidth="1" strokeDasharray="5 7" />
              {hole.hazards.map(renderHazard)}
              <g transform={`rotate(${greenRotationDeg} ${geometry.sx(geometry.greenX)} ${geometry.sy(geometry.greenY)})`}>
                <ellipse cx={geometry.sx(geometry.greenX)} cy={geometry.sy(geometry.greenY)} rx={hole.green.widthYards / 2 + 5} ry={hole.green.depthYards / 2 + 5} fill="#347a4d" opacity="0.78" />
                <ellipse cx={geometry.sx(geometry.greenX)} cy={geometry.sy(geometry.greenY)} rx={hole.green.widthYards / 2} ry={hole.green.depthYards / 2} fill="#48a464" stroke="#9ad7a8" strokeWidth="1.4" />
                <line x1={geometry.sx(geometry.greenX - hole.green.widthYards / 2)} x2={geometry.sx(geometry.greenX + hole.green.widthYards / 2)} y1={geometry.sy(greenFrontY)} y2={geometry.sy(greenFrontY)} stroke="rgba(244,245,242,0.26)" strokeDasharray="3 4" />
                <line x1={geometry.sx(geometry.greenX - hole.green.widthYards / 2)} x2={geometry.sx(geometry.greenX + hole.green.widthYards / 2)} y1={geometry.sy(greenBackY)} y2={geometry.sy(greenBackY)} stroke="rgba(244,245,242,0.26)" strokeDasharray="3 4" />
              </g>
            </>
          )}
        </g>

        <g transform={`translate(${geometry.sx(0)} ${geometry.sy(0)})`}>
          <rect x="-11" y="-4" width="22" height="8" rx="2" fill="#d4af37" opacity="0.9" />
          <text y="18" textAnchor="middle" fill="#d4af37" fontSize="8" fontWeight="800">TEE</text>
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
          <text x="14" y="21" fill="#d4af37" fontSize="6.5" letterSpacing="0.4">{courseName.toUpperCase()}</text>
          <text x={geometry.viewWidth - 14} y="21" textAnchor="end" fill="#f4f5f2" fontSize="8">{hole.lengthYards}Y</text>
          <g transform={`translate(${geometry.viewWidth - 22} 46)`}>
            <g transform={`rotate(${-hole.bearingDeg})`}>
              <path d="M0 9 L0 -8 M0 -8 L-3.8 -1.5 M0 -8 L3.8 -1.5" stroke="#f4f5f2" strokeWidth="1.5" fill="none" />
            </g>
            <text y="20" textAnchor="middle" fill="#89948c" fontSize="7">N</text>
          </g>
          <g transform="translate(15 50)">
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
