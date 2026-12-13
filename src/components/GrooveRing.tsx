import { useEffect, useRef } from 'react';
import { GROOVE_STYLES } from '../audio/patterns';
import type { EngineSnapshot } from '../audio/grooveEngine';

interface GrooveRingProps {
  snapshot: EngineSnapshot;
  pulseActive: boolean;
  onStartListening: () => void;
  onStartJamming: () => void;
  onStop: () => void;
  onTapTempo: () => void;
  onBpmChange: (bpm: number) => void;
  onToggleTempoLock: () => void;
}

function describeArc(
  cx: number,
  cy: number,
  radius: number,
  startDeg: number,
  endDeg: number
): string {
  const rad = (deg: number) => ((deg - 90) * Math.PI) / 180;
  const x1 = cx + radius * Math.cos(rad(startDeg));
  const y1 = cy + radius * Math.sin(rad(startDeg));
  const x2 = cx + radius * Math.cos(rad(endDeg));
  const y2 = cy + radius * Math.sin(rad(endDeg));
  const largeArc = endDeg - startDeg <= 180 ? '0' : '1';
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

export function GrooveRing({
  snapshot,
  pulseActive,
  onStartListening,
  onStartJamming,
  onStop,
  onTapTempo,
  onBpmChange,
  onToggleTempoLock,
}: GrooveRingProps) {
  const style = GROOVE_STYLES[snapshot.styleId];
  const beats = style.beatsPerBar;
  const gapDeg = 8;
  const spanDeg = (360 - beats * gapDeg) / beats;
  const [minBpm, maxBpm] = style.bpmRange;

  const isListening = snapshot.mode === 'listening';
  const isJamming = snapshot.mode === 'jamming';

  const prevModeRef = useRef(snapshot.mode);
  const transportRef = useRef<HTMLDivElement>(null);
  const listenBtnRef = useRef<HTMLButtonElement>(null);
  const stopBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const prevMode = prevModeRef.current;
    prevModeRef.current = snapshot.mode;
    const active = document.activeElement;
    const focusInsideTransport =
      active instanceof HTMLElement && transportRef.current?.contains(active);
    if (!focusInsideTransport && active !== document.body) return;

    if (prevMode === 'idle' && snapshot.mode !== 'idle') {
      stopBtnRef.current?.focus();
    } else if (prevMode !== 'idle' && snapshot.mode === 'idle') {
      listenBtnRef.current?.focus();
    }
  }, [snapshot.mode]);

  const statusText = isListening
    ? snapshot.tempoEstimate.onsetCount > 0
      ? `Catching ${snapshot.tempoEstimate.detectedFeel} ${snapshot.tempoEstimate.detectedMeter} (${snapshot.tempoEstimate.onsetCount} beats)`
      : 'Listening for your playing'
    : isJamming
      ? snapshot.isFillBar
        ? `Bar ${snapshot.bar} Fill`
        : `Bar ${snapshot.bar} Beat ${snapshot.beat}`
      : `${style.meter} ${style.name}`;

  const inputScale = Math.min(1, snapshot.inputLevel);
  const confidenceProgress = isListening
    ? Math.max(0.08, snapshot.tempoEstimate.confidence)
    : isJamming
      ? 1
      : 0;

  return (
    <section className="stage-hero" aria-label="Groove dial and transport">
      <div className="dial-frame" data-mode={snapshot.mode} data-pulse={pulseActive}>
        <svg
          className="dial-svg"
          viewBox="0 0 320 320"
          aria-hidden="true"
        >
          {/* Outer input meter ring */}
          <circle
            cx="160"
            cy="160"
            r="146"
            className="dial-track-outer"
          />
          <circle
            cx="160"
            cy="160"
            r="146"
            className="dial-input-ring"
            style={{
              strokeDasharray: `${2 * Math.PI * 146}`,
              strokeDashoffset: `${2 * Math.PI * 146 * (1 - inputScale * 0.92)}`,
            }}
          />

          {/* Listening confidence ring */}
          {isListening && (
            <circle
              cx="160"
              cy="160"
              r="134"
              className="dial-confidence-ring"
              style={{
                strokeDasharray: `${2 * Math.PI * 134}`,
                strokeDashoffset: `${2 * Math.PI * 134 * (1 - confidenceProgress)}`,
              }}
            />
          )}

          {/* Segmented beat arcs */}
          {Array.from({ length: beats }, (_, idx) => {
            const start = idx * (spanDeg + gapDeg) + gapDeg / 2;
            const end = start + spanDeg;
            const isCurrentBeat = isJamming && snapshot.beat === idx + 1;
            const isDownbeat = idx === 0;
            return (
              <path
                key={idx}
                d={describeArc(160, 160, 118, start, end)}
                className={[
                  'dial-beat-arc',
                  isCurrentBeat ? 'is-active' : '',
                  isDownbeat ? 'is-downbeat' : '',
                  snapshot.isFillBar && isJamming ? 'is-fill' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              />
            );
          })}
        </svg>

        <div className="dial-core">
          <p className="dial-status" aria-live="polite">
            {statusText}
          </p>

          <div className="bpm-cluster">
            <button
              type="button"
              className="bpm-nudge"
              aria-label="Decrease tempo by 2 BPM"
              onClick={() => onBpmChange(snapshot.bpm - 2)}
              disabled={snapshot.bpm <= minBpm}
            >
              -
            </button>
            <div className="bpm-readout">
              <span className="bpm-value">{snapshot.bpm}</span>
              <span className="bpm-unit">BPM</span>
            </div>
            <button
              type="button"
              className="bpm-nudge"
              aria-label="Increase tempo by 2 BPM"
              onClick={() => onBpmChange(snapshot.bpm + 2)}
              disabled={snapshot.bpm >= maxBpm}
            >
              +
            </button>
          </div>

          <div className="dial-subcontrols">
            <button
              type="button"
              className="chip-toggle"
              aria-pressed={snapshot.tempoLocked}
              onClick={onToggleTempoLock}
            >
              {snapshot.tempoLocked ? 'Tempo locked' : 'Follow tempo'}
            </button>
            <span className="meter-badge">{style.meter}</span>
            <span className="role-badge" data-role={snapshot.activeIntensity}>
              {snapshot.activeIntensity === 'build' ? 'Build' : 'Support'}
            </span>
          </div>
        </div>
      </div>

      {snapshot.micError && (
        <p className="mic-notice" role="status">
          {snapshot.micError}
        </p>
      )}

      <div ref={transportRef} className="transport-bar">
        {snapshot.mode === 'idle' ? (
          <>
            <button
              ref={listenBtnRef}
              type="button"
              className="btn-primary"
              onClick={onStartListening}
            >
              Listen and join
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={onStartJamming}
            >
              Jam now
            </button>
          </>
        ) : (
          <button
            ref={stopBtnRef}
            type="button"
            className="btn-stop"
            onClick={onStop}
          >
            Stop jam
          </button>
        )}

        <button
          type="button"
          className="btn-strum"
          onClick={onTapTempo}
        >
          {isListening ? 'Test strum' : 'Tap tempo'}
        </button>
      </div>
    </section>
  );
}
