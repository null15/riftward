import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { Rarity } from '@/sim';
import type { TipLine, TipRow, TipTone } from '../store';
import sprite from './icons.svg?raw';
import sprite5 from './icons5.svg?raw';
import { ITEM_ICONS } from './items';

/** Small parts shared by the HUD: icons, portraits, tooltips. */

/** The icon sheet, inlined once at the root of the HUD so every <Icon> can point into it. */
export function IconSheet() {
  return <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: sprite + sprite5 }} />;
}

export function Icon({ name, className }: { name: string; className?: string }) {
  return (
    <svg className={className ? `ico ${className}` : 'ico'} aria-hidden="true">
      <use href={`#i-${name}`} />
    </svg>
  );
}

const ART = import.meta.glob<string>('./art/*.{jpg,webp}', { eager: true, query: '?url', import: 'default' });

/**
 * Head-and-shoulders picture of a hero by id (for medals), or undefined when there is none yet. The transparent
 * cut from her 2D portrait (`tools/portraits.py`) wins over an old placeholder JPG.
 */
/** A hero's whole 2D portrait (Tavern offers), or her head when there is no whole one. */
export function portraitArt(heroId: string): string | undefined {
  return ART[`./art/${heroId}.webp`] ?? portraitUrl(heroId);
}

export function portraitUrl(heroId: string): string | undefined {
  return ART[`./art/${heroId}-head.webp`] ?? ART[`./art/${heroId}.jpg`];
}

/** The whole transparent waist-up figure of a hero (for the MVP cut-in), or undefined when she has none yet. */
export function figureUrl(heroId: string): string | undefined {
  return ART[`./art/${heroId}.webp`];
}

/** Every figure, so a screen that shows one can decode them all ahead of time and never pop one in late. */
export const figureUrls = (): string[] =>
  Object.entries(ART)
    .filter(([path]) => path.endsWith('.webp') && !path.endsWith('-head.webp') && !path.startsWith('./art/key'))
    .map(([, url]) => url);

const ENEMY_ART = import.meta.glob<string>('./art/enemies/*.webp', { eager: true, query: '?url', import: 'default' });

/**
 * An enemy kind's icon, rendered from its own field model (`tools/art/enemy-icons.html`, ask A45). A kind with no
 * icon yet shows its initial. `pact` rings it in the Portal's pink for enemies a signed contract adds.
 */
export function EnemyIcon({ enemyId, name, pact, className }: { enemyId: string; name: string; pact?: boolean; className?: string }) {
  const url = ENEMY_ART[`./art/enemies/${enemyId}.webp`];
  const cls = ['eicon', pact ? 'pact' : '', className ?? ''].join(' ').trim();
  return url ? <img className={cls} src={url} alt={name} draggable={false} /> : <span className={`${cls} none`} aria-label={name}>{name.charAt(0)}</span>;
}

/** The title's key art (ask A25): 2560 by 1440, and a 1280 by 720 copy for small windows. */
export const KEY_ART = { large: ART['./art/key.webp']!, small: ART['./art/key-small.webp']! };

/** The title's painted wordmark (ask A30): bone-white brush letters with a magenta edge, 1200 by 364, transparent. */
export { default as WORDMARK } from './tex/wordmark.webp';
/** The key art's rig and blink textures for the moving title (`AnimatedKeyArt.tsx`), built by `tools/art/keyrig.py`. */
export { default as KEY_RIG } from './tex/key-rig.png';
export { default as KEY_BLINK } from './tex/key-blink.png';

/** An item's painted icon (`src/ui/hud/items`), or its glyph from the icon sheet while it has none. */
export function ItemPic({ id, icon }: { id: string; icon: string }) {
  const url = ITEM_ICONS[id];
  return url ? <img src={url} alt="" draggable={false} /> : <Icon name={icon} />;
}

