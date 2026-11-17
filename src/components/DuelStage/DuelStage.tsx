import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Client, type IMessage } from '@stomp/stompjs';
import { useNavigate, useParams } from 'react-router-dom';
import { FaBolt, FaCheckCircle, FaCrosshairs, FaFire, FaGem, FaHeart, FaMoon, FaSun, FaWind, FaHistory, FaLayerGroup, FaLock, FaMagic, FaShieldAlt, FaTachometerAlt } from 'react-icons/fa';
import Navbar from '../Navbar/Navbar';
import StatHint from './StatHint';
import EventIcon from '../RPGFrame/EventIcon';
import styles from './DuelStage.module.css';
import type { ActiveEffect, Card, CombatEvent, DuelState, DuelUpdate, Hero, HeroUpdate, PlayerStatus } from '../Interfaces';
import { chooseCard, getDuelState } from '../../services/GameService';
import { getErrorMessage } from '../../api/client';
import { getStoredToken, getTokenUsername } from '../../auth/token';
import { WS_BASE_URL } from '../../config/environment';
import { matchRoundFromEvent, nextMatchRound, phaseToStage, type Stage } from './duelState';
import { cardEffects, isCardSelected, mergeCombatEvents, previewStats } from './cardPreview';
import { perspectiveFromUpdate, perspectiveFromState, playersFromPerspective } from './duelPerspective';
import { groupCombatEvents, presentCombatEvent } from './combatPresentation';

const imageUrl = (name?: string) => `/assets/images/${name || 'background/card_back1.png'}`;
const percent = (current: number, maximum: number) => maximum > 0 ? Math.max(0, Math.min(100, current / maximum * 100)) : 0;
const elementIcons: Record<string, typeof FaFire> = {
    FIRE: FaFire, EARTH: FaGem, AIR: FaWind, DARK: FaMoon, LIGHT: FaSun,
};

interface HeroPanelProps {
    hero: Hero;
    username: string;
    effects: ActiveEffect[];
    activeEvent: CombatEvent | null;
    opponent?: boolean;
}

