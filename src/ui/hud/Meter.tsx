import type { CSSProperties } from 'react';
import { useActions, useSection } from '@/ui/context';
import { Icon, Portrait } from '@/ui/hud/kit';

const fmt = (n: number): string => (n >= 100_000 ? `${Math.round(n / 1000)}k` : n >= 10_000 ? `${(n / 1000).toFixed(1)}k` : String(n));

/**
 * The damage meter (owner, 2026-12-12, asks A03 and A04: "implement a DPS meter for every round and total dmg so
 * far"). A small plate on the right in the general HUD: each hero's damage and DPS this wave, or her damage over the
 * run, as bars in her colour. Between waves it holds the last wave, with what it paid. It never needs closing: the
 * header folds it, and it gives way to a hero card or a building window. React renders it with the snapshot (four
 * times a second in combat), never per frame.
 */
export function DamageMeter() {
  const meter = useSection('meter');
  const summary = useSection('summary');
  const { toggleMeter, setMeterTab } = useActions();
  const top = meter.tab === 'wave' ? Math.max(1, ...meter.rows.map((r) => r.wave)) : Math.max(1, ...meter.rows.map((r) => r.run));
  const total = meter.tab === 'wave' ? meter.waveTotal : meter.runTotal;
  const bossTotal = meter.tab === 'wave' ? meter.bossWaveTotal : meter.bossRunTotal;
  return (
    <section className={`plate pe meter ${meter.open ? '' : 'folded'}`} aria-label="Damage meter">
      <button type="button" className="m-hd" onClick={toggleMeter} aria-expanded={meter.open} title={meter.open ? 'Fold the meter' : 'Show the meter'}>
        <span className="cap">Damage</span>
        {meter.open && (
          <span className="m-when small">
            {meter.wave === 0 ? 'No wave yet' : meter.live ? `Wave ${meter.wave}, ${meter.seconds} s` : `Wave ${meter.wave} done`}
          </span>
        )}
        <span className="m-fold" aria-hidden="true" />
      </button>
      {meter.open && (
        <>
          <div className="m-tabs" role="tablist">
            {(['wave', 'run'] as const).map((tab) => (
              <button key={tab} type="button" role="tab" aria-selected={meter.tab === tab} className={meter.tab === tab ? 'on' : ''} onClick={() => setMeterTab(tab)}>
                {tab === 'wave' ? 'This wave' : 'Whole run'}
              </button>
            ))}
            <span className="m-total num" title={meter.tab === 'wave' ? 'Damage this wave' : 'Damage this run'}>
              {fmt(total)}
            </span>
            <span className="m-boss num" title={meter.tab === 'wave' ? 'Damage to elites and bosses this wave' : 'Damage to elites and bosses this run'}>
              <Icon name="skull" />
              {fmt(bossTotal)}
            </span>
          </div>
          {meter.rows.length === 0 ? (
            <p className="m-empty small">Hire a hero at the Tavern.</p>
          ) : (
            <ol className="m-rows">
              {meter.rows.map((r) => {
                const value = meter.tab === 'wave' ? r.wave : r.run;
                const boss = meter.tab === 'wave' ? r.bossWave : r.bossRun;
                const share = total > 0 ? Math.round((value / total) * 100) : 0;
                return (
                  <li key={r.uid} style={{ '--hc': r.color, '--w': `${(value / top) * 100}%`, '--b': `${(boss / top) * 100}%` } as CSSProperties}>
                    <Portrait heroId={r.heroId} className="m-port" />
                    <div className="m-bar">
                      <i />
                      <b className="m-bb" />
                      <span className="m-nm ell">{r.name}</span>
                      <span className="m-val num">
                        {fmt(value)}
                        {meter.tab === 'wave' ? <em> {fmt(r.dps)}/s</em> : <em> {share}%</em>}
                      </span>
                      <span className="m-bv num" title="Damage to elites and bosses">
                        <Icon name="skull" />
                        {fmt(boss)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
          {summary && !meter.live && (
            <div className="m-last small">
              <span>
                Reward <b className="gold num">+{summary.gold}</b>
              </span>
              {summary.leaks > 0 && (
                <span>
                  Through <b className="bad num">{summary.leaks}</b>
                </span>
              )}
              {summary.contracts.map((c) => (
                <span key={c.name} className={c.success ? 'hot' : 'bad'}>
                  {c.name}: {c.success ? c.reward : 'broken'}
                </span>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
