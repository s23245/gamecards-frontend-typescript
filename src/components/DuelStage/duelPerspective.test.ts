import type { CombatEvent, DuelState, Hero } from '../Interfaces';
import { perspectiveFromUpdate, perspectiveFromState, playersFromPerspective } from './duelPerspective';

const mine = { id: 1, name: 'Vesper' } as Hero;
const theirs = { id: 2, name: 'Elowen' } as Hero;
const session = { user1: 'bob', user2: 'alice' };

const event = (actor: string, target: string, actorState: Hero, targetState: Hero, type = 'ATTACK'): CombatEvent => ({
    id: '1-1', sequence: 1, combatRound: 1, type, actor, target, amount: 1,
    effect: type, description: type, actorState, targetState, actorEffects: [], targetEffects: [],
});

it.each(['alice', 'bob'])('maps both attack directions from the perspective of %s', (username) => {
    const attacks = [event('alice', 'bob', mine, theirs), event('bob', 'alice', theirs, mine)];
    for (const attack of attacks) {
        const panels = perspectiveFromUpdate(session, [attack], username);
        expect(panels?.player?.hero).toBe(username === 'alice' ? mine : theirs);
        expect(panels?.opponent?.hero).toBe(username === 'alice' ? theirs : mine);
    }
});

it.each(['SHIELD', 'HEAL'])('updates only the owner of a self-target %s, for both viewers', (type) => {
    const self = event('bob', 'bob', theirs, theirs, type);
    const snapshot = { hero: theirs, effects: self.targetEffects };
    expect(perspectiveFromUpdate(session, [self], 'alice')).toEqual({ player: undefined, opponent: snapshot });
    expect(perspectiveFromUpdate(session, [self], 'bob')).toEqual({ player: snapshot, opponent: undefined });
});

it('takes the latest snapshot and effects for each owner in a batch or repeated delivery', () => {
    const shield = event('alice', 'alice', mine, mine, 'SHIELD');
    const healed = { ...theirs, hp: 90 };
    const heal = event('bob', 'bob', healed, healed, 'HEAL');
    const effects = [{ name: 'Shield', type: 'shield', value: 3, remainingDuration: 1, positive: true, description: '' }];
    shield.targetEffects = effects;
    const events = [event('alice', 'bob', mine, theirs), shield, heal, heal];
    expect(perspectiveFromUpdate(session, events, 'alice')).toEqual({
        player: { hero: mine, effects }, opponent: { hero: healed, effects: [] },
    });
    expect(perspectiveFromUpdate(session, events, 'carol')).toBeNull();
});

it('uses REST perspective fields and explicit usernames instead of participant order', () => {
    const state = { playerHero: mine, opponentHero: theirs,
        players: [{ username: 'bob', hp: 4 }, { username: 'alice', hp: 5 }] } as DuelState;
    expect(perspectiveFromState(state)).toMatchObject({ playerHero: mine, opponentHero: theirs });
    expect(playersFromPerspective(state.players, 'alice').ordered.map(p => p.username)).toEqual(['alice', 'bob']);
});
