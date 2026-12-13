import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { lerpCamera, pillars, planeCss, project, roadPath, type Camera, type StopState } from './camp';
import { Icon } from './kit';
import MAP from './tex/camp-map.webp';

/**
 * The Crossroads projected as light on the camp's iron table (ask A56, round 7 mockup v10): a contour wireframe on a
 * plane tilted in CSS 3D, the road as one bright arc from the Ward round the west to the rift, and a pillar of light
 * on the road for each Adventure, drawn flat and upright over the plane at the point it projects to (`camp.ts`).
 *
 * The camera moves when a section opens. It is tweened here for 620 ms in a requestAnimationFrame loop that writes
 * the plane's transform and each pillar's place through refs, never through React; under reduced motion it jumps.
 * While it moves, the stage carries the class `moving`, which hides what is pinned to the stops (camp.css).
 */

export interface ProjectionProps {
  /** The road's points on the plane: the Ward, each Adventure, the rift. */
  road: [number, number][];
  camera: Camera;
  /** 1 on the Runes arch, where the pillars stand low. */
  mini: number;
  states: StopState[];
  /** The road is lit teal to the stop `done`, violet from there to `open`, a dim dash beyond. */
  done: number;
  open: number;
  chosen: number;
  hover: number | null;
  /** The prestige preview: each stop that would lose its clear wears a reset badge, and the road is dashed amber
   * from the first stop to `preview` (the open stop before the reset); 0 without the preview. */
  resets: boolean[];
  preview: number;
  /** The stage, which carries `moving` while the camera travels. */
  root: RefObject<HTMLDivElement | null>;
  /** Off behind Settings opened from the title: the stops do nothing. */
  interactive: boolean;
  onPick: (tier: number) => void;
  onHover: (tier: number | null) => void;
}

