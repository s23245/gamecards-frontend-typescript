import type { Card, CombatEvent, Hero } from '../Interfaces';

export interface EffectLine {
    key: string;
    label: string;
    value: string;
    tone: 'positive' | 'negative' | 'neutral';
    description: string;
}

export interface StatPreview {
    key: 'maxHp' | 'attack' | 'defense' | 'attackDamage' | 'attackSpeed' | 'mana' | 'maxMana';
    label: string;
    current: number;
    after: number;
    delta: number;
}

const labels: Record<string, string> = {
    hp: 'Max HP', attack: 'Attack', defense: 'Defense', attackDamage: 'Attack damage',
    attackSpeed: 'Speed', mana: 'Mana', maxMana: 'Max mana', manaCost: 'Mana cost',
    healAmount: 'Heal when wounded', shield: 'Shield', stunDuration: 'Stagger',
    damageIncrease: 'Damage', reviveHealth: 'Revive with', selfDamage: 'Self-damage',
    selfStun: 'Self-stagger', armorPierce: 'Armor pierce',
};

const suffix: Record<string, string> = {
    damageIncrease: '%', stunDuration: ' action', selfStun: ' action',
};

const descriptions: Record<string, string> = {
    hp: 'Permanently increases maximum HP and current HP.',
    attack: 'Permanently increases the hero attack stat.',
    defense: 'Permanently reduces incoming damage through defense.',
    attackDamage: 'Permanently increases basic attack damage.',
    attackSpeed: 'Permanently improves initiative and action order.',
    mana: 'Restores mana immediately.',
    maxMana: 'Permanently increases maximum mana and restores the same amount.',
    manaCost: 'Mana spent when this card is confirmed.',
    healAmount: 'Restores HP once after the hero becomes wounded this duel.',
    shield: 'Absorbs incoming damage until the shield is depleted this duel.',
    stunDuration: 'Makes the opponent lose this many actions.',
    damageIncrease: 'Multiplies damage dealt for this duel.',
    reviveHealth: 'Revives the hero once with this much HP after defeat.',
    selfDamage: 'Deals unavoidable damage to your hero when combat begins.',
    selfStun: 'Makes your hero lose this many actions.',
    armorPierce: 'Ignores this much opponent defense for this duel.',
};

const permanentKeys: StatPreview['key'][] = ['maxHp', 'attack', 'defense', 'attackDamage', 'attackSpeed', 'mana', 'maxMana'];

export const cardEffects = (card: Card): EffectLine[] => {
    const attributes = Object.entries(card.attributes).map(([key, value]) => {
        const negative = key === 'manaCost' || key === 'selfDamage' || key === 'selfStun' || value < 0;
        const signed = key === 'manaCost' ? `-${value}` : value > 0 && !negative ? `+${value}` : `${value}`;
        return { key, label: labels[key] || key, value: `${signed}${suffix[key] || ''}`,
            tone: negative ? 'negative' : 'positive', description: descriptions[key] || 'Applies when combat begins.' } satisfies EffectLine;
    });
    const skills = card.skills.map((skill) => ({ key: `skill-${skill.id}`, label: 'Learn skill',
        value: `${skill.name} · ${skill.effect.replace('_', ' ')} ${skill.value}`,
        tone: 'neutral' as const, description: `Permanently adds ${skill.name} to this hero's abilities.` }));
    return [...attributes, ...skills];
};

export const isCardSelected = (selected: Card | null, card: Card): boolean => selected?.id === card.id;

export const previewStats = (hero: Hero, card: Card): StatPreview[] => {
    const values: Record<StatPreview['key'], number> = {
        maxHp: hero.maxHp, attack: hero.attack, defense: hero.defense, attackDamage: hero.attackDamage,
        attackSpeed: hero.attackSpeed, mana: hero.mana, maxMana: hero.maxMana,
    };
    const attributes = card.attributes;
    values.maxHp = Math.max(1, values.maxHp + (attributes.hp || 0));
    values.attack = Math.max(1, values.attack + (attributes.attack || 0));
    values.defense = Math.max(0, values.defense + (attributes.defense || 0));
    values.attackDamage = Math.max(0, values.attackDamage + (attributes.attackDamage || 0));
    values.attackSpeed = Math.max(1, values.attackSpeed + (attributes.attackSpeed || 0));
    values.maxMana = Math.max(0, values.maxMana + (attributes.maxMana || 0));
    values.mana = Math.min(values.maxMana, Math.max(0, values.mana + (attributes.maxMana || 0) + (attributes.mana || 0) - (attributes.manaCost || 0)));

    const current: Record<StatPreview['key'], number> = {
        maxHp: hero.maxHp, attack: hero.attack, defense: hero.defense, attackDamage: hero.attackDamage,
        attackSpeed: hero.attackSpeed, mana: hero.mana, maxMana: hero.maxMana,
    };
    return permanentKeys.map((key) => ({ key, label: labels[key === 'maxHp' ? 'hp' : key], current: current[key],
        after: values[key], delta: values[key] - current[key] })).filter((row) => row.delta !== 0);
};

export const mergeCombatEvents = (current: CombatEvent[], incoming: CombatEvent[]): CombatEvent[] => {
    const events = new Map(current.map((event) => [event.id, event]));
    incoming.forEach((event) => events.set(event.id, event));
    return [...events.values()].sort((left, right) => {
        const roundDifference = eventMatchRound(left) - eventMatchRound(right);
        return roundDifference || left.sequence - right.sequence;
    });
};

export const eventMatchRound = (event: CombatEvent): number => {
    const round = Number.parseInt(event.id.split('-')[0], 10);
    return Number.isFinite(round) ? round : 0;
};

export const formatCombatAmount = (event: CombatEvent): string => {
    if (event.amount === 0) return '';
    if (event.type === 'ATTACK' || event.type === 'SKILL') return `-${Math.abs(event.amount)}`;
    if (event.type === 'STUN') return `${Math.abs(event.amount)} action${Math.abs(event.amount) === 1 ? '' : 's'}`;
    return `${event.amount > 0 ? '+' : ''}${event.amount}`;
};

export const interpolateStat = (from: number, to: number, progress: number): number =>
    Math.round(from + (to - from) * Math.max(0, Math.min(1, progress)));
