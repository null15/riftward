import { useActions, useSection } from '@/ui/context';
import type { HeroView, TalentSlotView, TipTone } from '@/ui/store';
import { matchupOf, matchupSentence, matchupShort } from './matchup';
import { Icon, ItemPic, Portrait, Window, clearTip, rarityClass, rarityFrame, rarityName, tipProps } from './kit';

/** The colour of a stat's value in its tooltip: attributes in their own colours (ask A15). */
const STAT_TONE: Record<string, TipTone | undefined> = { Strength: 'str', Agility: 'agi', Intellect: 'int', Intelligence: 'int', Mana: 'mana', Damage: 'gold', Critical: 'gold' };

const ATTRIBUTE_NAME = { str: 'Strength', agi: 'Agility', int: 'Intelligence' } as const;
/** What the Builder does about an unfinished hero, in one short line under her class. */
const FINISH_LINE = { working: 'The Builder is finishing her', walking: 'The Builder is on the way', waiting: 'Waiting for the Builder' } as const;
const TALENT_ICON = { passive: 'star', active: 'bolt', ultimate: 'crit' } as const;

function TalentNode({ hero, slot }: { hero: HeroView; slot: TalentSlotView }) {
  const { openTalent } = useActions();
  if (slot.state === 'offer') {
    return (
      <button
        type="button"
        className="medal node ready"
        aria-label="Pick a talent"
        onClick={() => {
          clearTip();
          openTalent(hero.uid, slot.slot);
        }}
        {...tipProps({ title: slot.ultimate ? 'Ultimate ready' : 'Talent ready', lines: ['Click to choose one of three.'] })}
      >
        <Icon name="star" />
      </button>
    );
  }
  if (slot.state === 'picked') {
    return (
      <div className="medal node picked" {...tipProps({ title: slot.name ?? 'Talent', sub: slot.kind ?? undefined, lines: slot.lines })}>
        <Icon name={TALENT_ICON[slot.kind ?? 'passive']} />
        {slot.cooldown > 0 && <span className="cd num">{slot.cooldown}</span>}
      </div>
    );
  }
  return (
    <div
      className={`medal node ${slot.state}`}
      {...tipProps({ title: slot.ultimate ? 'Ultimate' : `Talent ${slot.slot + 1}`, lines: [slot.state === 'locked' ? `Unlocks at level ${slot.unlockLevel}.` : 'Pick the talent before it first.'] })}
    >
      <span className="num">{slot.unlockLevel}</span>
    </div>
  );
}

/**
 * The selected hero's card, which replaces the general HUD (DESIGN.md, "HUD
 * brief, round 3"): portrait beside her class, level and experience, eight
 * numbers, the 2 by 3 inventory beside her talents and orders.
 */
