import { useEffect, type ChangeEvent, type CSSProperties } from 'react';
import { useActions, useSection } from '@/ui/context';
import type { SettingsView } from '@/ui/store';

/**
 * Settings (ask A31), from the title and from the in-run menu: sound levels and mute, the frame-rate readout, and
 * the controls. Every change is saved at once. Escape goes back.
 */

const LEVELS: { key: 'volume' | 'music' | 'effects' | 'voice'; label: string }[] = [
  { key: 'volume', label: 'Master' },
  { key: 'music', label: 'Music' },
  { key: 'effects', label: 'Effects' },
  { key: 'voice', label: 'Voices' },
];

const CONTROLS: [string, string][] = [
  ['WASD · screen edge', 'Move the camera'],
  ['Wheel', 'Zoom'],
  ['Click', 'Select a hero or an enemy'],
  ['Right-click', 'Focus fire · send the Builder'],
  ['Space', 'Start the wave · pause'],
  ['1 2 3', 'Game speed'],
  ['T I P', 'Tavern · Armoury · Portal'],
  ['M', 'Mute'],
  ['F2', 'Frame rate'],
  ['Esc', 'Back · menu'],
];

export function SettingsSheet() {
  const menu = useSection('menu');
  const { setAudio, toggleFps, setPanel } = useActions();
  const s: SettingsView = menu.settings;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      setPanel('title');
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [setPanel]);
  return (
    <section className="plate sheet acc settings" aria-label="Settings">
      <div className="hd">
        <span className="cap">Settings</span>
        <span className="keys" aria-hidden="true">
          <b className="kc wide">Esc</b>
        </span>
        <button type="button" className="x" aria-label="Close" onClick={() => setPanel('title')} />
      </div>
      <div className="body">
        <div className="scol">
          <span className="fl">Sound</span>
          {LEVELS.map(({ key, label }, i) => (
            <label key={key} className={`slev ${s.muted ? 'muted' : ''}`}>
              <span className="sl">{label}</span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={Math.round(s[key] * 100)}
                autoFocus={i === 0}
                onChange={(e: ChangeEvent<HTMLInputElement>) => setAudio({ [key]: Number(e.target.value) / 100 })}
                style={{ '--v': `${s[key] * 100}%` } as CSSProperties}
              />
              <span className="sv num">{Math.round(s[key] * 100)}</span>
            </label>
          ))}
          <Toggle label="Mute" on={s.muted} onFlip={() => setAudio({ muted: !s.muted })} keyHint="M" />
          <span className="fl">Display</span>
          <Toggle label="Frame rate" on={s.fps} onFlip={toggleFps} keyHint="F2" />
        </div>
        <div className="scol">
          <span className="fl">Controls</span>
          <dl className="ctl">
            {CONTROLS.map(([keys, what]) => (
              <div key={keys}>
                <dt>{keys}</dt>
                <dd>{what}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}

function Toggle({ label, on, onFlip, keyHint }: { label: string; on: boolean; onFlip: () => void; keyHint: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} className={`stog ${on ? 'on' : ''}`} onClick={onFlip}>
      <span className="sl">{label}</span>
      <span className="sw" aria-hidden="true">
        <i />
      </span>
      <b className="kc">{keyHint}</b>
    </button>
  );
}
