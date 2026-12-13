import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { CONTENT } from '@/data';
import { useActions, useSection } from '@/ui/context';
import type { AccountView } from '@/ui/store';
import {
  MARGIN,
  clearTipTop,
  stopTipBox,
  dossierRect,
  pillars,
  project,
  roadPoints,
  runesFlag,
  sectionLayout,
  settingsFlag,
  threadPath,
  type Pillar,
  type Rect,
  type Section,
  type StopState,
} from './camp';
import { Projection } from './CampMap';
import { BeginFlag, ClearTip, Dossier, Key, PrestigePanel, ProgressPanel, RecordTags, RecordsPanel, RunesPage } from './CampPanels';
import { CampStage, useStage } from './CampStage';
import { Icon } from './kit';
import { SETTINGS_SIZE, SettingsPanel } from './Settings';

/**
 * The camp (ask A56, round 7 mockup v10 "Rift light at night"): what Play opens before a run. The Crossroads is
 * projected as light on an iron table, each Adventure a pillar of light on the road; the chosen one's dossier stands
 * beside the map with Begin. The sigil rail opens four sections, each a glass panel beside the map while the camera
 * moves the map out of its way: Runes (2), Progress (3), Prestige (4) and Records (5). The gear (F10) opens Settings.
 *
 * Keys: Escape closes Settings, then the open section, then the dossier, then goes back to the title; 1 shows the
 * map; 2 to 5 open and close the sections; the arrows pick the Adventure; Enter begins wherever Begin shows (on
 * Prestige it presses the prestige button); Q and E step the Runes filter; F10 opens and closes Settings.
 *
 * The title's Settings (`mode` 'title-settings') shows the same panel over the bare projection, nothing else.
 */

const ROAD = roadPoints(CONTENT.adventure.maxTier);
const SECTIONS: { id: Exclude<Section, 'map'>; key: string; name: string; icon: string }[] = [
  { id: 'runes', key: '2', name: 'Runes', icon: 'rune' },
  { id: 'progress', key: '3', name: 'Progress', icon: 'ascend' },
  { id: 'prestige', key: '4', name: 'Prestige', icon: 'star' },
  { id: 'records', key: '5', name: 'Records', icon: 'tome' },
];

/** The world's ground in numbers: the field, the road, the cells a hero may stand on, the buildings. */
const WORLD_FACTS: [string, string][] = (() => {
  const map = CONTENT.map;
  const width = map.pathWidth ?? 1;
  const taken = new Set<string>();
  for (const [c, r] of map.path) for (let dc = 0; dc < width; dc++) for (let dr = 0; dr < width; dr++) taken.add(`${c + dc},${r + dr}`);
  for (const b of map.buildings ?? []) for (let dc = 0; dc < b.cols; dc++) for (let dr = 0; dr < b.rows; dr++) taken.add(`${b.col + dc},${b.row + dr}`);
  return [
    ['Field', `${map.cols} × ${map.rows}`],
    ['Road', `${map.path.length}`],
    ['Hero ground', `${map.cols * map.rows - taken.size}`],
    ['Buildings', `${(map.buildings ?? []).length}`],
  ];
})();

/** Stage units from a client rectangle: the stage is zoomed, so measure against its own box. */
const toStage = (root: HTMLElement, w: number, r: DOMRect) => {
  const box = root.getBoundingClientRect();
  const k = box.width / w || 1;
  return { left: (r.left - box.left) / k, top: (r.top - box.top) / k, right: (r.right - box.left) / k, bottom: (r.bottom - box.top) / k };
};

const FLAG = { width: 344, height: 64 };

