import type { ActiveEffect, CombatEvent, DuelState, DuelUpdate, Hero, PlayerStatus } from '../Interfaces';

export interface DuelPerspective {
    playerHero: Hero | null;
    opponentHero: Hero | null;
    playerEffects: ActiveEffect[];
    opponentEffects: ActiveEffect[];
}

export const perspectiveFromState = (state: DuelState): DuelPerspective => ({
    playerHero: state.playerHero,
    opponentHero: state.opponentHero,
    playerEffects: [],
    opponentEffects: [],
});

// A self-target event contains two snapshots of the same participant.
const latestSnapshot = (events: CombatEvent[], owner: string) => {
    for (let i = events.length - 1; i >= 0; i--) {
        const event = events[i];
        if (event.target === owner) return { hero: event.targetState, effects: event.targetEffects };
        if (event.actor === owner) return { hero: event.actorState, effects: event.actorEffects };
    }
};

export const perspectiveFromUpdate = (
    { user1, user2 }: Pick<DuelUpdate, 'user1' | 'user2'>, events: CombatEvent[], username: string,
) => {
    if (user1 === user2 || (username !== user1 && username !== user2)) return null;
    const opponent = username === user1 ? user2 : user1;
    return { player: latestSnapshot(events, username), opponent: latestSnapshot(events, opponent) };
};

export const playersFromPerspective = (players: PlayerStatus[], username: string | null) => {
    const player = username ? players.find((value) => value.username === username) : undefined;
    const opponent = players.find((value) => value.username !== username);
    return { player, opponent, ordered: [player, opponent].filter((value): value is PlayerStatus => Boolean(value)) };
};
