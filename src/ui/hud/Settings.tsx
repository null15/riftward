import { useEffect, useRef, useState, type CSSProperties, type Ref } from 'react';
import { useActions, useSection } from '@/ui/context';
import type { SettingsView } from '@/ui/store';
import { CampStage, useStage } from './CampStage';
import { Icon } from './kit';
import { HUD_LEGACY_SCALE, UI_SCALE_DEFAULT, UI_SCALE_MAX, UI_SCALE_MIN, UI_SCALE_STEP } from './scale';

/**
 * Settings (ask A56, round 7 mockup v10 screen 02): an etched glass panel with the four sound levels as sliders with
 * diamond thumbs, Mute (M) and the frame-rate readout (F2) as switches, and the controls with their keys. Every change
 * is saved at once. The camp shows it under its gear (F10) and the title over the camp's bare projection (both in
 * Hub.tsx, which also owns their keys); in a run the in-run menu opens it over the battlefield (`RunSettings`).
 */

const LEVELS: { key: 'volume' | 'music' | 'effects' | 'voice'; label: string }[] = [
  { key: 'volume', label: 'Master' },
  { key: 'music', label: 'Music' },
  { key: 'effects', label: 'Effects' },
  { key: 'voice', label: 'Voices' },
];

/** Each control: its keys (caps), a word after them, and what it does. */
const CONTROLS: { keys: string[]; after?: string; what: string }[] = [
  { keys: ['W', 'A', 'S', 'D'], after: 'screen edge', what: 'Move the camera' },
  { keys: ['Wheel'], what: 'Zoom' },
  { keys: ['Click'], what: 'Select a hero or an enemy' },
  { keys: ['Right-click'], what: 'Focus fire, send the Builder' },
  { keys: ['Space'], what: 'Start the wave, pause' },
  { keys: ['1', '2', '3'], what: 'Game speed' },
  { keys: ['T', 'I', 'P'], what: 'Tavern, Armoury, Portal' },
  { keys: ['M'], what: 'Mute' },
  { keys: ['F2'], what: 'Frame rate' },
  { keys: ['Esc'], what: 'Back, menu' },
];

export const SETTINGS_SIZE = { width: 600, height: 826 };

