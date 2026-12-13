import { useEffect, useRef } from 'react';
import { GROOVE_STYLES, mapDrumToCajon } from '../audio/patterns';
import type { EngineSnapshot } from '../audio/grooveEngine';
import type { DrumVoice, IntensityMode, StyleId, VoiceId } from '../audio/types';

interface ConsoleControlsProps {
  snapshot: EngineSnapshot;
  activeVoices: Record<string, number>;
  onSelectStyle: (styleId: StyleId) => void;
  onChangeIntensityMode: (mode: IntensityMode) => void;
  onChangeSwing: (value: number) => void;
  onChangeHumanize: (value: number) => void;
  onChangeVolume: (value: number) => void;
  onChangeSensitivity: (value: number) => void;
  onToggleAutoFills: (checked: boolean) => void;
  onToggleDynamicFollow: (checked: boolean) => void;
  onToggleAutoAdapt: (checked: boolean) => void;
  onTriggerPad: (voice: DrumVoice) => void;
}

interface PadSpec {
  drumVoice: DrumVoice;
  drumLabel: string;
  cajonLabel: string;
}

const PAD_SPECS: PadSpec[] = [
  { drumVoice: 'kick', drumLabel: 'Kick', cajonLabel: 'Bass' },
  { drumVoice: 'snare', drumLabel: 'Snare', cajonLabel: 'Slap' },
  { drumVoice: 'hat_closed', drumLabel: 'Hi-Hat', cajonLabel: 'Side' },
  { drumVoice: 'ride', drumLabel: 'Ride', cajonLabel: 'Tone' },
  { drumVoice: 'cross_stick', drumLabel: 'Rim', cajonLabel: 'Tap' },
  { drumVoice: 'tom_low', drumLabel: 'Tom', cajonLabel: 'Low' },
];

function RangeSlider({
  id,
  label,
  value,
  min,
  max,
  step,
  displayValue,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  displayValue: string;
  onChange: (value: number) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    const pct = ((value - min) / (max - min)) * 100;
    el.style.setProperty('--progress', `${pct.toFixed(1)}%`);
  }, [value, min, max]);

  return (
    <div className="slider-row">
      <div className="slider-header">
        <label htmlFor={id}>{label}</label>
        <span className="slider-value">{displayValue}</span>
      </div>
      <input
        ref={inputRef}
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

export function ConsoleControls({
  snapshot,
  activeVoices,
  onSelectStyle,
  onChangeIntensityMode,
  onChangeSwing,
  onChangeHumanize,
  onChangeVolume,
  onChangeSensitivity,
  onToggleAutoFills,
  onToggleDynamicFollow,
  onToggleAutoAdapt,
  onTriggerPad,
}: ConsoleControlsProps) {
  const styleList = Object.values(GROOVE_STYLES);

  return (
    <section className="console-grid" aria-label="Groove settings and instrument pads">
      <div className="console-panel">
        <div className="panel-heading">
          <h2>Groove style</h2>
          <span className="panel-subtitle">
            {GROOVE_STYLES[snapshot.styleId].subtitle}
          </span>
        </div>

        <div className="style-grid" role="group" aria-label="Style presets">
          {styleList.map((style) => {
            const selected = snapshot.styleId === style.id;
            return (
              <button
                key={style.id}
                type="button"
                className="style-button"
                aria-pressed={selected}
                onClick={() => onSelectStyle(style.id)}
              >
                <span className="style-name">{style.name}</span>
                <span className="style-meter">{style.meter}</span>
              </button>
            );
          })}
        </div>

        <div className="intensity-row">
          <span className="intensity-label" id="intensity-group-label">
            Groove density
          </span>
          <div
            className="intensity-switch"
            role="group"
            aria-labelledby="intensity-group-label"
          >
            {(['auto', 'support', 'build'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                className="intensity-option"
                aria-pressed={snapshot.intensityMode === mode}
                onClick={() => onChangeIntensityMode(mode)}
              >
                {mode === 'auto' ? 'Auto' : mode === 'support' ? 'Support' : 'Build'}
              </button>
            ))}
          </div>
        </div>

        <div className="feel-controls">
          <RangeSlider
            id="swing-slider"
            label="Swing feel"
            value={snapshot.swing}
            min={0}
            max={0.55}
            step={0.02}
            displayValue={`${Math.round((snapshot.swing / 0.55) * 100)}%`}
            onChange={onChangeSwing}
          />
          <RangeSlider
            id="humanize-slider"
            label="Humanize"
            value={snapshot.humanize}
            min={0}
            max={1}
            step={0.05}
            displayValue={`${Math.round(snapshot.humanize * 100)}%`}
            onChange={onChangeHumanize}
          />
        </div>

        <div className="toggle-row">
          <label htmlFor="auto-fills-toggle" className="check-label">
            <input
              id="auto-fills-toggle"
              type="checkbox"
              checked={snapshot.autoFills}
              onChange={(e) => onToggleAutoFills(e.target.checked)}
            />
            <span>4-bar fills</span>
          </label>

          <label htmlFor="dynamic-follow-toggle" className="check-label">
            <input
              id="dynamic-follow-toggle"
              type="checkbox"
              checked={snapshot.dynamicFollow}
              onChange={(e) => onToggleDynamicFollow(e.target.checked)}
            />
            <span>Follow loudness</span>
          </label>

          <label htmlFor="auto-adapt-toggle" className="check-label">
            <input
              id="auto-adapt-toggle"
              type="checkbox"
              checked={snapshot.autoAdaptGroove}
              onChange={(e) => onToggleAutoAdapt(e.target.checked)}
            />
            <span>Auto-adapt style</span>
          </label>
        </div>
      </div>

      <div className="console-panel">
        <div className="panel-heading">
          <h2>{snapshot.kit === 'cajon' ? 'Cajón deck' : 'Drum deck'}</h2>
          <span className="panel-subtitle">
            {snapshot.dynamicFollow
              ? `Dynamics ${Math.round(snapshot.dynamicsFactor * 100)}%`
              : 'Fixed velocity'}
          </span>
        </div>

        <div className="pads-grid" role="group" aria-label="Percussion triggers">
          {PAD_SPECS.map((pad) => {
            const voiceId: VoiceId =
              snapshot.kit === 'cajon'
                ? mapDrumToCajon(pad.drumVoice)
                : pad.drumVoice;
            const hitAgeMs = activeVoices[voiceId]
              ? Date.now() - activeVoices[voiceId]
              : Infinity;
            const isLit = hitAgeMs < 130;
            const label = snapshot.kit === 'cajon' ? pad.cajonLabel : pad.drumLabel;
            return (
              <button
                key={pad.drumVoice}
                type="button"
                className={`pad-button${isLit ? ' is-lit' : ''}`}
                onClick={() => onTriggerPad(pad.drumVoice)}
              >
                <span className="pad-indicator" aria-hidden="true" />
                <span className="pad-label">{label}</span>
              </button>
            );
          })}
        </div>

        <div className="mix-controls">
          <RangeSlider
            id="band-volume-slider"
            label="Band volume"
            value={snapshot.volume}
            min={0}
            max={1}
            step={0.02}
            displayValue={`${Math.round(snapshot.volume * 100)}%`}
            onChange={onChangeVolume}
          />
          <RangeSlider
            id="mic-sensitivity-slider"
            label="Mic sensitivity"
            value={snapshot.micSensitivity}
            min={0.15}
            max={1}
            step={0.05}
            displayValue={`${Math.round(snapshot.micSensitivity * 100)}%`}
            onChange={onChangeSensitivity}
          />
        </div>
      </div>
    </section>
  );
}