export function Hub({ mode = 'camp' }: { mode?: 'camp' | 'title-settings' }) {
  const account = useSection('account');
  const top = useSection('top');
  const { play, setPanel, prestige } = useActions();
  const stage = useStage();
  const root = useRef<HTMLDivElement>(null);
  const acct = useRef<HTMLDivElement>(null);
  const camp = mode === 'camp';
  const [section, setSection] = useState<Section>('map');
  const [settings, setSettings] = useState(false);
  const [dossier, setDossier] = useState(true);
  const [tier, setTier] = useState(() => account.tiers.at(-1) ?? 1);
  const [hover, setHover] = useState<number | null>(null);
  const [armed, setArmed] = useState(false);
  const [filter, setFilter] = useState('all');
  const [ghost, setGhost] = useState<string | null>(null);
  const [lead, setLead] = useState<number | null>(null);
  const [reserve, setReserve] = useState<number | null>(null);

  // A prestige closes Adventures: keep the chosen one open.
  useEffect(() => {
    if (!account.tiers.includes(tier)) setTier(account.tiers.at(-1) ?? 1);
  }, [account.tiers, tier]);

  const open = (next: Section) => {
    setSection(next);
    setSettings(false);
    setArmed(false);
    setGhost(null);
    setLead(null);
    if (next === 'map') setDossier(true);
  };
  const toggle = (next: Exclude<Section, 'map'>) => open(section === next ? 'map' : next);
  const openSettings = (on: boolean) => {
    if (on) {
      setSection('map');
      setArmed(false);
      setLead(null);
    }
    setSettings(on);
  };
  const choose = (t: number) => {
    setTier(t);
    if (section === 'progress' || section === 'prestige' || section === 'records') open('map');
    else if (section === 'map' && !settings) setDossier(true);
  };

  // What the map shows: the stops' states, or while Prestige is armed the road after it.
  const base = account.ladder.map((t) => t.state as StopState);
  const preview = section === 'prestige' && armed;
  const states: StopState[] = preview ? base.map((_, i) => (i === 0 ? 'open' : 'locked')) : base;
  const resets = base.map((s) => preview && s !== 'locked');
  const top1 = account.tiers.at(-1) ?? 1;
  const view: Section = camp ? section : 'map';
  const layout = useMemo(
    () => sectionLayout(view, stage.w, stage.h, reserve ?? stage.w - 548, states),
    // eslint-disable-next-line
    [view, stage.w, stage.h, reserve, states.join()],
  );
  const stops = pillars(layout.camera, ROAD, states, layout.mini);
  const chosen = stops[tier - 1];

  // The account plate's left edge: the Runes arch keeps clear of it.
  useLayoutEffect(() => {
    const el = acct.current;
    const r = root.current;
    if (!el || !r || el.offsetWidth === 0) return;
    const left = toStage(r, stage.w, el.getBoundingClientRect()).left;
    setReserve((was) => (was !== null && Math.abs(was - left) < 1 ? was : left));
  }, [stage.w, stage.h, account.title, account.xp, account.xpNeeded, section]);

  // Keys, ahead of the game's own handler (which stays quiet while the title is up, but for M and F2).
  const keys = useRef({ section, settings, dossier, tier, armed, filter });
  keys.current = { section, settings, dossier, tier, armed, filter };
  const acc = useRef(account);
  acc.current = account;
  useEffect(() => {
    root.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const now = keys.current;
      const a = acc.current;
      const target = e.target as HTMLElement | null;
      const inSettings = !!target?.closest?.('.cp-set');
      const take = () => {
        e.preventDefault();
        e.stopPropagation();
      };
      if (!camp) {
        if (e.key === 'Escape' || e.code === 'F10') {
          take();
          setPanel('title');
        }
        return;
      }
      if (e.key === 'Escape') {
        take();
        if (now.settings) openSettings(false);
        else if (now.armed) setArmed(false);
        else if (now.section !== 'map') open('map');
        else if (now.dossier) setDossier(false);
        else setPanel('title');
      } else if (e.code === 'F10') {
        take();
        openSettings(!now.settings);
      } else if (/^Digit[1-5]$/.test(e.code)) {
        take();
        const n = Number(e.code.slice(5));
        if (n === 1) open('map');
        else toggle(SECTIONS[n - 2]!.id);
      } else if ((e.code === 'KeyQ' || e.code === 'KeyE') && now.section === 'runes') {
        take();
        const ids = ['all', ...a.runes.schools.map((s) => s.id)];
        const i = ids.indexOf(now.filter);
        setFilter(ids[(i + (e.code === 'KeyE' ? 1 : ids.length - 1)) % ids.length]!);
      } else if (e.key.startsWith('Arrow')) {
        // A focused slider keeps its arrows; elsewhere the camp keeps them (the camera would pan on them).
        if (target instanceof HTMLInputElement && target.type === 'range') return;
        take();
        const step = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : -1;
        const next = a.tiers[a.tiers.indexOf(now.tier) + step];
        if (next !== undefined) setTier(next);
      } else if (e.key === 'Enter') {
        if (inSettings) return;
        if (now.section === 'progress' || now.section === 'records') return;
        take();
        if (now.section === 'prestige') {
          if (a.prestige.blocker) return;
          if (!now.armed) setArmed(true);
          else {
            setArmed(false);
            prestige();
          }
          return;
        }
        play(now.tier);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
    // eslint-disable-next-line
  }, [camp, play, prestige, setPanel]);

  const ladder = account.ladder;
  const t = ladder[tier - 1];
  const settingsBox: Rect = camp
    ? { left: stage.w - MARGIN - SETTINGS_SIZE.width, top: 124, ...SETTINGS_SIZE }
    : { left: stage.w - MARGIN - SETTINGS_SIZE.width, top: Math.max(MARGIN, Math.round((stage.h - SETTINGS_SIZE.height) / 2)), ...SETTINGS_SIZE };

  // The dossier on the bare map, or a Begin flag beside the chosen pillar where a panel covers it.
  let dos: Rect | null = null;
  let flag: Rect | null = null;
  if (camp && chosen && section === 'map' && !settings && dossier) dos = dossierRect(layout.camera, ROAD, stage.w, stage.h, stops);
  if (camp && chosen && section === 'map' && settings) flag = settingsFlag(chosen, FLAG, settingsBox.left, stops);
  if (camp && chosen && section === 'runes') flag = runesFlag(chosen, { width: FLAG.width - 10, height: 62 }, layout.camera, ROAD);
  let thread: string | null = null;
  let dot: { x: number; y: number } | null = null;
  if (chosen && dos) {
    const side = dos.left + dos.width / 2 >= chosen.x ? 1 : -1;
    dot = { x: chosen.x + side * 34 * chosen.k, y: chosen.y - 8 * chosen.k };
    thread = threadPath(dot, dos);
  } else if (chosen && flag && section === 'runes') {
    dot = { x: chosen.x, y: chosen.y + 4 };
    thread = threadPath(dot, flag);
  } else if (chosen && flag) {
    const side = flag.left >= chosen.x ? 1 : -1;
    dot = { x: chosen.x + side * (chosen.r + 4), y: chosen.top };
    thread = threadPath(dot, flag);
  }
  const begin = () => play(tier);
  const rift = project(layout.camera, ROAD.at(-1)![0], ROAD.at(-1)![1]);
  const hovered = hover !== null && section === 'map' && !settings ? stops[hover - 1] : undefined;

  const counts = { cleared: states.filter((s) => s === 'cleared').length, open: states.filter((s) => s === 'open').length, locked: states.filter((s) => s === 'locked').length };
  const share = Math.min(1, account.xp / Math.max(1, account.xpNeeded));

  return (
    <CampStage ref={root} stage={stage} className={camp ? `sec-${section}` : 'bare'} label={camp ? 'Camp' : 'Settings'}>
      <Projection
        road={ROAD}
        camera={layout.camera}
        mini={layout.mini}
        states={states}
        done={preview ? 0 : account.highestCleared}
        open={preview ? 1 : top1}
        chosen={camp && !preview ? tier : 0}
        hover={camp ? hover : null}
        resets={resets}
        preview={preview ? top1 : 0}
        root={root}
        interactive={camp}
        onPick={choose}
        onHover={setHover}
      />

      {camp && (
        <>
          <div className="glass cp-world">
            <button type="button" className="cbtn back" onClick={() => setPanel('title')}>
              <Key>Esc</Key>
              Back
            </button>
            <span className="vgroove" />
            <div className="col">
              <span className="t-l">{top.mapName}</span>
              <div className="facts">
                {WORLD_FACTS.map(([k, v]) => (
                  <span key={k}>
                    {k} <b className="num">{v}</b>
                  </span>
                ))}
              </div>
            </div>
          </div>
          <AccountPlate account={account} share={share} plate={acct} />
          <div className="glass cp-gear">
            <button type="button" className={`cbtn gear ${settings ? 'on' : ''}`} aria-label="Settings" aria-pressed={settings} onClick={() => openSettings(!settings)}>
              <Icon name="gear" />
              <Key>F10</Key>
            </button>
          </div>
          <div className="glass cp-keys" aria-hidden="true">
            {account.tiers.length > 1 && (
              <>
                <Key>← →</Key>
                <span>Adventure</span>
              </>
            )}
            <Key>Enter</Key>
            <span>Begin</span>
          </div>
          <div className="glass cp-legend">
            <span className="mk c" />
            Cleared<b className="num">{counts.cleared}</b>
            <span className="mk o" />
            Open<b className="num">{counts.open}</b>
            <span className="mk l" />
            Locked<b className="num">{counts.locked}</b>
          </div>
          <Rail account={account} section={section} x={layout.railX} compact={layout.railCompact} onToggle={toggle} />
        </>
      )}

      {thread && dot && (
        <svg className="cp-thread cp-over" viewBox={`0 0 ${stage.w} ${stage.h}`} style={{ width: `${stage.w}px`, height: `${stage.h}px` }} aria-hidden="true">
          <path d={thread} fill="none" stroke="#cbbcff" strokeWidth="1.5" opacity="0.85" />
          <circle cx={dot.x} cy={dot.y} r="4" fill="#efe9ff" />
        </svg>
      )}
      {dos && t && <Dossier t={t} rect={dos} mapName={top.mapName} account={account} onBegin={begin} onClose={() => setDossier(false)} onRunes={() => open('runes')} />}
      {flag && <BeginFlag tier={tier} rect={flag} onBegin={begin} />}
      {hovered && hovered.state === 'locked' && <StopTip p={hovered} stops={stops} w={stage.w} h={stage.h} avoid={[dos, flag, settings ? settingsBox : null].filter((r): r is Rect => r !== null)} />}

      {camp && section === 'runes' && layout.panel && <RunesPage account={account} panel={layout.panel} filter={filter} onFilter={setFilter} ghost={ghost} onGhost={setGhost} onClose={() => open('map')} />}
      {camp && section === 'progress' && layout.panel && (
        <>
          <ProgressPanel account={account} panel={layout.panel} lead={lead} onLead={setLead} onClose={() => open('map')} />
          {lead !== null && stops[lead - 1] && <ProgressLead account={account} tier={lead} stops={stops} panel={layout.panel} root={root} w={stage.w} h={stage.h} />}
        </>
      )}
      {camp && section === 'prestige' && layout.panel && (
        <>
          <PrestigePanel account={account} panel={layout.panel} armed={armed} onArm={setArmed} onClose={() => open('map')} />
          {armed && (
            <div className="glass cp-after cp-over" style={{ left: `${Math.min(stage.w - MARGIN - 560, Math.round(rift.x + 120))}px`, top: `${Math.round(rift.y - 28)}px` }}>
              <Icon name="reroll" className="c-warn" />
              <span className="b c-warn">After prestige</span>
              <span className="dim">
                Adventure <span className="num c-ink b">1</span> open, <span className="num c-ink b">2</span> to <span className="num c-ink b">{ladder.length}</span> locked
              </span>
            </div>
          )}
        </>
      )}
      {camp && section === 'records' && layout.panel && (
        <>
          <RecordTags ladder={ladder} stops={stops} full={layout.tagsFull} w={stage.w} h={stage.h} />
          <RecordsPanel account={account} panel={layout.panel} lead={lead} onLead={setLead} onSettings={() => openSettings(true)} onClose={() => open('map')} />
          {lead !== null && stops[lead - 1] && (
            <svg className="cp-thread cp-lead cp-over" viewBox={`0 0 ${stage.w} ${stage.h}`} style={{ width: `${stage.w}px`, height: `${stage.h}px` }} aria-hidden="true">
              <circle cx={stops[lead - 1]!.x} cy={stops[lead - 1]!.top} r="34" fill="none" stroke="#efe9ff" strokeWidth="2" />
            </svg>
          )}
        </>
      )}

      {(settings || !camp) && <SettingsPanel notch={camp} onClose={() => (camp ? openSettings(false) : setPanel('title'))} style={{ left: `${settingsBox.left}px`, top: `${settingsBox.top}px` }} />}
    </CampStage>
  );
}

function AccountPlate({ account, share, plate }: { account: AccountView; share: number; plate: RefObject<HTMLDivElement | null> }) {
  return (
    <div className="glass cp-acct" ref={plate}>
      <div className="cwell lvd" aria-label={`Level ${account.level}`}>
        <span className="t-m num c-xp">{account.level}</span>
      </div>
      <div className="col" style={{ gap: '8px' }}>
        <div className="line">
          <span className="t-m">{account.title}</span>
          <span className="dim end">
            <span className="num c-ink b">{account.xp.toLocaleString('en-US')}</span> / <span className="num">{account.xpNeeded.toLocaleString('en-US')}</span> XP
          </span>
        </div>
        <div className="cbar">
          <div className="cfill" style={{ '--c': 'var(--xp)', width: `${share * 100}%` } as CSSProperties} />
        </div>
      </div>
    </div>
  );
}

/** The sigil rail: an etched medallion per section with its key and one number; the open one lights. */
function Rail({ account, section, x, compact, onToggle }: { account: AccountView; section: Section; x: number; compact: boolean; onToggle: (s: Exclude<Section, 'map'>) => void }) {
  const line: Record<Exclude<Section, 'map'>, ReactNode> = {
    runes: (
      <>
        <span className="num c-ink bb">{account.runes.used}</span> / <span className="num">{account.runes.capacity}</span>
      </>
    ),
    progress: (
      <>
        Level <span className="num c-ink bb">{account.level}</span>
      </>
    ),
    prestige: (
      <>
        <span className="num c-ink bb">{account.prestige.stars}</span> / <span className="num">{account.prestige.maxStars}</span> stars
      </>
    ),
    records: (
      <>
        <span className="num c-ink bb">{account.stats.runs}</span> {account.stats.runs === 1 ? 'run' : 'runs'}
      </>
    ),
  };
  return (
    <nav className={`cp-rail ${compact ? 'compact' : ''}`} style={{ left: `${x}px` }} aria-label="Camp sections">
      {SECTIONS.map((s, i) => (
        <span key={s.id} style={{ display: 'contents' }}>
          {i > 0 && <span className="sep" />}
          <button type="button" className={`sig ${section === s.id ? 'on' : ''}`} aria-pressed={section === s.id} onClick={() => onToggle(s.id)}>
            <span className="med">
              <Icon name={s.icon} />
              <Key>{s.key}</Key>
            </span>
            <span className="lab">
              <span className="t-m">{s.name}</span>
              <span className="dim">{line[s.id]}</span>
            </span>
          </button>
        </span>
      ))}
    </nav>
  );
}

/** A locked stop under the pointer: what opens it. */
function StopTip({ p, stops, w, h, avoid }: { p: Pillar; stops: Pillar[]; w: number; h: number; avoid: Rect[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<ReturnType<typeof stopTipBox> | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el) setAt(stopTipBox(p, stops, { width: el.offsetWidth, height: el.offsetHeight }, w, h, avoid));
    // eslint-disable-next-line
  }, [p.tier, p.x, p.top, w, h, avoid.map((r) => `${r.left},${r.top}`).join(' ')]);
  const style: CSSProperties = at ? { left: `${Math.round(at.left)}px`, top: `${Math.round(at.top)}px` } : { left: 0, top: 0, visibility: 'hidden' };
  return (
    <div ref={ref} className={`ctip cp-stoptip cp-over ${at?.side ?? 'below'}`} style={style}>
      <div className="th">
        <span className="t-m">
          Adventure <span className="num">{p.tier}</span>
        </span>
        <span className="cchip end">
          <Icon name="lock" />
          Locked
        </span>
      </div>
      <div className="ln" style={{ marginTop: '8px' }}>
        <span className="c-bad">
          Clear Adventure <span className="num">{p.tier - 1}</span> first
        </span>
      </div>
      {at && <span className="pointer" style={at.side === 'below' || at.side === 'above' ? { left: `${Math.round(at.pointer - 7)}px` } : { top: `${Math.round(at.pointer - 7)}px` }} />}
    </div>
  );
}