export function Portrait({ heroId, className, children }: { heroId: string; className?: string; children?: ReactNode }) {
  const url = portraitUrl(heroId);
  return (
    <div className={`medal ${className ?? ''}`}>
      {url && <img src={url} alt="" draggable={false} />}
      {children}
    </div>
  );
}

export const rarityClass = (rarity: Rarity): string => `r-${rarity}`;
export const rarityName = (rarity: Rarity): string => rarity.charAt(0).toUpperCase() + rarity.slice(1);
/** An item's frame in its rarity's colour, as in WoW: white, green, blue, purple, orange (ask A13). */
export const rarityFrame = (rarity: Rarity): string => `rf-${rarity}`;

/** "+12 Damage" as a tooltip row: the stat on the left, the rolled amount on the right in green. */
const affixRow = (text: string): TipLine => {
  const space = text.indexOf(' ');
  return space < 0 ? text : { label: text.slice(space + 1), value: text.slice(0, space), tone: 'good' };
};

/**
 * An item's tooltip: its rarity and item level, what every copy of it does, then the stats this one rolled
 * (ask A27, DESIGN.md 3.3 "Rolled stats"), then what a click does.
 */
export function itemTip(
  item: { name: string; rarity: Rarity; lines: string[]; level: number; affixes: string[]; defId?: string; icon?: string },
  ...hints: string[]
): TipContent {
  return {
    title: item.name,
    sub: `${rarityName(item.rarity)}, item level ${item.level}`,
    titleClass: rarityClass(item.rarity),
    pic: item.defId && item.icon ? { item: item.defId, icon: item.icon, frame: rarityFrame(item.rarity) } : undefined,
    lines: [...item.lines, ...(item.affixes.length > 0 ? [{ section: 'Rolled' }, ...item.affixes.map(affixRow)] : []), ...hints],
  };
}

// ---------- tooltips ----------

/** The picture left of a tooltip's title (round 5 mockup `06-tooltips`). */
export type TipPic =
  | { hero: string; level?: number }
  | { item: string; icon: string; frame?: string }
  | { enemy: string; name: string; pact?: boolean }
  | { icon: string; cls?: string };

export interface TipContent {
  title: string;
  /** Short line under the title, for example the rarity or the kind of talent. Attribute names are coloured. */
  sub?: string;
  titleClass?: string;
  pic?: TipPic;
  /** A number shown large at the right of the title (a stat's value). */
  value?: string;
  valueTone?: TipTone;
  lines?: TipLine[];
}

/** Words drawn in their own colour wherever a tooltip sentence names them. */
const WORD_TONE: Record<string, TipTone> = { Strength: 'str', Agility: 'agi', Intelligence: 'int', Intellect: 'int', mana: 'mana', Mana: 'mana' };
/** Attribute names, numbers (with a sign, a decimal, a percent) and multipliers such as ×1.5. */
const TOKEN = /(\b(?:Strength|Agility|Intelligence|Intellect|[Mm]ana)\b|×\s?\d+(?:\.\d+)?|(?<![\w.])[+\-−]?\d+(?:\.\d+)?%?(?![A-Za-z\d]))/g;
/** A lead-in such as "On hit:" or "Every 3rd hit:", drawn bold. */
const LEAD = /^([A-Z][^:.]{1,30}):\s/;
/** A line that tells the player what to press: it goes to the footer. */
const HINT = /^(Click|Right-click|Keys? |Press |Drag |Space )/;

/** A sentence with its numbers and attribute names coloured, and its lead-in in bold. */
export function Rich({ text }: { text: string }) {
  const lead = LEAD.exec(text);
  const rest = lead ? text.slice(lead[0].length) : text;
  const parts: ReactNode[] = [];
  let at = 0;
  for (const match of rest.matchAll(TOKEN)) {
    const index = match.index ?? 0;
    if (index > at) parts.push(rest.slice(at, index));
    const word = match[0];
    const tone = WORD_TONE[word];
    parts.push(
      <span key={index} className={tone ? `tone-${tone}` : 't-num'}>
        {word}
      </span>,
    );
    at = index + word.length;
  }
  if (at < rest.length) parts.push(rest.slice(at));
  return (
    <>
      {lead && <span className="t-lead">{lead[1]}: </span>}
      {parts}
    </>
  );
}