export const HeroPanel = ({ hero, username, effects, activeEvent, opponent = false }: HeroPanelProps) => {
    // REVIVE restores its actor. The other participant is still named as target in the event.
    const recipient = activeEvent?.type === 'REVIVE' ? activeEvent.actor : activeEvent?.target;
    const targeted = recipient === username;
    const acting = activeEvent?.actor === username;
    const damage = activeEvent && targeted && !acting && ['ATTACK', 'SKILL', 'BUFF'].includes(activeEvent.type) ? activeEvent.amount : 0;
    const healing = activeEvent && targeted && ['HEAL', 'REVIVE'].includes(activeEvent.type) ? activeEvent.amount : 0;
    const ElementIcon = elementIcons[hero.mainElement] || FaMagic;
    const stats = [
        { label: 'Attack', value: hero.attack, base: hero.baseAttack, icon: <FaCrosshairs /> },
        { label: 'Defense', value: hero.defense, base: hero.baseDefense, icon: <FaShieldAlt /> },
        { label: 'Damage', value: hero.attackDamage, base: hero.baseAttackDamage, icon: <FaBolt /> },
        { label: 'Speed', value: hero.attackSpeed, base: hero.baseAttackSpeed, icon: <FaTachometerAlt /> },
    ] as const;
    const visibleEffects = effects.length > 0 ? effects : hero.skills.map((skill) => ({
        name: skill.name, type: skill.effect, value: skill.value, remainingDuration: 0,
        description: `${skill.type} · ${skill.effect.replace('_', ' ')} ${skill.value}`, positive: true,
    }));

    return <section className={`${styles.heroPanel} ${opponent ? styles.opponentPanel : ''} ${targeted ? styles.hit : ''} ${acting ? styles.acting : ''}`}>
        <div className={styles.heroIdentity}>
            <div><span className={styles.playerLabel}>{opponent ? 'Opponent' : 'You'} · {username}</span>
                <h2 className={styles.heroName}>{hero.name}</h2><p>{hero.role}</p></div>
        </div>
        <div className={styles.heroVisual}>
            <span className={`${styles.element} ${styles[hero.mainElement.toLowerCase()] || ''}`} title={`Element: ${hero.mainElement}`}>
                <ElementIcon aria-hidden="true" />{hero.mainElement}
            </span>
            <img src={imageUrl(hero.imageUrl)} alt={hero.name} />
            {damage ? <span className={`${styles.floatingValue} ${styles.damageValue}`}>-{damage} HP</span> : null}
            {healing ? <span className={`${styles.floatingValue} ${styles.healValue}`}>+{healing} HP</span> : null}
        </div>
        <div className={styles.vitals}>
            <StatHint name="HP" heroName={hero.name} current={hero.maxHp} base={hero.baseMaxHp} remaining={hero.hp}
                effects={effects} meter={<div className={styles.healthTrack} role="progressbar" aria-label={`${hero.name} HP`}
                    aria-valuenow={hero.hp} aria-valuemin={0} aria-valuemax={hero.maxHp}>
                    <div className={styles.healthFill} style={{ width: `${percent(hero.hp, hero.maxHp)}%` }} /></div>}>
                <span><FaHeart /> HP</span><strong>{hero.hp} / {hero.maxHp}</strong>
            </StatHint>
            <StatHint name="Mana" heroName={hero.name} current={hero.maxMana} base={hero.baseMaxMana} remaining={hero.mana}
                effects={effects} meter={<div className={styles.manaTrack} role="progressbar" aria-label={`${hero.name} Mana`}
                    aria-valuenow={hero.mana} aria-valuemin={0} aria-valuemax={hero.maxMana}>
                    <div className={styles.manaFill} style={{ width: `${percent(hero.mana, hero.maxMana)}%` }} /></div>}>
                <span><FaMagic /> Mana</span><strong>{hero.mana} / {hero.maxMana}</strong>
            </StatHint>
        </div>
        <div className={styles.statGrid}>{stats.map((stat) => {
            const delta = stat.value - stat.base;
            return <StatHint key={stat.label} name={stat.label} heroName={hero.name}
                current={stat.value} base={stat.base} effects={effects}>
                <span>{stat.icon}{stat.label}</span><strong>{stat.value}</strong>
                {Number.isFinite(delta) && delta !== 0 && <small className={delta > 0 ? styles.positive : styles.negative}>Base {stat.base} · {delta > 0 ? '+' : ''}{delta}</small>}
            </StatHint>;
        })}</div>
        <div className={styles.effects}><h3>{effects.length ? 'Active effects' : 'Hero abilities'}</h3>
            {visibleEffects.length ? visibleEffects.map((effect, index) => <span key={`${effect.name}-${index}`}
                className={effect.positive ? styles.effectPositive : styles.effectNegative} title={effect.description}>
                {effect.name}{effect.remainingDuration > 0 ? ` · ${effect.remainingDuration}` : ''}
            </span>) : <span className={styles.noEffects}>None</span>}
        </div>
    </section>;
};

