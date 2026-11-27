import { useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactElement } from 'react';
import { clampPinSheet, pinPaces } from '../lib/geo';
import type { Hole, PinSheet } from '../types/golf';

interface GreenZoomProps {
  hole: Hole;
  pinSheet: PinSheet | null;
  onSave: (pin: PinSheet) => void;
}

export function GreenZoom({ hole, pinSheet, onSave }: GreenZoomProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [note, setNote] = useState(pinSheet?.note ?? '');

  useEffect(() => {
    setNote(pinSheet?.note ?? '');
    // The note resets only when the golfer changes holes; pin taps should not overwrite typing.
  }, [hole.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const geometry = useMemo(() => {
    const pad = 8;
    const width = hole.green.widthYards + pad * 2;
    const height = hole.green.depthYards + pad * 2;
    const sx = (x: number) => x + hole.green.widthYards / 2 + pad;
    const sy = (y: number) => hole.green.depthYards / 2 + pad - y;
    return { pad, width, height, sx, sy };
  }, [hole]);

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
    const x = transformed.x - hole.green.widthYards / 2 - geometry.pad;
    const y = hole.green.depthYards / 2 + geometry.pad - transformed.y;
    savePin(x, y);
  };

  const gridLines: ReactElement[] = [];
  for (let x = -Math.floor(hole.green.widthYards / 2); x <= Math.floor(hole.green.widthYards / 2); x += 5) {
    gridLines.push(
      <line key={`x${x}`} x1={geometry.sx(x)} x2={geometry.sx(x)} y1={geometry.sy(-hole.green.depthYards / 2)} y2={geometry.sy(hole.green.depthYards / 2)} stroke="rgba(244,245,242,0.12)" strokeDasharray="2 4" />,
    );
  }
  for (let y = -Math.floor(hole.green.depthYards / 2); y <= Math.floor(hole.green.depthYards / 2); y += 5) {
    gridLines.push(
      <line key={`y${y}`} x1={geometry.sx(-hole.green.widthYards / 2)} x2={geometry.sx(hole.green.widthYards / 2)} y1={geometry.sy(y)} y2={geometry.sy(y)} stroke="rgba(244,245,242,0.12)" strokeDasharray="2 4" />,
    );
  }

  const pinX = geometry.sx(sheet.xFromCenterYards);
  const pinY = geometry.sy(sheet.yFromCenterYards);

  return (
    <section className="panel" aria-label="Green zoom and pin sheet">
      <div className="panel-inner">
        <div className="panel-heading">
          <div>
            <p className="panel-kicker">Pin sheet · Hole {hole.number}</p>
            <h2 className="panel-title">Green Zoom</h2>
            <p className="panel-subtitle">Tap the exact pin position. Coordinates save as paces from each edge.</p>
          </div>
          <button type="button" className="ghost-button" onClick={() => savePin(0, 0, note)}>
            Center pin
          </button>
        </div>

        <div className="green-layout">
          <svg
            ref={svgRef}
            className="green-zoom-svg"
            viewBox={`0 0 ${geometry.width} ${geometry.height}`}
            role="img"
            aria-label="Interactive green pin placement"
            onPointerDown={handlePointerDown}
          >
            <rect width={geometry.width} height={geometry.height} rx="5" fill="#10291f" />
            <ellipse cx={geometry.sx(0)} cy={geometry.sy(0)} rx={hole.green.widthYards / 2} ry={hole.green.depthYards / 2} fill="#3f965e" stroke="#9ad7a8" strokeWidth="1.2" />
            <ellipse cx={geometry.sx(0)} cy={geometry.sy(0)} rx={hole.green.widthYards / 2 + 3.5} ry={hole.green.depthYards / 2 + 3.5} fill="none" stroke="rgba(244,245,242,0.2)" strokeDasharray="3 3" />
            {gridLines}
            <line x1={geometry.sx(0)} x2={geometry.sx(0)} y1={geometry.sy(-hole.green.depthYards / 2)} y2={geometry.sy(hole.green.depthYards / 2)} stroke="rgba(244,245,242,0.24)" />
            <line x1={geometry.sx(-hole.green.widthYards / 2)} x2={geometry.sx(hole.green.widthYards / 2)} y1={geometry.sy(0)} y2={geometry.sy(0)} stroke="rgba(244,245,242,0.24)" />
            <g pointerEvents="none" fontFamily="IBM Plex Mono, monospace" fontSize="2.4" fontWeight="700" fill="#f4f5f2">
              <text x={geometry.sx(0)} y={geometry.sy(-hole.green.depthYards / 2) + 3} textAnchor="middle">FRONT</text>
              <text x={geometry.sx(0)} y={geometry.sy(hole.green.depthYards / 2) - 1.5} textAnchor="middle">BACK</text>
              <text x={geometry.sx(-hole.green.widthYards / 2) + 1.3} y={geometry.sy(0)} transform={`rotate(-90 ${geometry.sx(-hole.green.widthYards / 2) + 1.3} ${geometry.sy(0)})`}>LEFT</text>
              <text x={geometry.sx(hole.green.widthYards / 2) - 1.3} y={geometry.sy(0)} transform={`rotate(90 ${geometry.sx(hole.green.widthYards / 2) - 1.3} ${geometry.sy(0)})`}>RIGHT</text>
            </g>
            <g pointerEvents="none">
              <line x1={pinX} y1={pinY} x2={pinX} y2={pinY - 7} stroke="#f4f5f2" strokeWidth="0.7" />
              <path d={`M ${pinX} ${pinY - 7} L ${pinX + 4.5} ${pinY - 5.7} L ${pinX} ${pinY - 4.4} Z`} fill="#ef4444" />
              <circle cx={pinX} cy={pinY} r="1.45" fill="#f4f5f2" stroke="#090b0a" strokeWidth="0.45" />
            </g>
          </svg>

          <div>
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
