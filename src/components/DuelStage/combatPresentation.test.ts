import type { CombatEvent, Hero } from '../Interfaces';
import { groupCombatEvents, presentCombatEvent } from './combatPresentation';

const hero = (name: string) => ({ name } as Hero);
const event = (overrides: Partial<CombatEvent>) => ({
    id: '4-1', sequence: 1, combatRound: 1, type: 'ATTACK', actor: 'alice', target: 'bob', amount: 21,
    effect: 'Basic attack', description: 'raw', actorState: hero('Vesper'), targetState: hero('Elowen'),
    actorEffects: [], targetEffects: [], ...overrides,
} as CombatEvent);

it('translates authoritative event types into concise game language', () => {
    expect(presentCombatEvent(event({}))).toMatchObject({ kind: 'damage', title: 'Vesper attacks', detail: 'Elowen loses 21 HP.', amount: '-21' });
    expect(presentCombatEvent(event({ type: 'BLOCK', actorState: hero('Elowen'), amount: 7 })))
        .toMatchObject({ kind: 'block', title: 'Elowen blocks', amount: '7 blocked' });
    expect(presentCombatEvent(event({ type: 'HEAL', targetState: hero('Elowen'), amount: 18, effect: 'Renewal' })))
        .toMatchObject({ kind: 'healing', title: 'Elowen recovers', amount: '+18' });
});

it('groups complete history by newest match round without changing event sequence', () => {
    const history = [event({ id: '3-2', sequence: 2 }), event({ id: '4-2', sequence: 2 }), event({ id: '4-1', sequence: 1 })];
    expect(groupCombatEvents(history).map((group) => [group.round, group.events.map((value) => value.id)]))
        .toEqual([[4, ['4-1', '4-2']], [3, ['3-2']]]);
});