/** A label with its value on the right, and an icon before the label when it has one. */
function TipRowView({ row }: { row: TipRow }) {
  return (
    <div className="t-row">
      <span className={row.labelCls}>
        {row.icon && <Icon name={row.icon} />}
        {row.label}
      </span>
      <b className={[row.tone ? `tone-${row.tone}` : '', row.cls ?? ''].join(' ').trim() || undefined}>{row.value}</b>
    </div>
  );
}

/** The picture left of the title: a hero's head with her level, an item in its rarity's frame, an enemy, or an icon. */
function TipPicture({ pic }: { pic: TipPic }) {
  if ('hero' in pic) {
    return (
      <Portrait heroId={pic.hero} className="chip t-pic">
        {pic.level !== undefined && <span className="lv num">{pic.level}</span>}
      </Portrait>
    );
  }
  if ('item' in pic) {
    return (
      <span className={`medal t-pic ${pic.frame ?? ''}`}>
        <ItemPic id={pic.item} icon={pic.icon} />
      </span>
    );
  }
  if ('enemy' in pic) return <EnemyIcon enemyId={pic.enemy} name={pic.name} pact={pic.pact} className="t-pic" />;
  return (
    <span className={`t-pic t-ico ${pic.cls ?? ''}`}>
      <Icon name={pic.icon} />
    </span>
  );
}

const isHint = (line: TipLine): boolean => (typeof line === 'string' ? HINT.test(line) : 'hint' in line);

interface TipState {
  content: TipContent;
  x: number;
  y: number;
  /** Bottom edge of the element, for a tip that opens below it. */
  yBelow: number;
  /** The element described. The tip goes when it does, or when the pointer is no longer over it. */
  target: HTMLElement;
}

let tip: TipState | null = null;
const tipListeners = new Set<() => void>();
const setTip = (next: TipState | null): void => {
  tip = next;
  for (const listener of tipListeners) listener();
};

/**
 * Shows a tooltip beside the element while the pointer is over it. Spread the
 * result on a DOM element. The pointer listeners are native, set by a ref:
 * React drops pointer events on disabled buttons, and a disabled button is
 * exactly where a player asks why (too little gold, between waves only).
 */
export function tipProps(content: TipContent | null) {
  if (!content) return {};
  return {
    // A new ref each render, so the listeners always show this render's content, and a tip already shown
    // for this element follows it (a bought Command, a trained level) instead of keeping its hover-time text.
    ref: (el: HTMLElement | null) => {
      if (!el) return;
      if (tip && tip.target === el && JSON.stringify(tip.content) !== JSON.stringify(content)) setTip({ ...tip, content });
      const enter = () => {
        const rect = el.getBoundingClientRect();
        setTip({ content, x: rect.left + rect.width / 2, y: rect.top, yBelow: rect.bottom, target: el });
      };
      const leave = () => setTip(null);
      el.addEventListener('pointerenter', enter);
      el.addEventListener('pointerleave', leave);
      return () => {
        el.removeEventListener('pointerenter', enter);
        el.removeEventListener('pointerleave', leave);
      };
    },
  };
}

/** Clears a tooltip whose element went away under the pointer (a bought offer, a closed window). */
export const clearTip = (): void => setTip(null);

