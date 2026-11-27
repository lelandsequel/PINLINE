import { useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactElement } from 'react';
import { clampPinSheet, pinPaces } from '../lib/geo';
import {
  analyzePuttLine,
  computeBreakArrows,
  computeContourSegments,
  computeGreenCells,
} from '../lib/greenComplex';
import type { Hole, PinSheet, Polygon2D } from '../types/golf';

interface GreenZoomProps {
  hole: Hole;
  pinSheet: PinSheet | null;
  tournamentMode?: boolean;
  onSave: (pin: PinSheet) => void;
}

export function GreenZoom({ hole, pinSheet, tournamentMode = false, onSave }: GreenZoomProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [note, setNote] = useState(pinSheet?.note ?? '');
  const [tapMode, setTapMode] = useState<'pin' | 'putt'>('pin');
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showContours, setShowContours] = useState(true);
  const [showArrows, setShowArrows] = useState(true);
  const [puttBall, setPuttBall] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    setNote(pinSheet?.note ?? '');
    setPuttBall(null);
    // The note resets only when the golfer changes holes; pin taps should not overwrite typing.
  }, [hole.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const complex = hole.greenComplex ?? null;
  const showLidar = Boolean(complex && !tournamentMode);

  const geometry = useMemo(() => {
    if (complex) {
      const pad = 6;
      const minX = complex.minX - pad;
      const maxX = complex.maxX + pad;
      const minY = complex.minY - pad;
      const maxY = complex.maxY + pad;
      const width = maxX - minX;
      const height = maxY - minY;
      const sx = (x: number) => x - minX;
      const sy = (y: number) => maxY - y;
      const toLocalX = (svgX: number) => svgX + minX;
      const toLocalY = (svgY: number) => maxY - svgY;
      const polyToPoints = (poly: Polygon2D) => poly.map(([px, py]) => `${sx(px).toFixed(2)},${sy(py).toFixed(2)}`).join(' ');
      return { width, height, sx, sy, toLocalX, toLocalY, polyToPoints };
    }
    const pad = 8;
    const width = hole.green.widthYards + pad * 2;
    const height = hole.green.depthYards + pad * 2;
    const sx = (x: number) => x + hole.green.widthYards / 2 + pad;
    const sy = (y: number) => hole.green.depthYards / 2 + pad - y;
    const toLocalX = (svgX: number) => svgX - hole.green.widthYards / 2 - pad;
    const toLocalY = (svgY: number) => hole.green.depthYards / 2 + pad - svgY;
    const polyToPoints = (poly: Polygon2D) => poly.map(([px, py]) => `${sx(px).toFixed(2)},${sy(py).toFixed(2)}`).join(' ');
    return { width, height, sx, sy, toLocalX, toLocalY, polyToPoints };
  }, [hole, complex]);

  const lidarLayers = useMemo(() => {
    if (!complex) return null;
    return {
      cells: computeGreenCells(complex),
      contours: computeContourSegments(complex, 0.5),
      arrows: computeBreakArrows(complex, 4.2),
    };
  }, [complex]);

  const sheet = {
    xFromCenterYards: pinSheet?.xFromCenterYards ?? 0,
    yFromCenterYards: pinSheet?.yFromCenterYards ?? 0,
  };
  const paces = pinPaces(
    {
      ...sheet,
      note,
      updatedAt: pinSheet?.updatedAt ?? new Date(0).toISOString(),
    },
    hole,
  );

  const puttRead = useMemo(() => {
    if (!complex || !showLidar || !puttBall) return null;
    return analyzePuttLine(complex, puttBall.x, puttBall.y, sheet.xFromCenterYards, sheet.yFromCenterYards);
  }, [complex, showLidar, puttBall, sheet.xFromCenterYards, sheet.yFromCenterYards]);

  const savePin = (x: number, y: number, nextNote = note) => {
    const clamped = clampPinSheet({ xFromCenterYards: x, yFromCenterYards: y }, hole);
    onSave({
      ...clamped,
      note: nextNote,
      updatedAt: new Date().toISOString(),
    });
  };

  const handlePointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const transformed = point.matrixTransform(ctm.inverse());
    const x = geometry.toLocalX(transformed.x);
    const y = geometry.toLocalY(transformed.y);
    if (tapMode === 'putt' && showLidar) {
      setPuttBall({ x, y });
    } else {
      savePin(x, y);
    }
  };

  const gridLines: ReactElement[] = [];
  for (let x = -Math.floor(hole.green.widthYards / 2); x <= Math.floor(hole.green.widthYards / 2); x += 5) {
    gridLines.push(
      <line key={`x${x}`} x1={geometry.sx(x)} x2={geometry.sx(x)} y1={geometry.sy(-hole.green.depthYards / 2)} y2={geometry.sy(hole.green.depthYards / 2)} stroke="rgba(244,245,242,0.1)" strokeDasharray="1.5 3" strokeWidth="0.3" />,
    );
  }
  for (let y = -Math.floor(hole.green.depthYards / 2); y <= Math.floor(hole.green.depthYards / 2); y += 5) {
    gridLines.push(
      <line key={`y${y}`} x1={geometry.sx(-hole.green.widthYards / 2)} x2={geometry.sx(hole.green.widthYards / 2)} y1={geometry.sy(y)} y2={geometry.sy(y)} stroke="rgba(244,245,242,0.1)" strokeDasharray="1.5 3" strokeWidth="0.3" />,
    );
  }

  const pinX = geometry.sx(sheet.xFromCenterYards);
  const pinY = geometry.sy(sheet.yFromCenterYards);
  const greenClipId = `green-complex-clip-${hole.id}`;
  const frameClipId = `green-frame-clip-${hole.id}`;

  return (
    <section className="panel" aria-label="Green zoom and pin sheet">
      <div className="panel-inner">
        <div className="panel-heading">
          <div>
            <p className="panel-kicker">
              Green Complex · Hole {hole.number} · {hole.name}
            </p>
            <h2 className="panel-title">
              {complex ? 'LiDAR Green Book' : 'Green Zoom'}
            </h2>
            <p className="panel-subtitle">
              {showLidar
                ? 'Real 1m USGS 3DEP Airborne LiDAR contours & break arrows. Tap to set pin or read a putt.'
                : 'Tap the exact pin position. Coordinates save as paces from each edge.'}
            </p>
          </div>
          <button type="button" className="ghost-button" onClick={() => savePin(0, 0, note)}>
            Center pin
          </button>
        </div>

        {complex && (
          <div className="green-controls-bar">
            {showLidar ? (
              <>
                <div className="map-mode-group" aria-label="Green interaction mode">
                  <button type="button" className={tapMode === 'pin' ? 'active' : ''} onClick={() => setTapMode('pin')}>
                    Set Pin
                  </button>
                  <button type="button" className={tapMode === 'putt' ? 'active' : ''} onClick={() => setTapMode('putt')}>
                    Read Putt
                  </button>
                </div>
                <div className="layer-toggles" aria-label="LiDAR green layers">
                  <button type="button" className={`layer-pill ${showHeatmap ? 'active' : ''}`} onClick={() => setShowHeatmap((v) => !v)}>
                    Slope
                  </button>
                  <button type="button" className={`layer-pill ${showContours ? 'active' : ''}`} onClick={() => setShowContours((v) => !v)}>
                    0.5ft Contours
                  </button>
                  <button type="button" className={`layer-pill ${showArrows ? 'active' : ''}`} onClick={() => setShowArrows((v) => !v)}>
                    Arrows
                  </button>
                </div>
              </>
            ) : (
              <div className="usga-green-notice" data-testid="usga-green-notice">
                USGA Mode active — LiDAR slope heatmap, contours, and putt reader hidden (Rule 4.3).
              </div>
            )}
          </div>
        )}

        <div className="green-layout">
          <div>
            <svg
              ref={svgRef}
              className="green-zoom-svg"
              viewBox={`0 0 ${geometry.width} ${geometry.height}`}
              role="img"
              aria-label="Interactive green pin placement"
              data-testid="green-complex-svg"
              onPointerDown={handlePointerDown}
            >
              <defs>
                <clipPath id={frameClipId}>
                  <rect width={geometry.width} height={geometry.height} rx="4" />
                </clipPath>
                {complex && (
                  <clipPath id={greenClipId}>
                    <polygon points={geometry.polyToPoints(complex.polygon)} />
                  </clipPath>
                )}
              </defs>

              <rect width={geometry.width} height={geometry.height} rx="4" fill="#0d1b14" />

              <g clipPath={`url(#${frameClipId})`}>
                {complex ? (
                  <>
                    {complex.surroundWaters.map((poly, idx) => (
                      <polygon
                        key={`gw-${idx}`}
                        points={geometry.polyToPoints(poly)}
                        fill="#0b6f96"
                        stroke="#38bdf8"
                        strokeWidth="0.6"
                        opacity="0.88"
                      />
                    ))}
                    {complex.surroundBunkers.map((poly, idx) => (
                      <polygon
                        key={`gb-${idx}`}
                        points={geometry.polyToPoints(poly)}
                        fill="#d8b66f"
                        stroke="#8c6f33"
                        strokeWidth="0.45"
                        opacity="0.92"
                      />
                    ))}

                    <polygon
                      points={geometry.polyToPoints(complex.polygon)}
                      fill="#235737"
                      stroke="#2b6e44"
                      strokeWidth="3.2"
                      strokeLinejoin="round"
                      opacity="0.65"
                    />
                    <polygon
                      points={geometry.polyToPoints(complex.polygon)}
                      fill="#2d7a4a"
                      stroke="#9ad7a8"
                      strokeWidth="0.7"
                      strokeLinejoin="round"
                    />

                    {showLidar && lidarLayers && (
                      <g clipPath={`url(#${greenClipId})`} data-testid="lidar-overlay">
                        {showHeatmap &&
                          lidarLayers.cells.map((cell, idx) => (
                            <rect
                              key={`hc-${idx}`}
                              x={geometry.sx(cell.x)}
                              y={geometry.sy(cell.y)}
                              width={cell.w}
                              height={cell.h}
                              fill={cell.color}
                              opacity="0.58"
                            />
                          ))}

                        {showContours &&
                          lidarLayers.contours.map((seg, idx) => (
                            <line
                              key={`ct-${idx}`}
                              x1={geometry.sx(seg.x1)}
                              y1={geometry.sy(seg.y1)}
                              x2={geometry.sx(seg.x2)}
                              y2={geometry.sy(seg.y2)}
                              stroke={seg.major ? 'rgba(244,245,242,0.72)' : 'rgba(244,245,242,0.34)'}
                              strokeWidth={seg.major ? '0.42' : '0.24'}
                            />
                          ))}

                        {showArrows &&
                          lidarLayers.arrows.map((arrow, idx) => {
                            const len = Math.min(2.6, 1.0 + arrow.slopePct * 0.28);
                            const ax = geometry.sx(arrow.x);
                            const ay = geometry.sy(arrow.y);
                            // Note: SVG y increases downward while local +y is back (upward)
                            const ux = arrow.dx;
                            const uy = -arrow.dy;
                            const tipX = ax + ux * len;
                            const tipY = ay + uy * len;
                            const baseX = ax - ux * (len * 0.45);
                            const baseY = ay - uy * (len * 0.45);
                            const head = 0.72;
                            const leftX = tipX - ux * head - uy * (head * 0.55);
                            const leftY = tipY - uy * head + ux * (head * 0.55);
                            const rightX = tipX - ux * head + uy * (head * 0.55);
                            const rightY = tipY - uy * head - ux * (head * 0.55);
                            return (
                              <g key={`ar-${idx}`} pointerEvents="none" opacity="0.92">
                                <line x1={baseX} y1={baseY} x2={tipX} y2={tipY} stroke="#f4f5f2" strokeWidth="0.34" strokeLinecap="round" />
                                <polygon points={`${tipX},${tipY} ${leftX},${leftY} ${rightX},${rightY}`} fill="#f4f5f2" />
                              </g>
                            );
                          })}
                      </g>
                    )}

                    <polygon
                      points={geometry.polyToPoints(complex.polygon)}
                      fill="none"
                      stroke="#9ad7a8"
                      strokeWidth="0.75"
                      strokeLinejoin="round"
                      pointerEvents="none"
                    />
                  </>
                ) : (
                  <>
                    <ellipse cx={geometry.sx(0)} cy={geometry.sy(0)} rx={hole.green.widthYards / 2} ry={hole.green.depthYards / 2} fill="#3f965e" stroke="#9ad7a8" strokeWidth="1.2" />
                    <ellipse cx={geometry.sx(0)} cy={geometry.sy(0)} rx={hole.green.widthYards / 2 + 3.5} ry={hole.green.depthYards / 2 + 3.5} fill="none" stroke="rgba(244,245,242,0.2)" strokeDasharray="3 3" />
                    {gridLines}
                    <line x1={geometry.sx(0)} x2={geometry.sx(0)} y1={geometry.sy(-hole.green.depthYards / 2)} y2={geometry.sy(hole.green.depthYards / 2)} stroke="rgba(244,245,242,0.24)" />
                    <line x1={geometry.sx(-hole.green.widthYards / 2)} x2={geometry.sx(hole.green.widthYards / 2)} y1={geometry.sy(0)} y2={geometry.sy(0)} stroke="rgba(244,245,242,0.24)" />
                  </>
                )}
              </g>

              <g pointerEvents="none" fontFamily="IBM Plex Mono, monospace" fontSize="2.2" fontWeight="700" fill="rgba(244,245,242,0.82)">
                <text x={geometry.width / 2} y={geometry.height - 1.6} textAnchor="middle">FRONT (APPROACH)</text>
                <text x={geometry.width / 2} y={3.1} textAnchor="middle">BACK</text>
              </g>

              {showLidar && puttBall && (
                <g pointerEvents="none" data-testid="putt-line-graphic">
                  <line
                    x1={geometry.sx(puttBall.x)}
                    y1={geometry.sy(puttBall.y)}
                    x2={pinX}
                    y2={pinY}
                    stroke="#d4af37"
                    strokeWidth="0.65"
                    strokeDasharray="1.4 1.1"
                  />
                  <circle cx={geometry.sx(puttBall.x)} cy={geometry.sy(puttBall.y)} r="1.25" fill="#f4f5f2" stroke="#090b0a" strokeWidth="0.4" />
                </g>
              )}

              <g pointerEvents="none">
                <line x1={pinX} y1={pinY} x2={pinX} y2={pinY - 6.5} stroke="#f4f5f2" strokeWidth="0.65" />
                <path d={`M ${pinX} ${pinY - 6.5} L ${pinX + 4.2} ${pinY - 5.2} L ${pinX} ${pinY - 3.9} Z`} fill="#ef4444" />
                <circle cx={pinX} cy={pinY} r="1.35" fill="#f4f5f2" stroke="#090b0a" strokeWidth="0.45" />
              </g>
            </svg>

            {showLidar && complex && (
              <div className="slope-legend" aria-label="Slope severity legend">
                <span><i style={{ background: '#1f8a52' }} />&lt;1.2%</span>
                <span><i style={{ background: '#65a30d' }} />1.2–2.2%</span>
                <span><i style={{ background: '#d4af37' }} />2.2–3.4%</span>
                <span><i style={{ background: '#ea580c' }} />3.4–4.8%</span>
                <span><i style={{ background: '#dc2626' }} />4.8%+</span>
              </div>
            )}
          </div>

          <div>
            {showLidar && puttRead && (
              <div className="putt-read-card" data-testid="putt-read-card">
                <div className="putt-read-head">
                  <span className="panel-kicker">LiDAR Putt Read</span>
                  <button type="button" className="ghost-button tiny" onClick={() => setPuttBall(null)}>
                    Clear
                  </button>
                </div>
                <strong className="putt-read-summary">{puttRead.summary}</strong>
                <p className="small-text">
                  Max slope along line: {puttRead.maxSlopePct.toFixed(1)}% · Arrows point downhill
                </p>
              </div>
            )}

            {showLidar && complex && (
              <div className="pin-paces lidar-metrics" data-testid="lidar-metrics">
                <div className="metric-card">
                  <span className="metric-label">Green Relief</span>
                  <strong>{complex.reliefFt.toFixed(1)} ft</strong>
                </div>
                <div className="metric-card">
                  <span className="metric-label">Avg Slope</span>
                  <strong>{complex.avgSlopePct.toFixed(1)}%</strong>
                </div>
                <div className="metric-card">
                  <span className="metric-label">Drains Toward</span>
                  <strong className="drain-val">{complex.dominantDrain}</strong>
                </div>
                <div className="metric-card">
                  <span className="metric-label">Green Size</span>
                  <strong>{hole.green.widthYards}×{hole.green.depthYards}y</strong>
                </div>
              </div>
            )}

            <div className="pin-paces">
              <div className="metric-card">
                <span className="metric-label">From front</span>
                <strong>{paces.fromFront}y</strong>
              </div>
              <div className="metric-card">
                <span className="metric-label">From back</span>
                <strong>{paces.fromBack}y</strong>
              </div>
              <div className="metric-card">
                <span className="metric-label">From left</span>
                <strong>{paces.fromLeft}y</strong>
              </div>
              <div className="metric-card">
                <span className="metric-label">From right</span>
                <strong>{paces.fromRight}y</strong>
              </div>
            </div>

            {complex && (
              <p className="lidar-provenance">
                Source: {complex.source}
              </p>
            )}

            <div className="hr" />
            <label className="field wide">
              <span>Tour caddie note</span>
              <textarea
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Dead long — miss short left"
              />
            </label>
            <div className="control-row">
              <button type="button" className="gold-button" onClick={() => savePin(sheet.xFromCenterYards, sheet.yFromCenterYards, note)}>
                Save pin sheet
              </button>
              <span className="small-text">{pinSheet ? `Updated ${new Date(pinSheet.updatedAt).toLocaleDateString()}` : 'Center pin until tapped'}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
