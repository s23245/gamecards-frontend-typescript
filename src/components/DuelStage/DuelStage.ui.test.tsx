import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { getDuelState } from '../../services/GameService';
import type { ActiveEffect, CombatEvent, DuelState, Hero } from '../Interfaces';
import DuelStage, { HeroPanel } from './DuelStage';

const hero = {
    name: 'Vesper', role: 'Nightblade', mainElement: 'DARK', imageUrl: 'heroes/vesper.png',
    hp: 180, maxHp: 180, mana: 75, maxMana: 75, attack: 32, baseAttack: 32,
    defense: 17, baseDefense: 17, attackDamage: 10, baseAttackDamage: 10,
    attackSpeed: 39, baseAttackSpeed: 39, skills: [{ id: 104, name: 'Shadowbind', type: 'active',
        effect: 'stun', value: 1, manaCost: 28, damage: 0, cooldown: 5, lastUsedRound: 0 }],
} as Hero;

it('renders active effects separately from the hero ability fallback', () => {
    const effect = { name: 'Empowered', type: 'damage', value: 15, remainingDuration: 2,
        description: '15% more damage', positive: true } as ActiveEffect;
    const { rerender } = render(<HeroPanel hero={hero} username="alice" effects={[effect]} activeEvent={null} />);
    expect(screen.getByRole('heading', { name: 'Active effects' })).toBeInTheDocument();
    expect(screen.getByText('Empowered · 2')).toHaveAttribute('title', '15% more damage');

    rerender(<HeroPanel hero={hero} username="alice" effects={[]} activeEvent={null} />);
    expect(screen.getByRole('heading', { name: 'Hero abilities' })).toBeInTheDocument();
    expect(screen.getByText('Shadowbind')).toBeInTheDocument();
});

it('describes the current snapshot and separates capacity changes from spent health', async () => {
    const shield = { name: 'Shield', type: 'shield', value: 16, remainingDuration: 0,
        description: 'Absorbs incoming damage', positive: true };
    const panel = (hp: number, effects: ActiveEffect[]) => <HeroPanel
        hero={{ ...hero, baseMaxHp: 160, hp }} username="alice" effects={effects} activeEvent={null} />;
    const { rerender } = render(panel(123, [shield]));
    const trigger = screen.getByRole('button', { name: 'Vesper HP details' });
    fireEvent.focus(trigger);
    const tip = await screen.findByRole('tooltip');
    expect(trigger).toHaveAttribute('aria-describedby', tip.id);
    expect(tip).toHaveTextContent('Remaining: 123 / 180');
    expect(tip).toHaveTextContent('Change+20');
    expect(tip).toHaveTextContent('Shield · 16');
    rerender(panel(100, []));
    expect(tip).toHaveTextContent('Remaining: 100 / 180');
    expect(tip).not.toHaveTextContent('Shield');
    fireEvent.keyUp(document, { key: 'Escape', keyCode: 27 });
    expect(screen.queryByRole('tooltip')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Vesper Defense details' }));
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Base17Current17Change0');
    fireEvent.click(document.body);
    expect(screen.queryByRole('tooltip')).toBeNull();
});

const socket = vi.hoisted(() => ({
    connect: () => {},
    subscriptions: new Map<string, (message: { body: string }) => void>(),
}));

vi.mock('@stomp/stompjs', () => ({
    Client: class {
        constructor(config: { onConnect: () => void }) { socket.connect = config.onConnect; }
        activate() { socket.connect(); }
        deactivate() {}
        publish() {}
        subscribe(topic: string, callback: (message: { body: string }) => void) {
            socket.subscriptions.set(topic, callback);
        }
    },
}));
vi.mock('../../auth/token', () => ({ getStoredToken: () => 'token', getTokenUsername: () => 'alice' }));
vi.mock('../../services/GameService', () => ({ getDuelState: vi.fn(), chooseCard: vi.fn() }));

it('keeps both rendered portraits through self-target events, the next hand, reconnect and game over', async () => {
    const opponent = { ...hero, name: 'Elowen', imageUrl: 'heroes/elowen.png' };
    const state: DuelState = { gameId: 'match', phase: 'CARD_SELECTION', roundNumber: 1, playerHero: hero,
        opponentHero: opponent, players: [{ username: 'bob', hp: 5 }, { username: 'alice', hp: 5 }],
        cards: [], selectedCardId: null, result: null, gameOver: false, combatHistory: [] };
    vi.mocked(getDuelState).mockResolvedValue(state);
    const send = (topic: string, body: unknown) => act(() => {
        const callback = socket.subscriptions.get('/topic/' + topic);
        if (!callback) throw new Error('Missing subscription for ' + topic);
        callback({ body: typeof body === 'string' ? body : JSON.stringify(body) });
    });
    const portraits = () => {
        const images = screen.getAllByRole('img');
        expect(images.map(img => img.getAttribute('src'))).toEqual([
            '/assets/images/' + hero.imageUrl, '/assets/images/' + opponent.imageUrl,
        ]);
        return images.map(img => within(img.closest('section')!));
    };
    // JSDOM has no scrolling layout for the combat journal.
    const scroll = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollTo');
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', { configurable: true, value: vi.fn() });
    try {
        render(<MemoryRouter initialEntries={['/duel/match']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <Routes><Route path="/duel/:gameId" element={<DuelStage />} /></Routes>
        </MemoryRouter>);
        await screen.findByText('You · alice');
        portraits();
        const shield: CombatEvent = { id: '1-1', sequence: 1, combatRound: 1, type: 'SHIELD', actor: 'alice',
            target: 'alice', amount: 5, effect: 'Ward', description: '', actorState: hero, targetState: hero,
            actorEffects: [], targetEffects: [{ name: 'Ward', type: 'shield', value: 5, remainingDuration: 1,
                description: 'Shield', positive: true }] };
        const heal = { ...shield, id: '1-2', sequence: 2, type: 'HEAL', actor: 'bob', target: 'bob',
            actorState: opponent, targetState: { ...opponent, hp: 99 }, targetEffects: [] };
        const progress = (event: CombatEvent) => send('duel-progress/match', {
            user1: 'bob', user2: 'alice', hero1: event.actorState, hero2: event.targetState, events: [event],
        });
        progress(shield);
        portraits();
        progress(heal);
        progress(heal);
        const [left, right] = portraits();
        expect(left.getByText('Ward · 1')).toBeInTheDocument();
        expect(right.getByRole('progressbar', { name: 'Elowen HP' })).toHaveAttribute('aria-valuenow', '99');
        expect(right.getByText('+5 HP')).toBeInTheDocument();
        progress({ ...shield, id: '1-3', type: 'REVIVE', target: 'bob', targetState: opponent });
        expect(left.getByText('+5 HP')).toBeInTheDocument();
        expect(right.queryByText('+5 HP')).toBeNull();
        portraits();
        send('cards/match/alice', []);
        portraits();
        expect(left.queryByText('Ward · 1')).toBeNull();
        vi.mocked(getDuelState).mockResolvedValue({ ...state, roundNumber: 2, phase: 'COUNTDOWN' });
        await act(async () => socket.connect());
        await screen.findByRole('heading', { name: 'Prepare' });
        portraits();
        send('game-over/match', 'Match finished');
        expect(screen.getByRole('heading', { name: 'Match complete' })).toBeInTheDocument();
        portraits();
    } finally {
        if (scroll) Object.defineProperty(HTMLElement.prototype, 'scrollTo', scroll);
        else Reflect.deleteProperty(HTMLElement.prototype, 'scrollTo');
    }
});