const MOVE_MS = 620;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Projection(props: ProjectionProps) {
  const { road, camera, mini, states, done, open, chosen, hover, resets, preview, root, interactive, onPick, onHover } = props;
  const persp = useRef<HTMLDivElement>(null);
  const plane = useRef<HTMLDivElement>(null);
  const pills = useRef<HTMLDivElement>(null);
  const beams = useRef<(HTMLDivElement | null)[]>([]);
  const heads = useRef<(HTMLButtonElement | null)[]>([]);
  const ward = useRef<SVGSVGElement>(null);
  const tear = useRef<SVGSVGElement>(null);
  const now = useRef<{ cam: Camera; mini: number } | null>(null);
  const frame = useRef(0);
  const statesRef = useRef(states);
  statesRef.current = states;

  /** Puts the plane and every pillar where the camera `c` sees them. */
  const draw = (c: { cam: Camera; mini: number }) => {
    const css = planeCss(c.cam);
    if (plane.current) {
      plane.current.style.left = `${css.left}px`;
      plane.current.style.top = `${css.top}px`;
      plane.current.style.transform = css.transform;
    }
    if (persp.current) persp.current.style.perspectiveOrigin = css.origin;
    pills.current?.classList.toggle('mini', c.mini >= 0.5);
    for (const p of pillars(c.cam, road, statesRef.current, c.mini)) {
      const beam = beams.current[p.tier - 1];
      if (beam) {
        beam.style.transform = `translate(${(p.x - p.w / 2).toFixed(1)}px, ${(p.y - p.h).toFixed(1)}px)`;
        beam.style.width = `${p.w.toFixed(1)}px`;
        beam.style.height = `${(p.h + 6).toFixed(1)}px`;
        beam.style.zIndex = String(Math.round(p.y));
      }
      const head = heads.current[p.tier - 1];
      if (head) {
        head.style.transform = `translate(${p.x.toFixed(1)}px, ${p.top.toFixed(1)}px) translate(-50%, -50%)`;
        head.style.zIndex = String(Math.round(p.y) + 1);
      }
    }
    // The Ward, a small fort of light, and the rift, an upright tear. The Runes arch's quarter turn foreshortens both
    // ends of the road, so there they step back off the first and last pillars.
    const m = c.mini;
    const w0 = project(c.cam, road[0]![0], road[0]![1]);
    if (ward.current) {
      ward.current.style.transform = `translate(${(w0.x - 20 - 26 * m).toFixed(1)}px, ${(w0.y - 44 + 18 * m).toFixed(1)}px) scale(${1 - 0.2 * m})`;
      ward.current.style.zIndex = String(Math.round(w0.y));
    }
    const r0 = project(c.cam, road.at(-1)![0], road.at(-1)![1]);
    const th = 150 * r0.k * (1 - 0.22 * m);
    if (tear.current) {
      tear.current.style.transform = `translate(${(r0.x - th / 6 + 26 * m).toFixed(1)}px, ${(r0.y - th).toFixed(1)}px)`;
      tear.current.style.width = `${(th / 3).toFixed(1)}px`;
      tear.current.style.height = `${th.toFixed(1)}px`;
      tear.current.style.zIndex = String(Math.round(r0.y));
    }
  };

  // The camera: a jump the first time (and under reduced motion), a tween after.
  useLayoutEffect(() => {
    const target = { cam: camera, mini };
    const from = now.current;
    cancelAnimationFrame(frame.current);
    const stage = root.current;
    if (!from || reduced()) {
      now.current = target;
      draw(target);
      stage?.classList.remove('moving');
      return;
    }
    stage?.classList.add('moving');
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / MOVE_MS);
      const e = ease(k);
      now.current = { cam: lerpCamera(from.cam, target.cam, e), mini: from.mini + (target.mini - from.mini) * e };
      draw(now.current);
      if (k < 1) frame.current = requestAnimationFrame(tick);
      else stage?.classList.remove('moving');
    };
    frame.current = requestAnimationFrame(tick);
  }, [camera.x, camera.y, camera.s, camera.tilt, camera.turn, mini]);

  // A stop's state changed (a prestige, its preview): the pillars take their new heights where the camera is.
  const key = states.join();
  useLayoutEffect(() => {
    if (now.current) draw(now.current);
  }, [key]);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const last = road.length - 1;
  const rift = road[last]!;
  const f = (v: number) => v.toFixed(1);
  return (
    <>
      <div className="cp-table" />
      <div className="cp-persp" ref={persp} aria-hidden="true">
        <div className="cp-plane" ref={plane}>
          <svg className="rings" viewBox="0 0 1700 1150">
            <g fill="none">
              <ellipse cx="860" cy="590" rx="845" ry="574" stroke="#000" strokeWidth="3" opacity="0.8" />
              <ellipse cx="860" cy="591.5" rx="845" ry="574" stroke="#8d93b4" strokeWidth="1.2" opacity="0.22" />
              <ellipse cx="860" cy="590" rx="820" ry="556" stroke="#000" strokeWidth="2" opacity="0.7" strokeDasharray="2 22" />
              <ellipse cx="860" cy="591" rx="820" ry="556" stroke="#8d93b4" strokeWidth="1" opacity="0.18" strokeDasharray="2 22" />
            </g>
          </svg>
          <div className="spill" />
          <img className="mapimg" src={MAP} alt="" draggable={false} />
          <div className="rglow" style={{ left: `${rift[0] - 260}px`, top: `${rift[1] - 260}px` }} />
          <div className="scanp" />
          <svg className="road" viewBox="0 0 1700 1150">
            <Road road={road} done={done} open={open} preview={preview} />
            <g fill="none">
              <circle cx={f(road[0]![0])} cy={f(road[0]![1])} r="30" stroke="#3fd8c0" strokeWidth="2" opacity="0.7" />
              <circle cx={f(road[0]![0])} cy={f(road[0]![1])} r="44" stroke="#3fd8c0" strokeWidth="1" opacity="0.3" />
              {states.map((st, i) => (
                <Base key={i} at={road[i + 1]!} state={st} hover={hover === i + 1} chosen={chosen === i + 1} reset={resets[i] ?? false} />
              ))}
            </g>
          </svg>
        </div>
      </div>
      <div className="cp-pills" ref={pills}>
        {states.map((st, i) => (
          <div
            key={`b${i}`}
            className={`cp-beam ${st}`}
            ref={(el) => {
              beams.current[i] = el;
            }}
          />
        ))}
        {states.map((st, i) => {
          const tier = i + 1;
          const badge = resets[i] ? 'reroll' : st === 'cleared' ? 'check' : st === 'locked' ? 'lock' : null;
          return (
            <button
              key={`h${i}`}
              type="button"
              ref={(el) => {
                heads.current[i] = el;
              }}
              className={`cp-head ${st} ${hover === tier ? 'hover' : ''} ${chosen === tier && st !== 'open' ? 'chosen' : ''}`}
              aria-label={`Adventure ${tier}, ${st}`}
              aria-pressed={chosen === tier}
              aria-disabled={st === 'locked' || !interactive}
              tabIndex={interactive ? 0 : -1}
              onPointerEnter={() => onHover(tier)}
              onPointerLeave={() => onHover(null)}
              onClick={() => {
                if (st !== 'locked' && interactive) onPick(tier);
              }}
            >
              <span className="no num">{tier}</span>
              {badge && (
                <span className={`bd ${resets[i] ? 'rs' : st === 'cleared' ? 'ok' : 'lk'}`}>
                  <Icon name={badge} />
                </span>
              )}
            </button>
          );
        })}
        <svg className="cp-ward" ref={ward} viewBox="-6 -6 36 36" aria-hidden="true">
          <defs>
            <radialGradient id="cp-ward-glow">
              <stop offset="0" stopColor="#4fe0c8" stopOpacity="0.55" />
              <stop offset="1" stopColor="#4fe0c8" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="12" cy="13" r="17" fill="url(#cp-ward-glow)" />
          <use href="#i-fort" x="0" y="0" width="24" height="24" />
        </svg>
        <svg className="cp-tear" ref={tear} viewBox="-20 -60 40 120" preserveAspectRatio="none" aria-hidden="true">
          <path d={TEAR} fill="none" stroke="#9b5cff" strokeWidth="9" opacity="0.18" strokeLinejoin="round" />
          <path d={TEAR} fill="none" stroke="#b48cff" strokeWidth="4" opacity="0.35" strokeLinejoin="round" />
          <path d={TEAR} fill="#b48cff" />
          <path d={TEAR} fill="#fbf6ff" transform="scale(0.5)" />
        </svg>
      </div>
    </>
  );
}