/**
 * The first clear under the pointer on Progress: its tooltip beside the row, a dashed thread of light from the
 * tooltip to its pillar, and two rings round the pillar's head. Placed once laid out (the row and the tooltip are
 * measured), never per frame.
 */
function ProgressLead({ account, tier, stops, panel, root, w, h }: { account: AccountView; tier: number; stops: Pillar[]; panel: Rect; root: RefObject<HTMLDivElement | null>; w: number; h: number }) {
  const stop = stops[tier - 1]!;
  const c = account.clears.find((x) => x.tier === tier);
  const [at, setAt] = useState<{ left: number; top: number; pointer: number; d: string } | null>(null);
  useLayoutEffect(() => {
    const r = root.current;
    const row = r?.querySelector<HTMLElement>(`.cp-prog .fc[data-tier="${tier}"]`);
    const tip = r?.querySelector<HTMLElement>('.cp-ctip');
    if (!r || !row || !tip) return;
    const rb = toStage(r, w, row.getBoundingClientRect());
    const cy = (rb.top + rb.bottom) / 2;
    const tipH = tip.offsetHeight;
    const left = panel.left + panel.width + 24;
    // Beside its row, unless that would hide pillar heads (an early Adventure's row is level with the far road).
    const top = clearTipTop(Math.round(cy - 36), { left, width: tip.offsetWidth, height: tipH }, stops, tier, MARGIN, h - 134 - tipH);
    const tx = left + tip.offsetWidth;
    const ty = top + 24;
    const d = `M${tx} ${ty} C${tx + 80} ${ty} ${stop.x.toFixed(1)} ${(stop.top + 140).toFixed(1)} ${stop.x.toFixed(1)} ${(stop.top + 46).toFixed(1)}`;
    // The tip points at its row while the row is level with it.
    const pointer = cy - top >= 16 && cy - top <= tipH - 16 ? Math.round(cy - top - 7) : -1;
    setAt({ left, top, pointer, d });
    // eslint-disable-next-line
  }, [tier, stops.map((p) => `${p.x.toFixed(0)},${p.top.toFixed(0)}`).join(' '), panel.left, panel.width, w, h, root]);
  if (!c) return null;
  return (
    <>
      <svg className="cp-thread cp-lead cp-over" viewBox={`0 0 ${w} ${h}`} style={{ width: `${w}px`, height: `${h}px` }} aria-hidden="true">
        {at && <path d={at.d} fill="none" stroke="#e4dcff" strokeWidth="1.5" strokeDasharray="6 5" opacity="0.85" />}
        <circle cx={stop.x} cy={stop.top} r="46" fill="none" stroke="#efe9ff" strokeWidth="2" />
        <circle cx={stop.x} cy={stop.top} r="58" fill="none" stroke="#a993ff" strokeWidth="1" opacity="0.6" />
      </svg>
      <div style={at ? undefined : { visibility: 'hidden' }}>
        <ClearTip c={c} account={account} at={at ?? { left: panel.left + panel.width + 24, top: 0, pointer: 0 }} />
      </div>
    </>
  );
}