export function HeroCard() {
  const hero = useSection('hero');
  const economy = useSection('economy');
  const gold = useSection('top').gold;
  const { send, select, place } = useActions();
  if (!hero) return null;
  const bane = matchupOf(economy, hero.heroId);
  const train = economy.train.find((t) => t.heroUid === hero.uid);
  const ready = hero.talents.some((t) => t.state === 'offer');
  const xpShare = hero.xpNeeded > 0 ? Math.min(1, hero.xp / hero.xpNeeded) : 1;
  const finish = hero.finish;
  const finishTip = tipProps({
    title: `Unfinished · ${Math.floor((finish?.progress ?? 0) * 100)}%`,
    lines: [
      'A new hero fights once the Builder has finished her: no attacks, spells or experience before that.',
      finish?.state === 'waiting' ? 'Right-click her on the field to send the Builder.' : 'She keeps her progress if the Builder is called away.',
    ],
  });
  return (
    <Window className="card" title={hero.name} onClose={() => select(null)}>
      <div className="c-port">
        <Portrait heroId={hero.heroId} className={`port big ${finish ? 'unfinished' : ''}`}>
          {finish && (
            <div className="fin" {...finishTip}>
              <div className="xp fin-bar">
                <i style={{ width: `${Math.max(3, finish.progress * 100)}%` }} />
              </div>
              <span className="num">{Math.floor(finish.progress * 100)}%</span>
            </div>
          )}
        </Portrait>
      </div>
      <div
        className="c-cls"
        {...tipProps({
          title: hero.title,
          sub: `${rarityName(hero.rarity)} · ${ATTRIBUTE_NAME[hero.primary]}`,
          titleClass: rarityClass(hero.rarity),
          lines: [...hero.innate, ...(bane ? [matchupSentence(bane)] : [])],
        })}
      >
        <div className="nm cls ell">{hero.title}</div>
        {/* Her attack type is what a player chooses heroes by; the stats well already marks her main attribute.
            While she is unfinished the line says what the Builder does about her instead. */}
        {finish ? (
          <div className={`sub ell fin-line ${finish.state}`} {...finishTip}>
            {FINISH_LINE[finish.state]}
          </div>
        ) : (
          <div className={`sub ell ${bane ? `bane atk-${bane.attackType}` : ''}`}>{bane ? matchupShort(bane) : ATTRIBUTE_NAME[hero.primary]}</div>
        )}
      </div>
      <div className="c-lvl">
        <span className="sub">Level</span>
        <span className="nm num">{hero.level}</span>
        <div className="xp" {...tipProps({ title: 'Experience', lines: ['From damage dealt and kills.'] })}>
          <i style={{ width: `${Math.max(3, xpShare * 100)}%` }} />
        </div>
        <span className="sub num">{hero.xpNeeded > 0 ? `${hero.xp} / ${hero.xpNeeded}` : 'Max'}</span>
      </div>
      <div className="c-stats well">
        {hero.card.map((stat) => (
          <div key={stat.label} className={stat.hi ? 'hi' : undefined} {...tipProps({ title: stat.label, value: stat.value, valueTone: STAT_TONE[stat.label], lines: stat.tip })}>
            <span className="sub">{stat.label}</span>
            <span className="nm num">{stat.value}</span>
          </div>
        ))}
      </div>
      <div className="c-inv">
        {hero.items.map((item, slot) =>
          item ? (
            <button
              key={item.uid}
              type="button"
              className={`medal slot full ${rarityFrame(item.rarity)}`}
              aria-label={item.name}
              onClick={() => {
                clearTip();
                send({ type: 'unequipItem', heroUid: hero.uid, slot });
              }}
              {...tipProps({ title: item.name, sub: rarityName(item.rarity), titleClass: rarityClass(item.rarity), lines: [...item.lines, 'Click to put it in the stash.'] })}
            >
              <ItemPic id={item.defId} icon={item.icon} />
            </button>
          ) : (
            <div key={`empty-${slot}`} className="medal slot" />
          ),
        )}
      </div>
      <div className="c-tal">
        <span className={`sub lab ${ready ? 'hot' : ''}`}>{ready ? 'Talent ready' : 'Talents'}</span>
        {hero.talents.map((slot) => (
          <TalentNode key={slot.slot} hero={hero} slot={slot} />
        ))}
      </div>
      <div className="c-ord">
        <button
          type="button"
          className="btn"
          disabled={!hero.canMove}
          onClick={() => place(hero.uid)}
          {...tipProps({
            title: hero.onField ? 'Move to another cell' : 'Place on any grass cell',
            sub: 'Between waves',
            lines: [
              ...(hero.movePrice === null
                ? ['From the bench it is free. She starts unfinished, and the Builder comes to finish her.']
                : [`Costs ${hero.movePrice} gold. Each move of hers costs more than the last.`, 'She keeps her progress. Benching her and placing her again is free, but she starts over.']),
              ...(!hero.prep ? ['Only between waves.'] : hero.movePrice !== null && gold < hero.movePrice ? [`Not enough gold: you have ${gold}.`] : []),
            ],
          })}
        >
          <span className="k">M</span>
          <span>{hero.onField ? 'Move' : 'Place'}</span>
          <span className="grow" />
          {hero.movePrice !== null && <span className="gold num">{hero.movePrice}</span>}
        </button>
        <button type="button" className="btn" disabled={!hero.prep || !hero.onField} onClick={() => send({ type: 'benchHero', heroUid: hero.uid })} {...tipProps({ title: 'Take her off the field', sub: 'Between waves' })}>
          <span className="k">B</span>
          <span>Bench</span>
        </button>
        {/* Focus fire is the Builder's order now, for every hero (owner, 2026-12-12). */}
        <button
          type="button"
          className="btn"
          disabled={!train?.canTrain}
          onClick={() => send({ type: 'trainHero', heroUid: hero.uid })}
          {...tipProps({
            title: train?.price == null ? 'Train' : `Train to level ${hero.level + 1}`,
            sub: 'Between waves',
            lines:
              train?.price == null
                ? ['She is at the level cap.']
                : [`Buy a level for ${train.price} gold.`, 'Trained levels do not slow her experience: fights still level her as fast.'],
          })}
        >
          <span className="k">L</span>
          <span>Train</span>
          <span className="grow" />
          {train?.price != null && <span className="gold num">{train.price}</span>}
        </button>
        <button type="button" className="btn" disabled={!hero.prep} onClick={() => send({ type: 'sellHero', heroUid: hero.uid })} {...tipProps({ title: 'Sell', lines: ['Her items go back to the stash.'] })}>
          <span className="k">X</span>
          <span>Sell</span>
          <span className="grow" />
          <span className="gold num">{hero.sellValue}</span>
        </button>
      </div>
    </Window>
  );
}

/** Items no hero carries, beside the card. A click gives one to the selected hero. */
export function Stash() {
  const stash = useSection('stash');
  const hero = useSection('hero');
  const { send } = useActions();
  // An empty stash stays out of the way; the tutorial points at the Armoury instead.
  if (!hero || stash.items.length === 0) return null;
  return (
    <section className="plate pe stash" aria-label="Stash">
      <div className="hd">
        <span className="cap">Stash</span>
      </div>
      <div className="body">
        {stash.items.map((item) => (
          <button
            key={item.uid}
            type="button"
            className={`medal slot full ${rarityFrame(item.rarity)}`}
            aria-label={item.name}
            disabled={!stash.equipTo?.free}
            onClick={() => {
              clearTip();
              send({ type: 'equipItem', itemUid: item.uid, heroUid: hero.uid });
            }}
            {...tipProps({
              title: item.name,
              sub: rarityName(item.rarity),
              titleClass: rarityClass(item.rarity),
              lines: [...item.lines, stash.equipTo?.free ? `Click to give it to ${hero.name}.` : `${hero.name} has no free slot.`],
            })}
          >
            <ItemPic id={item.defId} icon={item.icon} />
          </button>
        ))}
      </div>
    </section>
  );
}
