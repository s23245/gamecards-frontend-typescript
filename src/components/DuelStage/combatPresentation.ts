import type { CombatEvent } from '../Interfaces';
import { eventMatchRound, formatCombatAmount } from './cardPreview';

export type CombatKind = 'damage' | 'healing' | 'block' | 'buff' | 'debuff' | 'card' | 'mana' | 'revive' | 'result';

export interface PresentedCombatEvent {
    kind: CombatKind;
    title: string;
    detail: string;
    amount: string;
}

const heroName = (event: CombatEvent, side: 'actor' | 'target') =>
    (side === 'actor' ? event.actorState?.name : event.targetState?.name) || (side === 'actor' ? event.actor : event.target);

export const presentCombatEvent = (event: CombatEvent): PresentedCombatEvent => {
    const actor = heroName(event, 'actor');
    const target = heroName(event, 'target');
    const amount = formatCombatAmount(event);
    switch (event.type) {
        case 'ATTACK': return { kind: 'damage', title: `${actor} attacks`, detail: `${target} loses ${Math.abs(event.amount)} HP.`, amount };
        case 'SKILL': return { kind: 'damage', title: `${actor} uses ${event.effect}`, detail: `${target} loses ${Math.abs(event.amount)} HP.`, amount };
        case 'BLOCK': return { kind: 'block', title: `${actor} blocks`, detail: `${Math.abs(event.amount)} damage absorbed.`, amount: `${Math.abs(event.amount)} blocked` };
        case 'SHIELD': return { kind: 'block', title: `${actor} gains a shield`, detail: `${Math.abs(event.amount)} damage can be absorbed.`, amount: `+${Math.abs(event.amount)}` };
        case 'HEAL': return { kind: 'healing', title: `${target} recovers`, detail: `${event.effect} restores ${Math.abs(event.amount)} HP.`, amount };
        case 'REVIVE': return { kind: 'revive', title: `${actor} revives`, detail: `Returns with ${Math.abs(event.amount)} HP.`, amount };
        case 'STUN': return event.amount === 0
            ? { kind: 'debuff', title: `${target} loses an action`, detail: 'Stagger prevents this action.', amount: '' }
            : { kind: 'debuff', title: `${actor} uses ${event.effect}`, detail: `${target} is staggered for ${formatCombatAmount(event)}.`, amount: formatCombatAmount(event) };
        case 'BUFF': return event.actor !== event.target
            ? { kind: 'damage', title: `${actor} uses ${event.effect}`, detail: `${target} loses ${Math.abs(event.amount)} HP.`, amount: `-${Math.abs(event.amount)}` }
            : { kind: 'buff', title: `${actor} gains ${event.effect}`, detail: event.description, amount };
        case 'MANA': return { kind: 'mana', title: `${actor} restores mana`, detail: event.description, amount };
        case 'CARD': return { kind: 'card', title: `${actor} activates ${event.effect}`, detail: event.description, amount };
        case 'ROUND_END': return { kind: 'result', title: event.effect === 'TIE' ? 'Duel tied' : `${actor} wins the duel`, detail: event.description, amount: '' };
        default: return { kind: 'buff', title: event.effect || 'Combat effect', detail: event.description, amount };
    }
};

export interface CombatRoundGroup { round: number; events: CombatEvent[]; }

export const groupCombatEvents = (events: CombatEvent[]): CombatRoundGroup[] => {
    const groups = new Map<number, CombatEvent[]>();
    events.forEach((event) => {
        const round = eventMatchRound(event);
        groups.set(round, [...(groups.get(round) || []), event]);
    });
    return [...groups.entries()].sort(([left], [right]) => right - left)
        .map(([round, roundEvents]) => ({ round, events: roundEvents.sort((left, right) => left.sequence - right.sequence) }));
};