const DuelStage = () => {
    const { gameId } = useParams<{ gameId: string }>();
    const navigate = useNavigate();
    const [playerHero, setPlayerHero] = useState<Hero | null>(null);
    const [opponentHero, setOpponentHero] = useState<Hero | null>(null);
    const [cards, setCards] = useState<Card[]>([]);
    const [selectedCard, setSelectedCard] = useState<Card | null>(null);
    const [players, setPlayers] = useState<PlayerStatus[]>([]);
    const [matchRound, setMatchRound] = useState(0);
    const [stage, setStage] = useState<Stage>('loading');
    const [countdown, setCountdown] = useState(3);
    const [combatHistory, setCombatHistory] = useState<CombatEvent[]>([]);
    const [activeEvent, setActiveEvent] = useState<CombatEvent | null>(null);
    const [playerEffects, setPlayerEffects] = useState<ActiveEffect[]>([]);
    const [opponentEffects, setOpponentEffects] = useState<ActiveEffect[]>([]);
    const [result, setResult] = useState('');
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const countdownTimer = useRef<number | undefined>(undefined);
    const gameOver = useRef(false);
    const seenEvents = useRef(new Set<string>());
    const activeTimelineEvent = useRef<HTMLDivElement | null>(null);
    const timelineList = useRef<HTMLDivElement | null>(null);
    const username = useMemo(() => {
        const token = getStoredToken();
        return token ? getTokenUsername(token) : null;
    }, []);
    const participants = useMemo(() => playersFromPerspective(players, username), [players, username]);
    const historyGroups = useMemo(() => groupCombatEvents(combatHistory), [combatHistory]);
    const presentedActiveEvent = useMemo(() => activeEvent ? presentCombatEvent(activeEvent) : null, [activeEvent]);

    useEffect(() => {
        const eventElement = activeTimelineEvent.current;
        const listElement = timelineList.current;
        if (!eventElement || !listElement) return;
        const eventBounds = eventElement.getBoundingClientRect();
        const listBounds = listElement.getBoundingClientRect();
        listElement.scrollTo({
            top: listElement.scrollTop + eventBounds.top - listBounds.top
                - listElement.clientHeight / 2 + eventBounds.height / 2,
            behavior: 'smooth',
        });
    }, [activeEvent]);

    const applyState = useCallback((state: DuelState) => {
        setError('');
        gameOver.current = state.gameOver;
        const perspective = perspectiveFromState(state);
        setPlayerHero(perspective.playerHero);
        setOpponentHero(perspective.opponentHero);
        setPlayerEffects(perspective.playerEffects);
        setOpponentEffects(perspective.opponentEffects);
        setCards(state.cards || []);
        setPlayers(state.players || []);
        setMatchRound(state.roundNumber);
        setSelectedCard(state.cards?.find((card) => card.id === state.selectedCardId) || null);
        const history = state.combatHistory || [];
        seenEvents.current = new Set(history.map((event) => event.id));
        setCombatHistory(history);
        setActiveEvent(null);
        if (state.result) setResult(state.result);
        setStage(phaseToStage(state));
    }, []);

    const recover = useCallback(async () => {
        if (!gameId) throw new Error('The duel URL is missing a game id.');
        applyState(await getDuelState(gameId));
    }, [applyState, gameId]);

    const beginCountdown = useCallback((seconds: number) => {
        if (countdownTimer.current) window.clearInterval(countdownTimer.current);
        setCountdown(seconds);
        setStage('countdown');
        countdownTimer.current = window.setInterval(() => {
            setCountdown((current) => {
                if (current <= 1) {
                    if (countdownTimer.current) window.clearInterval(countdownTimer.current);
                    return 0;
                }
                return current - 1;
            });
        }, 1000);
    }, []);

    useEffect(() => {
        const token = getStoredToken();
        if (!token || !username || !gameId) {
            setError('This duel cannot be opened without a valid session and game id.');
            setStage('error');
            return;
        }
        let active = true;
        void recover().catch((requestError) => {
            if (active) {
                setError(getErrorMessage(requestError, 'Unable to recover the current duel state.'));
                setStage('error');
            }
        });

        const parse = <T,>(message: IMessage): T => JSON.parse(message.body) as T;
        const client = new Client({
            brokerURL: `${WS_BASE_URL.replace(/^http/, 'ws')}/ws/websocket`,
            connectHeaders: { Authorization: `Bearer ${token}` },
            debug: import.meta.env.DEV ? (message) => console.debug(`[STOMP] ${message}`) : () => undefined,
            reconnectDelay: 3000, heartbeatIncoming: 10000, heartbeatOutgoing: 10000,
            onConnect: () => {
                if (!active) return;
                client.subscribe(`/topic/hero-stats/${gameId}/${username}`, (message) => {
                    if (gameOver.current) return;
                    setPlayerHero(parse<HeroUpdate>(message).hero);
                });
                client.subscribe(`/topic/cards/${gameId}/${username}`, (message) => {
                    if (gameOver.current) return;
                    setCards(parse<Card[]>(message)); setError(''); setSelectedCard(null); setSubmitting(false);
                    setMatchRound(nextMatchRound);
                    setActiveEvent(null); setPlayerEffects([]); setOpponentEffects([]); setStage('base');
                });
                client.subscribe(`/topic/countdown/${gameId}`, (message) => beginCountdown(Number.parseInt(message.body, 10) || 3));
                client.subscribe(`/topic/duel-progress/${gameId}`, (message) => {
                    if (gameOver.current) return;
                    const update = parse<DuelUpdate>(message);
                    const fresh = (update.events || []).filter((event) => !seenEvents.current.has(event.id));
                    fresh.forEach((event) => seenEvents.current.add(event.id));
                    if (!fresh.length) return;
                    const event = fresh[fresh.length - 1];
                    setMatchRound((current) => matchRoundFromEvent(current, event.id));
                    setCombatHistory((history) => mergeCombatEvents(history, fresh));
                    setActiveEvent(event);
                    const perspective = perspectiveFromUpdate(update, fresh, username);
                    if (perspective?.player) {
                        setPlayerHero(perspective.player.hero);
                        setPlayerEffects(perspective.player.effects);
                    }
                    if (perspective?.opponent) {
                        setOpponentHero(perspective.opponent.hero);
                        setOpponentEffects(perspective.opponent.effects);
                    }
                    setStage('duel');
                });
                client.subscribe(`/topic/duel-result/${gameId}`, (message) => {
                    if (gameOver.current) return;
                    setResult(message.body); setStage('post-duel');
                });
                client.subscribe(`/topic/game-over/${gameId}`, (message) => {
                    gameOver.current = true;
                    if (countdownTimer.current) window.clearInterval(countdownTimer.current);
                    setResult(message.body); setStage('game-over');
                });
                client.subscribe(`/topic/players-status/${gameId}`, (message) => setPlayers(parse<PlayerStatus[]>(message)));
                client.subscribe(`/topic/game-error/${gameId}`, (message) => { setError(message.body); setStage('error'); });
                void recover().then(() => {
                    if (active) client.publish({ destination: '/app/player-ready', body: JSON.stringify({ gameId }) });
                }).catch((requestError) => {
                    setError(getErrorMessage(requestError, 'Unable to synchronize the duel.')); setStage('error');
                });
            },
            onWebSocketClose: () => { if (active && !gameOver.current) setStage('reconnecting'); },
            onWebSocketError: (event) => { if (import.meta.env.DEV) console.error('WebSocket transport error', event); },
            onStompError: (frame) => { if (active) { setError(frame.headers.message || 'The server rejected the game connection.'); setStage('error'); } },
        });
        client.activate();
        return () => {
            active = false;
            if (countdownTimer.current) window.clearInterval(countdownTimer.current);
            void client.deactivate();
        };
    }, [beginCountdown, gameId, recover, username]);

    const submitCard = async () => {
        if (!gameId || !selectedCard || submitting || stage !== 'base') return;
        setSubmitting(true); setError('');
        try {
            await chooseCard(gameId, selectedCard.id);
            setStage('waiting');
        } catch (requestError) {
            setError(getErrorMessage(requestError, 'Failed to submit this card.')); setSubmitting(false);
        }
    };

    const preview = stage === 'base' && playerHero && selectedCard ? previewStats(playerHero, selectedCard) : [];
    const effects = selectedCard ? cardEffects(selectedCard) : [];
    return <div className={styles.duelContainer}>
        <Navbar username={username} />
        <main className={styles.duelContent}>
            <header className={styles.matchHeader}>
                <div><span>Match round</span><strong>{matchRound || 'Preparing'}</strong></div>
                <div className={styles.lifeBoard}>{participants.ordered.map((player) => <div key={player.username}>
                    <span>{player.username === username ? 'You' : player.username}</span>
                    <div aria-label={`${player.hp} lives remaining`}>{Array.from({ length: 5 }, (_, index) =>
                        <FaHeart key={index} className={index < player.hp ? styles.lifeActive : styles.lifeLost} />)}</div>
                </div>)}</div>
                <div className={styles.connectionState}><span className={styles.connectionDot} /> Live duel</div>
            </header>

            {error && <p role="alert" className={styles.errorBanner}>{error}</p>}

            <div className={styles.arena}>
                {playerHero && <HeroPanel hero={playerHero} username={username || 'Player'} effects={playerEffects} activeEvent={activeEvent} />}
                <section className={styles.centerStage}>
                    {stage === 'base' && <div className={styles.selectionStage}>
                        <header className={styles.handHeader}>
                            <h1>Choose a Card</h1><span><FaLayerGroup aria-hidden="true" />{cards.length} available</span>
                        </header>
                        <div className={styles.cardSelection}>{cards.map((card) => {
                            const selected = isCardSelected(selectedCard, card);
                            return <button type="button" key={card.id} aria-pressed={selected}
                                data-state={selected ? 'selected' : submitting ? 'disabled' : 'available'}
                                className={`${styles.offeredCard} ${styles[card.rarity.toLowerCase()] || ''} ${selected ? styles.selectedCard : styles.availableCard}`}
                                onClick={() => setSelectedCard(card)} disabled={submitting}>
                                <div className={styles.cardArt}><img src={imageUrl(card.imageUrl)} alt="" />
                                    <span className={styles.cardState}>{selected ? 'Selected' : 'Available'}</span>
                                    <span className={styles.rarity}>{card.rarity}</span></div>
                                <div className={styles.cardInfo}><span className={styles.category}>{card.category}</span><h2 className={styles.cardTitle}>{card.name}</h2>
                                    <p>{card.description}</p><div className={styles.cardEffectList}>{cardEffects(card).slice(0, 3).map((effect) =>
                                        <span key={effect.key} className={styles[effect.tone]} title={effect.description}>{effect.label} <strong>{effect.value}</strong></span>)}</div>
                                </div>
                                {selected && <span className={styles.selectedMark}><FaCheckCircle /> Selected</span>}
                            </button>;
                        })}</div>
                        <div className={styles.confirmRow}>
                            <div className={styles.selectionSummary}>{selectedCard
                                ? <><span>Ready to submit</span><strong>{selectedCard.name}</strong></>
                                : <><span>No card selected</span><strong>Choose a card to inspect it</strong></>}</div>
                            <button onClick={() => void submitCard()} disabled={!selectedCard || submitting}
                                className={styles.submitButton}>{submitting ? <><FaLock /> Locking…</>
                                    : <><FaCheckCircle /> {selectedCard ? `Confirm ${selectedCard.name}` : 'Confirm card'}</>}</button>
                        </div>
                    </div>}

                    {stage !== 'base' && <div className={styles.combatFocus}>
                        {stage === 'loading' && <><span className={styles.spinner} /><h1>Recovering duel</h1></>}
                        {stage === 'reconnecting' && <><span className={styles.spinner} /><h1>Reconnecting</h1><p>Your authoritative state is being restored.</p></>}
                        {stage === 'waiting' && <><FaLock className={styles.focusIcon} /><h1>Hand locked</h1><p>Waiting for the opponent.</p>
                            {selectedCard && <div className={styles.lockedCard}><span>Submitted</span><strong>{selectedCard.name}</strong>
                                <div>{cardEffects(selectedCard).slice(0, 3).map((effect) => <small key={effect.key}>{effect.label} {effect.value}</small>)}</div></div>}</>}
                        {stage === 'countdown' && <><span className={styles.countdown}>{countdown}</span><h1>Prepare</h1></>}
                        {stage === 'duel' && activeEvent && presentedActiveEvent && <div className={`${styles.eventCallout} ${styles[presentedActiveEvent.kind]}`}>
                            <span><EventIcon kind={presentedActiveEvent.kind} />Round {matchRound} · Action {activeEvent.combatRound || 'Card'}</span><h1>{presentedActiveEvent.title}</h1>
                            <p>{presentedActiveEvent.detail}</p>{presentedActiveEvent.amount && <strong>{presentedActiveEvent.amount}</strong>}</div>}
                        {stage === 'post-duel' && <><FaCheckCircle className={styles.focusIcon} /><h1>{result}</h1><p>Preparing the next hand.</p></>}
                        {stage === 'game-over' && <><h1>Match complete</h1><p>{result || 'Game Over'}</p>
                            <button onClick={() => navigate('/home', { replace: true })} className={styles.submitButton}>Return to lobby</button></>}
                        {stage === 'error' && <><h1>Duel paused</h1><p>Retry after the connection is available.</p>
                            <button className={styles.submitButton} onClick={() => { setStage('loading'); void recover().catch((requestError) => {
                                setError(getErrorMessage(requestError, 'Unable to synchronize the duel.')); setStage('error'); }); }}>Retry</button></>}
                    </div>}
                </section>
                {opponentHero && <HeroPanel hero={opponentHero} username={participants.opponent?.username || 'Opponent'}
                    effects={opponentEffects} activeEvent={activeEvent} opponent />}
            </div>

            <div className={styles.lowerDeck}>
                <aside className={styles.previewPanel}>
                    <div className={styles.panelTitle}><FaMagic /><div><span>Card preview</span><h2>{selectedCard?.name || 'Select a card'}</h2></div></div>
                    {!selectedCard && <p className={styles.emptyState}>Card details and stat changes appear here.</p>}
                    {selectedCard && <><div className={styles.effectDetailList}>{effects.map((effect) => <div key={effect.key} title={effect.description}>
                        <span>{effect.label}<small>{effect.description}</small></span><strong className={styles[effect.tone]}>{effect.value}</strong></div>)}</div>
                        {preview.length > 0 && <div className={styles.comparison}><span>Current → after card</span>{preview.map((row) =>
                            <div key={row.key}><span>{row.label}</span><strong>{row.current} → {row.after}
                                <small className={row.delta > 0 ? styles.positive : styles.negative}> {row.delta > 0 ? '+' : ''}{row.delta}</small></strong></div>)}</div>}
                    </>}
                </aside>
                <aside className={styles.timeline}>
                    <div className={styles.panelTitle}><FaHistory /><div><span>Round timeline</span><h2>Combat history</h2></div></div>
                    <div className={styles.timelineList} ref={timelineList}>{historyGroups.length ? historyGroups.map((group) =>
                        <details key={group.round} className={styles.timelineRound} open={group.round === matchRound}>
                            <summary><span>Round {group.round}</span><small>{group.events.length} events</small></summary>
                            <div>{group.events.map((event) => {
                                const presentation = presentCombatEvent(event);
                                const active = activeEvent?.id === event.id;
                                return <div key={event.id} ref={active ? activeTimelineEvent : undefined}
                                    className={`${styles.timelineEvent} ${styles[presentation.kind]} ${active ? styles.timelineEventActive : ''}`}>
                                    <span><EventIcon kind={presentation.kind} />{event.combatRound ? `Action ${event.combatRound}` : 'Card phase'}</span>
                                    <div><strong>{presentation.title}</strong><p>{presentation.detail}</p></div>
                                    {presentation.amount && <b>{presentation.amount}</b>}
                                </div>;
                            })}</div>
                        </details>) : <p className={styles.emptyState}>Combat actions will appear here without replaying after reconnect.</p>}</div>
                </aside>
            </div>
        </main>
    </div>;
};

export default DuelStage;
