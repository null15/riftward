import type { ReactNode } from 'react';
import type { Attribute, Rarity } from '@/sim';
import { cn } from '@/ui/lib/utils';

/** Small building blocks shared by the HUD panels. Plain on purpose: the real console art comes later. */

export const RARITY_TEXT: Record<Rarity, string> = {
  common: 'text-zinc-200',
  uncommon: 'text-emerald-400',
  rare: 'text-sky-400',
  epic: 'text-fuchsia-400',
  legendary: 'text-amber-400',
};

export const RARITY_BORDER: Record<Rarity, string> = {
  common: 'border-zinc-600/80',
  uncommon: 'border-emerald-500/60',
  rare: 'border-sky-500/60',
  epic: 'border-fuchsia-500/60',
  legendary: 'border-amber-400/70',
};

export const ATTRIBUTE_TEXT: Record<Attribute, string> = { str: 'text-red-400', agi: 'text-lime-400', int: 'text-sky-300' };
export const ATTRIBUTE_SHORT: Record<Attribute, string> = { str: 'STR', agi: 'AGI', int: 'INT' };

const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });

export const formatNumber = (value: number): string => whole.format(value);
/** 12,345 becomes 12.3K. For damage totals. */
export const formatCompact = (value: number): string => (Math.abs(value) < 10_000 ? whole.format(value) : compact.format(value));

export function Panel({ title, aside, className, children }: { title?: string; aside?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={cn('pointer-events-auto rounded-md border border-white/15 bg-background/90 p-1.5 shadow-lg backdrop-blur-sm', className)}>
      {(title || aside) && (
        <header className="mb-1.5 flex items-center justify-between gap-2">
          {title && <h2 className="text-[0.7rem] font-semibold tracking-wider text-muted-foreground uppercase">{title}</h2>}
          {aside}
        </header>
      )}
      {children}
    </section>
  );
}

/** A filled bar with an optional label on top, for XP, mana, citadel HP and damage shares. */
export function Bar({ value, max, className, fill, children }: { value: number; max: number; className?: string; fill: string; children?: ReactNode }) {
  const share = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  return (
    <div className={cn('relative h-3.5 overflow-hidden rounded-sm bg-white/10', className)}>
      <div className={cn('absolute inset-y-0 left-0', fill)} style={{ width: `${share * 100}%` }} />
      {children && <div className="absolute inset-0 flex items-center justify-center text-[0.62rem] leading-none font-medium tabular-nums">{children}</div>}
    </div>
  );
}

export function Dot({ color, className }: { color: string; className?: string }) {
  return <span className={cn('inline-block size-2.5 shrink-0 rounded-full ring-1 ring-white/30', className)} style={{ backgroundColor: color }} />;
}

export function Gold({ amount, className }: { amount: number; className?: string }) {
  return <span className={cn('font-semibold text-amber-300 tabular-nums', className)}>{formatNumber(amount)}g</span>;
}

/** Effect text lines. `clamp` keeps a list row short; the full text is in the tooltip. */
export function Lines({ lines, clamp, className }: { lines: string[]; clamp?: boolean; className?: string }) {
  if (lines.length === 0) return null;
  if (clamp) {
    return (
      <p className={cn('truncate text-[0.68rem] text-muted-foreground', className)} title={lines.join('\n')}>
        {lines.join(' ')}
      </p>
    );
  }
  return (
    <div className={cn('space-y-0.5 text-[0.7rem] leading-snug text-muted-foreground', className)}>
      {lines.map((line, i) => (
        <p key={i}>{line}</p>
      ))}
    </div>
  );
}

/** Full-screen layer for dialogs. It takes the pointer so the battlefield below does not react. */
export function Overlay({ children, dim = true }: { children: ReactNode; dim?: boolean }) {
  return (
    <div className={cn('pointer-events-auto absolute inset-0 z-20 flex items-center justify-center p-4', dim && 'bg-black/60')}>{children}</div>
  );
}