const TEAR = 'M-3 -58 L7 -26 L-1 -10 L12 12 L3 26 L8 58 L-8 24 L0 10 L-14 -12 L-2 -28 Z';

/**
 * The road: a dark bed, a dim dash past the open stop, teal light to the last clear and violet light to the open
 * stop. Each light is a core and a hairline over two wide faint strokes, a glow drawn without an SVG filter.
 */
function Road({ road, done, open, preview }: { road: [number, number][]; done: number; open: number; preview: number }) {
  const last = road.length - 1;
  const lit = (d: string, glow: string, core: string, hair: string) =>
    d && (
      <>
        <path d={d} stroke={glow} strokeWidth="24" opacity="0.1" />
        <path d={d} stroke={glow} strokeWidth="13" opacity="0.2" />
        <path d={d} stroke={core} strokeWidth="4" />
        <path d={d} stroke={hair} strokeWidth="1.5" opacity="0.9" />
      </>
    );
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={roadPath(road, 0, last)} stroke="#000" strokeWidth="16" opacity="0.55" />
      <path d={roadPath(road, open, last)} stroke="#aeb6d8" strokeWidth="3" strokeDasharray="2 11" opacity="0.55" />
      {done > 0 && lit(roadPath(road, 0, done), '#3fd8c0', '#8ff5e4', '#f0fffc')}
      {open > done && lit(roadPath(road, done, open), '#9b80ff', '#d9ceff', '#ffffff')}
      {preview > 1 && <path d={roadPath(road, 1, preview)} stroke="#ffb24a" strokeWidth="3.5" strokeDasharray="14 10" opacity="0.95" />}
    </g>
  );
}

/** A stop's ring of light on the road, under its pillar. */
function Base({ at, state, hover, chosen, reset }: { at: [number, number]; state: StopState; hover: boolean; chosen: boolean; reset: boolean }) {
  const cx = at[0].toFixed(1);
  const cy = at[1].toFixed(1);
  return (
    <>
      {state === 'cleared' && (
        <>
          <circle cx={cx} cy={cy} r="30" stroke="#3fd8c0" strokeWidth="12" opacity="0.1" />
          <circle cx={cx} cy={cy} r="30" stroke="#3fd8c0" strokeWidth="6" opacity="0.22" />
          <circle cx={cx} cy={cy} r="22" stroke="#8ff5e4" strokeWidth="2.5" opacity="0.85" />
        </>
      )}
      {state === 'open' && (
        <>
          <circle cx={cx} cy={cy} r="34" stroke="#9b80ff" strokeWidth="18" opacity="0.16" />
          <circle cx={cx} cy={cy} r="34" stroke="#9b80ff" strokeWidth="9" opacity="0.32" />
          <circle cx={cx} cy={cy} r="30" stroke="#f1ecff" strokeWidth="3" />
          <circle cx={cx} cy={cy} r="54" stroke="#b9a6ff" strokeWidth="1.5" opacity="0.55" />
          <circle cx={cx} cy={cy} r="78" stroke="#b9a6ff" strokeWidth="1" opacity="0.28" />
        </>
      )}
      {state === 'locked' && <circle cx={cx} cy={cy} r="20" stroke={hover ? '#e6e8f5' : '#6a7090'} strokeWidth="2" strokeDasharray="5 5" opacity={hover ? 0.95 : 0.75} />}
      {chosen && state !== 'open' && (
        <>
          <circle cx={cx} cy={cy} r="32" stroke="#f1ecff" strokeWidth="2" opacity="0.9" />
          <circle cx={cx} cy={cy} r="48" stroke="#b9a6ff" strokeWidth="1" opacity="0.45" />
        </>
      )}
      {reset && <circle cx={cx} cy={cy} r="27" stroke="#ffb24a" strokeWidth="1.5" strokeDasharray="3 5" opacity="0.8" />}
    </>
  );
}
