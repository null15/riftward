import { useActions, useSection } from '@/ui/context';
import { Button } from '@/ui/kit/button';
import { cn } from '@/ui/lib/utils';
import { Bar, Dot, Overlay, formatNumber } from '@/ui/parts';
import type { AccountView } from '@/ui/store';

function TierButtons({ tiers, highlight }: { tiers: number[]; highlight?: number | null }) {
  const { newRun } = useActions();
  return (
    <div className="flex flex-wrap gap-1.5">
      {tiers.map((tier) => (
        <Button key={tier} variant={tier === (highlight ?? tiers[tiers.length - 1]) ? 'default' : 'outline'} onClick={() => newRun(tier)}>
          Adventure {tier}
        </Button>
      ))}
    </div>
  );
}

function AccountLine({ account }: { account: AccountView }) {
  return (
    <div>
      <div className="flex items-baseline justify-between text-xs">
        <span className="font-semibold">Account level {account.level}</span>
        <span className="text-muted-foreground tabular-nums">
          {account.xp} / {account.xpNeeded} XP
        </span>
      </div>
      <Bar value={account.xp} max={account.xpNeeded} fill="bg-violet-500/80" className="mt-1 h-2" />
    </div>
  );
}

function StatGrid({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-0.5 text-xs">
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="font-medium tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Victory or defeat, the run in numbers, what the account gained and the next Adventure to start. */
export function ResultScreen() {
  const result = useSection('result');
  const account = useSection('account');
  if (!result) return null;
  return (
    <Overlay>
      <div className="w-full max-w-lg rounded-lg border border-white/20 bg-background/95 p-5 shadow-2xl">
        <p className="text-[0.7rem] tracking-widest text-muted-foreground uppercase">Adventure {result.tier}</p>
        <h2 className={cn('text-2xl font-bold', result.won ? 'text-amber-300' : 'text-red-300')}>{result.won ? 'Victory' : 'Defeat'}</h2>
        <p className="text-sm text-muted-foreground">{result.reason}</p>

        <div className="mt-3">
          <StatGrid
            rows={[
              ['Waves cleared', `${result.wavesCleared} / ${result.totalWaves}`],
              ['Kills', formatNumber(result.stats.kills)],
              ['Damage dealt', formatNumber(Math.round(result.stats.damage))],
              ['Gold earned', formatNumber(result.stats.goldEarned)],
              ['Enemies leaked', formatNumber(result.stats.leaks)],
              ['Contracts paid', `${result.stats.contractsWon} of ${result.stats.contractsWon + result.stats.contractsFailed}`],
              ['Items merged', formatNumber(result.stats.itemsMerged)],
            ]}
          />
        </div>

        <div className="mt-3 rounded-md border border-violet-400/40 bg-violet-500/10 p-3">
          <p className="text-sm font-semibold">+{result.xp} account XP</p>
          {result.levelAfter > result.levelBefore && (
            <p className="text-xs text-amber-200">
              Account level {result.levelBefore} → {result.levelAfter}
            </p>
          )}
          {result.newHeroes.map((name) => (
            <p key={name} className="text-xs text-emerald-300">
              New hero in the shop: {name}
            </p>
          ))}
          {result.newTier !== null && <p className="text-xs text-emerald-300">Adventure {result.newTier} is open: stronger enemies and one more affix.</p>}
          {!result.saved && <p className="text-xs text-red-300">The browser refused to store the account. Progress lasts until this tab closes.</p>}
          <div className="mt-2">
            <AccountLine account={account} />
          </div>
        </div>

        <p className="mt-3 mb-1.5 text-xs text-muted-foreground">Start the next Adventure</p>
        <TierButtons tiers={account.tiers} highlight={result.newTier ?? result.tier} />
      </div>
    </Overlay>
  );
}

/** Account, heroes and Adventure choice. Opens at start for a returning player and from the top bar. */
export function MenuScreen() {
  const menu = useSection('menu');
  const account = useSection('account');
  const { setMenu } = useActions();
  if (!menu.open) return null;
  return (
    <Overlay>
      <div className="w-full max-w-xl rounded-lg border border-white/20 bg-background/95 p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Riftward</h2>
            <p className="text-xs text-muted-foreground">Recruit heroes, hold the path for 25 waves, seal the rift.</p>
          </div>
          {menu.running && (
            <Button size="sm" variant="outline" onClick={() => setMenu(false)}>
              Back to the run
            </Button>
          )}
        </div>

        <div className="mt-3">
          <AccountLine account={account} />
        </div>
        <div className="mt-2">
          <StatGrid
            rows={[
              ['Adventures played', formatNumber(account.stats.runs)],
              ['Adventures won', formatNumber(account.stats.wins)],
              ['Best wave', formatNumber(account.stats.bestWave)],
              ['Kills', formatNumber(account.stats.kills)],
            ]}
          />
        </div>

        <p className="mt-3 mb-1 text-[0.7rem] font-semibold tracking-wider text-muted-foreground uppercase">Heroes</p>
        <div className="grid grid-cols-2 gap-1">
          {account.heroes.map((hero) => (
            <div key={hero.name} className={cn('flex items-center gap-2 rounded border border-white/10 px-2 py-1', !hero.unlocked && 'opacity-60')}>
              <Dot color={hero.unlocked ? hero.color : '#555'} />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold">{hero.name}</p>
                <p className="truncate text-[0.68rem] text-muted-foreground">{hero.rule ?? hero.title}</p>
              </div>
            </div>
          ))}
        </div>

        <p className="mt-3 mb-1.5 text-xs text-muted-foreground">
          {menu.running ? 'Start a new Adventure. The run in progress is abandoned and gives no account XP.' : 'Start an Adventure'}
        </p>
        <TierButtons tiers={account.tiers} />
        <p className="mt-3 text-[0.68rem] leading-snug text-muted-foreground">
          Controls: WASD or the screen edge moves the camera, the wheel zooms. Click selects a hero, right-click an enemy to focus fire. Space starts a wave
          or pauses, 1 / 2 / 3 set the speed, Esc cancels.
        </p>
      </div>
    </Overlay>
  );
}
