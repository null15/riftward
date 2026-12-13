import { useActions, useSection } from '@/ui/context';
import type { HeroView, TalentSlotView, TipTone } from '@/ui/store';
import { ATTRIBUTE_NAME, heroTip, matchupLines, matchupOf, matchupShort } from './matchup';
import { Icon, ItemPic, clearTip, itemTip, portraitArt, rarityFrame, tipProps } from './kit';

/** The colour of a stat's value in its tooltip: attributes in their own colours (ask A15). */
const STAT_TONE: Record<string, TipTone | undefined> = { Strength: 'str', Agility: 'agi', Intellect: 'int', Intelligence: 'int', Mana: 'mana', Damage: 'gold', Critical: 'gold' };

/** What the Builder does about an unfinished hero, in one short line under her class. */
const FINISH_LINE = { working: 'The Builder is finishing her', walking: 'The Builder is on the way', waiting: 'Waiting for the Builder' } as const;
/** The same, short enough for the card's header; the tooltip carries the full line. */
const FINISH_SHORT = { working: 'Builder at work', walking: 'Builder coming', waiting: 'Needs the Builder' } as const;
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

/** Each number's icon on the hero card (round 5 mockup `03-hero`). */
const STAT_ICON: Record<string, string> = {
  Strength: 'a-str',
  Agility: 'a-agi',
  Intellect: 'a-int',
  Mana: 'mana',
  Damage: 'sword',
  Speed: 'bolt',
  Range: 'range',
  Critical: 'crit',
};
const ATTRIBUTE_LABELS = ['Strength', 'Agility', 'Intellect'];
const ATTRIBUTE_CLASS: Record<string, string> = { Strength: 'str', Agility: 'agi', Intellect: 'int' };
const pctOf = (m: number): string => `${Math.round(m * 100)}%`;

type CardStat = HeroView['card'][number];

function StatRow({ stat }: { stat: CardStat }) {
  const attr = ATTRIBUTE_CLASS[stat.label];
  return (
    <div className={`hc-stat ${stat.hi ? 'hi' : ''} ${attr && stat.hi ? `tone-${attr}` : ''}`} {...tipProps({ title: stat.label, value: stat.value, valueTone: STAT_TONE[stat.label], lines: stat.tip })}>
      <Icon name={STAT_ICON[stat.label] ?? 'star'} className={attr ? `tone-${attr}` : undefined} />
      <span className="lb">{stat.label === 'Intellect' ? 'Intelligence' : stat.label}</span>
      <span className="v num">
        {stat.value}
        {stat.extra && <em className={stat.extra.startsWith('+') ? 'up' : stat.extra.startsWith('-') ? 'dn' : ''}>{stat.extra}</em>}
      </span>
    </div>
  );
}

/**
 * The selected hero's card on the bottom centre (round 5 mockup `03-hero`), in the console's place: her
 * portrait raised above the plate with level, experience, mana and talents under it; her name, main
 * attribute and class with the orders; then her numbers, her damage against each armour type and her items.
 */
