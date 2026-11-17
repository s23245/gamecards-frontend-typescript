import type { Card, CombatEvent, Hero } from '../Interfaces';
import { cardEffects, formatCombatAmount, interpolateStat, isCardSelected, mergeCombatEvents, previewStats } from './cardPreview';

const hero = { maxHp: 200, hp: 200, mana: 50, maxMana: 80, attack: 30, defense: 20,
    attackDamage: 8, attackSpeed: 25 } as Hero;
const card = { id: 1, name: 'Risk', description: '', rarity: 'rare', category: 'risk', imageUrl: '',
    attributes: { attack: 8, defense: -3, manaCost: 12, shield: 20, selfDamage: 6 }, skills: [] } as Card;

it('builds readable effects and authoritative-compatible stat deltas', () => {
    expect(cardEffects(card)).toEqual(expect.arrayContaining([
        expect.objectContaining({ label: 'Attack', value: '+8', tone: 'positive' }),
        expect.objectContaining({ label: 'Self-damage', value: '6', tone: 'negative' }),
    ]));
    expect(previewStats(hero, card)).toEqual(expect.arrayContaining([
        expect.objectContaining({ key: 'attack', current: 30, after: 38, delta: 8 }),
        expect.objectContaining({ key: 'defense', current: 20, after: 17, delta: -3 }),
        expect.objectContaining({ key: 'mana', current: 50, after: 38, delta: -12 }),
    ]));
    expect(isCardSelected(card, card)).toBe(true);
    expect(isCardSelected({ ...card, id: 2 }, card)).toBe(false);
});

it('deduplicates reconnect events and interpolates bounded stat values', () => {
    const first = { id: '1-1', sequence: 1 } as CombatEvent;
    const second = { id: '1-2', sequence: 2 } as CombatEvent;
    const nextRound = { id: '2-1', sequence: 1 } as CombatEvent;
    expect(mergeCombatEvents([first, second], [first, nextRound])).toEqual([first, second, nextRound]);
    expect(interpolateStat(100, 50, 0.5)).toBe(75);
    expect(interpolateStat(100, 50, 2)).toBe(50);
});

it('formats combat amounts by semantic event type', () => {
    expect(formatCombatAmount({ type: 'ATTACK', amount: 42 } as CombatEvent)).toBe('-42');
    expect(formatCombatAmount({ type: 'HEAL', amount: 18 } as CombatEvent)).toBe('+18');
    expect(formatCombatAmount({ type: 'CARD', amount: -8 } as CombatEvent)).toBe('-8');
    expect(formatCombatAmount({ type: 'STUN', amount: 1 } as CombatEvent)).toBe('1 action');
});