export function SettingsPanel({ notch, onClose, style }: { notch: boolean; onClose: () => void; style?: CSSProperties }) {
  const menu = useSection('menu');
  const { setAudio, toggleFps, setUiScale } = useActions();
  const s: SettingsView = menu.settings;
  const first = useRef<HTMLInputElement>(null);
  // Focus starts on Master, so the arrows move it at once; it goes back where it was on close.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    first.current?.focus({ preventScroll: true });
    return () => before?.focus?.({ preventScroll: true });
  }, []);
  return (
    <section className="glass cp-set" style={style} aria-label="Settings" role="dialog">
      {notch && (
        <svg className="notch" viewBox="0 0 28 14" aria-hidden="true">
          <path d="M0 14 L14 1 L28 14" fill="none" stroke="#cbbcff" strokeWidth="1.5" opacity="0.8" />
        </svg>
      )}
      <div className="hd">
        <Icon name="gear" />
        <span className="t-l">Settings</span>
        <span className="ckey end">F10</span>
        <button type="button" className="cbtn sm esc" aria-label="Close" onClick={onClose}>
          <span className="ckey">Esc</span>
          <Icon name="clear" />
        </button>
      </div>
      <div className="capl">
        <span>Sound</span>
      </div>
      <div className="cwell box">
        {LEVELS.map(({ key, label }, i) => (
          <Slider key={key} label={label} value={s[key]} muted={s.muted} inputRef={i === 0 ? first : undefined} onChange={(v) => setAudio({ [key]: v })} />
        ))}
      </div>
      <div className="cwell box">
        <ScaleSlider value={s.uiScale} onChange={setUiScale} />
        <Toggle label="Mute" keyHint="M" on={s.muted} onFlip={() => setAudio({ muted: !s.muted })} />
        <Toggle label="Frame rate" keyHint="F2" on={s.fps} onFlip={toggleFps} />
      </div>
      <div className="capl ctl-h">
        <span>Controls</span>
      </div>
      <dl className="cwell ctl">
        {CONTROLS.map((c) => (
          <div key={c.what} className="cr">
            <dt className="keys">
              {c.keys.map((k) => (
                <span key={k} className="ckey">
                  {k}
                </span>
              ))}
              {c.after && <span>{c.after}</span>}
            </dt>
            <dd>{c.what}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** A level from 0 to 100 in steps of 5: a lit bar, a diamond thumb and the value, over a native range input. */
function Slider({ label, value, muted, inputRef, onChange }: { label: string; value: number; muted: boolean; inputRef?: Ref<HTMLInputElement>; onChange: (v: number) => void }) {
  const [drag, setDrag] = useState(false);
  useEffect(() => {
    if (!drag) return;
    const up = () => setDrag(false);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [drag]);
  const v = Math.round(value * 100);
  return (
    <label className={`sl ${drag ? 'drag' : ''} ${muted ? 'muted' : ''}`}>
      <span className="b">{label}</span>
      <span className="cbar">
        <span className="cfill" style={{ width: `${v}%` }} />
        <span className="thumb" style={{ left: `${v}%` }} />
        {drag && (
          <span className="cwell vbub" style={{ left: `${v}%` }}>
            <span className="num bb">{v}</span>
          </span>
        )}
        <input
          ref={inputRef}
          type="range"
          min={0}
          max={100}
          step={5}
          value={v}
          aria-label={label}
          onPointerDown={() => setDrag(true)}
          onChange={(e) => onChange(Number(e.target.value) / 100)}
        />
      </span>
      <span className="v num t-m">{v}</span>
    </label>
  );
}

/** In-game HUD scale from 0.5x to 1.5x in steps of 0.05 (1.0x default, 1.3x legacy size). */
function ScaleSlider({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [drag, setDrag] = useState(false);
  useEffect(() => {
    if (!drag) return;
    const up = () => setDrag(false);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [drag]);
  const pct = ((value - UI_SCALE_MIN) / (UI_SCALE_MAX - UI_SCALE_MIN)) * 100;
  const defPct = ((UI_SCALE_DEFAULT - UI_SCALE_MIN) / (UI_SCALE_MAX - UI_SCALE_MIN)) * 100;
  const legacyPct = ((HUD_LEGACY_SCALE - UI_SCALE_MIN) / (UI_SCALE_MAX - UI_SCALE_MIN)) * 100;
  const text = `${value.toFixed(2).replace(/0$/, '')}×`;
  return (
    <label className={`sl ${drag ? 'drag' : ''}`} title="In-game HUD size (1.0× default, 1.3× previous size)">
      <span className="b">UI scale</span>
      <span className="cbar">
        <span className="tick" style={{ left: `${defPct}%` }} aria-hidden="true" />
        <span className="tick legacy" style={{ left: `${legacyPct}%` }} aria-hidden="true" />
        <span className="cfill" style={{ width: `${pct}%` }} />
        <span className="thumb" style={{ left: `${pct}%` }} />
        {drag && (
          <span className="cwell vbub" style={{ left: `${pct}%` }}>
            <span className="num bb">{text}</span>
          </span>
        )}
        <input
          type="range"
          min={Math.round(UI_SCALE_MIN * 100)}
          max={Math.round(UI_SCALE_MAX * 100)}
          step={Math.round(UI_SCALE_STEP * 100)}
          value={Math.round(value * 100)}
          aria-label="UI scale"
          aria-valuetext={text}
          onPointerDown={() => setDrag(true)}
          onChange={(e) => onChange(Number(e.target.value) / 100)}
        />
      </span>
      <span className="v num t-m">{text}</span>
    </label>
  );
}

function Toggle({ label, keyHint, on, onFlip }: { label: string; keyHint: string; on: boolean; onFlip: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="tg" onClick={onFlip}>
      <span className="b">{label}</span>
      <span className="ckey">{keyHint}</span>
      <span className="st dim">{on ? 'On' : 'Off'}</span>
      <span className="cwell sw" aria-hidden="true">
        <span className="knob" />
      </span>
    </button>
  );
}

/**
 * Settings from the in-run menu: the same panel, centred over the battlefield on a light scrim (the run waits under
 * the menu). Escape and F10 go back to the menu.
 */
export function RunSettings() {
  const { setPanel } = useActions();
  const stage = useStage();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' && e.code !== 'F10') return;
      e.preventDefault();
      e.stopPropagation();
      setPanel('title');
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [setPanel]);
  const left = Math.round((stage.w - SETTINGS_SIZE.width) / 2);
  const top = Math.round((stage.h - SETTINGS_SIZE.height) / 2);
  return (
    <CampStage stage={stage} className="run-set" label="Settings">
      <SettingsPanel notch={false} onClose={() => setPanel('title')} style={{ left: `${left}px`, top: `${top}px` }} />
    </CampStage>
  );
}
