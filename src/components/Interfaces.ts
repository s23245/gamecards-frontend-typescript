export interface Skill {
    id: number;
    name: string;
    manaCost: number;
    damage: number;
    cooldown: number;
    lastUsedRound: number;
    type: string;
    effect: string;
    value: number;
}

export interface Hero {
    id: number;
    name: string;
    role: string;
    description: string;
    hp: number;
    maxHp: number;
    baseMaxHp: number;
    mana: number;
    maxMana: number;
    baseMaxMana: number;
    attack: number;
    baseAttack: number;
    defense: number;
    baseDefense: number;
    attackDamage: number;
    baseAttackDamage: number;
    attackSpeed: number;
    baseAttackSpeed: number;
    mainElement: string;
    imageUrl: string;
    skills: Skill[];
}

export interface HeroUpdate { hero: Hero; attributeChanges: string[]; }
export interface ActiveEffect { name: string; type: string; value: number; remainingDuration: number; description: string; positive: boolean; }
export interface CombatEvent {
    id: string; sequence: number; combatRound: number; type: string; actor: string; target: string;
    amount: number; effect: string; description: string; actorState: Hero; targetState: Hero;
    actorEffects: ActiveEffect[]; targetEffects: ActiveEffect[];
}
export interface DuelUpdate { user1: string; hero1: Hero; user2: string; hero2: Hero; logs: string[]; events: CombatEvent[]; }
export interface Card { id: number; name: string; description: string; rarity: string; category: string; imageUrl: string; attributes: Record<string, number>; skills: Skill[]; }
export interface PlayerStatus { username: string; hp: number; }

export interface UserProfile { id: number; firstName: string; lastName: string; email: string; username: string; }
export interface AuthResponse { token: string; username: string; }
export interface UsernameUpdateResponse { token: string; user: UserProfile; }

export interface GameSessionData {
    id: string;
    users: string[];
    heroes: Hero[];
    selectedHeroes: Record<string, number>;
    duelStarted: boolean;
    completed: boolean;
    phase: string;
}

export interface DuelState {
    gameId: string;
    phase: string;
    roundNumber: number;
    playerHero: Hero | null;
    opponentHero: Hero | null;
    cards: Card[];
    players: PlayerStatus[];
    selectedCardId: number | null;
    result: string | null;
    gameOver: boolean;
    combatHistory: CombatEvent[];
}