export function HeroCard() {
  const hero = useSection('hero');
  const economy = useSection('economy');
  const gold = useSection('top').gold;
  const { send, select, place } = useActions();
  if (!hero) return null;
  const bane = matchupOf(economy, hero.heroId);
  const train = economy.train.find((t) => t.heroUid === hero.uid);
  const xpShare = hero.xpNeeded > 0 ? Math.min(1, hero.xp / hero.xpNeeded) : 1;
  const manaShare = hero.maxMana > 0 ? Math.min(1, hero.mana / hero.maxMana) : 0;
  const finish = hero.finish;
  const finishTip = tipProps({
    title: `Unfinished ${Math.floor((finish?.progress ?? 0) * 100)}%`,
    lines: [
      'A new hero fights once the Builder has finished her: no attacks, spells or experience before that.',
      finish?.state === 'waiting' ? 'Right-click her on the field to send the Builder.' : 'She keeps her progress if the Builder is called away.',
    ],
  });
  const attrs = hero.card.filter((c) => ATTRIBUTE_LABELS.includes(c.label)).sort((a, b) => Number(b.hi) - Number(a.hi));
  const left = [...attrs, ...hero.card.filter((c) => c.label === 'Mana')];
  const right = hero.card.filter((c) => !ATTRIBUTE_LABELS.includes(c.label) && c.label !== 'Mana');
  const carried = hero.items.filter(Boolean).length;
  const art = portraitArt(hero.heroId);
  return (
    <section className="plate pe hcard" aria-label={hero.name}>
      <div className="hc-left">
        <div className={`medal hc-port ${finish ? 'unfinished' : ''}`}>
          {art && <img src={art} alt="" draggable={false} />}
          {finish && (
            <div className="fin" {...finishTip}>
              <div className="xp fin-bar">
                <i style={{ width: `${Math.max(3, finish.progress * 100)}%` }} />
              </div>
              <span className="num">{Math.floor(finish.progress * 100)}%</span>
            </div>
          )}
        </div>
        <div className="hc-lvl">
          <span className="hc-lv num" {...tipProps({ title: `Level ${hero.level}`, lines: [`Up to level ${hero.levelCap}.`] })}>
            {hero.level}
          </span>
          <div className="hc-bars">
            <div className="xp" {...tipProps({ title: 'Experience', value: hero.xpNeeded > 0 ? `${hero.xp} / ${hero.xpNeeded}` : 'Max', lines: ['From damage dealt and kills.'] })}>
              <i style={{ width: `${Math.max(3, xpShare * 100)}%` }} />
            </div>
            <div className="xp mana" {...tipProps({ title: 'Mana', value: `${hero.mana} / ${hero.maxMana}`, valueTone: 'mana', lines: ['Spent on her active talents.'] })}>
              <i style={{ width: `${manaShare * 100}%` }} />
            </div>
          </div>
        </div>
        <div className="hc-tal">
          {hero.talents.map((slot) => (
            <TalentNode key={slot.slot} hero={hero} slot={slot} />
          ))}
        </div>
      </div>
      <div className="hc-head">
        <span
          className="hc-name"
          {...tipProps(heroTip({ heroId: hero.heroId, name: hero.name, level: hero.level, primary: hero.primary, cls: hero.title, bane, about: hero.innate }))}
        >
          {hero.name.split(' ')[0]}
        </span>
        <span className={`hc-attr tone-${hero.primary}`}>
          <Icon name={`a-${hero.primary}`} />
          {ATTRIBUTE_NAME[hero.primary]}
        </span>
        {finish ? (
          <span className={`hc-cls fin-line ${finish.state} ell`} {...tipProps({ title: FINISH_LINE[finish.state], lines: [`Unfinished ${Math.floor(finish.progress * 100)}%: no attacks, spells or experience yet.`] })}>
            {FINISH_SHORT[finish.state]}
          </span>
        ) : (
          <span className="hc-cls ell">{hero.title}</span>
        )}
        <div className="hc-ord">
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
            <Icon name="train" />
            <span>Train</span>
            {train?.price != null && <span className="gold num">{train.price}</span>}
          </button>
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
            <Icon name="move" />
            <span>{hero.onField ? 'Move' : 'Place'}</span>
            {hero.movePrice !== null && <span className="gold num">{hero.movePrice}</span>}
          </button>
          <button type="button" className="btn" disabled={!hero.prep || !hero.onField} onClick={() => send({ type: 'benchHero', heroUid: hero.uid })} {...tipProps({ title: 'Take her off the field', sub: 'Between waves' })}>
            <span className="k">B</span>
            <Icon name="bench" />
            <span>Bench</span>
          </button>
          <button type="button" className="btn" disabled={!hero.prep} onClick={() => send({ type: 'sellHero', heroUid: hero.uid })} {...tipProps({ title: 'Sell', lines: ['Her items go back to the stash.'] })}>
            <span className="k">X</span>
            <Icon name="sell" />
            <span>Sell</span>
            <span className="gold num">{hero.sellValue}</span>
          </button>
        </div>
        <button type="button" className="x" aria-label="Close" onClick={() => select(null)} />
      </div>
      <div className="hc-stats well">
        <div className="hc-col">
          {left.map((stat) => (
            <StatRow key={stat.label} stat={stat} />
          ))}
        </div>
        <div className="hc-col">
          {right.map((stat) => (
            <StatRow key={stat.label} stat={stat} />
          ))}
        </div>
      </div>
      {bane && (
        <div className="hc-armor well" {...tipProps({ title: matchupShort(bane), sub: 'Damage against each armour', pic: { icon: `at-${bane.attackType}`, cls: `atk-${bane.attackType}` }, lines: matchupLines(bane, false) })}>
          <div className={`hc-atk atk-${bane.attackType}`}>
            <Icon name={`at-${bane.attackType}`} />
            {matchupShort(bane)}
          </div>
          {bane.table.map((row) => (
            <div key={row.armorType} className="hc-ar">
              <Icon name={`ar-${row.armorType}`} />
              <span className="lb">{row.name}</span>
              <span className={`v num ${row.multiplier > 1 ? 'up' : row.multiplier < 1 ? 'dn' : ''}`}>{pctOf(row.multiplier)}</span>
            </div>
          ))}
        </div>
      )}
      <div className="hc-items">
        <span className="sub small">
          Items <span className="num">{carried}/{hero.items.length}</span>
        </span>
        <div className="hc-inv">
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
                {...tipProps(itemTip(item, 'Click to put it in the stash.'))}
              >
                <ItemPic id={item.defId} icon={item.icon} />
              </button>
            ) : (
              <div key={`empty-${slot}`} className="medal slot" />
            ),
          )}
        </div>
      </div>
      <Stash />
    </section>
  );
}

/** Items no hero carries, above the card's items. A click gives one to the selected hero. */
function Stash() {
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
            {...tipProps(itemTip(item, stash.equipTo?.free ? `Click to give it to ${hero.name}.` : `${hero.name} has no free slot.`))}
          >
            <ItemPic id={item.defId} icon={item.icon} />
          </button>
        ))}
      </div>
    </section>
  );
}