export function Tooltip() {
  const state = useSyncExternalStore(
    (listener) => {
      tipListeners.add(listener);
      return () => tipListeners.delete(listener);
    },
    () => tip,
  );
  // An element can vanish under a still pointer (a bought offer, a closed card) and never report that the
  // pointer left, so a shown tip checks its element a few times a second.
  useEffect(() => {
    if (!state) return;
    const timer = window.setInterval(() => {
      if (!state.target.isConnected || !state.target.matches(':hover')) setTip(null);
    }, 200);
    return () => window.clearInterval(timer);
  }, [state]);
  // A tip opens above its element. When that would cross the window's top edge (the roster, the top bar)
  // it is measured before paint and opens below instead.
  const ref = useRef<HTMLDivElement>(null);
  const [flipped, setFlipped] = useState<TipState | null>(null);
  useLayoutEffect(() => {
    if (!state || flipped === state) return;
    const box = ref.current?.getBoundingClientRect();
    if (box && box.top < 4) setFlipped(state);
  }, [state, flipped]);
  if (!state) return null;
  const { content } = state;
  // Centred on the element and kept inside the window.
  const left = Math.max(8, Math.min(window.innerWidth - 308, state.x - 150));
  const place = flipped === state ? { top: state.yBelow + 8 } : { bottom: window.innerHeight - state.y + 8 };
  const lines = content.lines ?? [];
  const body = lines.filter((line) => !isHint(line));
  const hints = lines.filter(isHint);
  return (
    <div ref={ref} className={`tip ${content.pic ? 'has-pic' : ''}`} style={{ left, ...place }}>
      <div className="t-top">
        {content.pic && <TipPicture pic={content.pic} />}
        <div className="t-ttl">
          <div className="t-hd">
            <div className={`nm ${content.titleClass ?? ''}`}>{content.title}</div>
            {content.value && <div className={`t-val ${content.valueTone ? `tone-${content.valueTone}` : ''}`}>{content.value}</div>}
          </div>
          {content.sub && (
            <div className="sub">
              <Rich text={content.sub} />
            </div>
          )}
        </div>
      </div>
      {body.length > 0 && (
        <div className="lines">
          {body.map((line, i) =>
            typeof line === 'string' ? (
              <p key={i}>
                <Rich text={line} />
              </p>
            ) : 'label' in line ? (
              <TipRowView key={i} row={line} />
            ) : 'section' in line ? (
              <div key={i} className="t-sec">
                {line.section}
              </div>
            ) : 'chips' in line ? (
              <div key={i} className="t-chips">
                {line.chips.map((chip) => (
                  <span key={chip.text} className={chip.tone ? `tone-${chip.tone}` : undefined}>
                    {chip.text}
                  </span>
                ))}
              </div>
            ) : 'grid' in line ? (
              <div key={i} className="t-grid">
                {line.grid.map((row) => (
                  <TipRowView key={row.label} row={row} />
                ))}
              </div>
            ) : null,
          )}
        </div>
      )}
      {hints.length > 0 && (
        <div className="hints">
          {hints.map((line, i) => (
            <p key={i}>{typeof line === 'string' ? line : 'hint' in line ? line.hint : ''}</p>
          ))}
        </div>
      )}
    </div>
  );
}

export function Coin() {
  return <Icon name="coins" className="coin" />;
}

export function Price({ amount, dear }: { amount: number; dear?: boolean }) {
  return (
    <span className="price">
      <Coin />
      <span className={`gold num ${dear ? 'bad' : ''}`}>{amount}</span>
    </span>
  );
}

/** A window: title strip with the key that opens it and a close cross, then the body. */
export function Window({
  className,
  title,
  hotkey,
  onClose,
  children,
}: {
  className: string;
  title: string;
  hotkey?: string;
  onClose?: () => void;
  children: ReactNode;
}) {
  return (
    <section className={`plate pe ${className}`} aria-label={title}>
      <div className="hd">
        <span className="cap">{title}</span>
        {hotkey && <span className="k small">{hotkey}</span>}
        {onClose && <button type="button" className="x" aria-label="Close" onClick={onClose} />}
      </div>
      <div className="body">{children}</div>
    </section>
  );
}
