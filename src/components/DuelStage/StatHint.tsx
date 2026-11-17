import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import Overlay from 'react-bootstrap/Overlay';
import type { ActiveEffect } from '../Interfaces';
import styles from './DuelStage.module.css';

const hints = {
    HP: { text: 'Health remaining in this duel. Reaching zero can defeat the hero.', effects: ['shield', 'heal', 'revive'] },
    Mana: { text: 'Available mana pays for active skills and cards with a mana cost.', effects: [] },
    Attack: { text: 'Combines with Damage to determine the strength of a basic attack.', effects: ['damageIncrease', 'armorPierce'] },
    Defense: { text: 'Reduces incoming basic attack damage after the attacker’s armor pierce.', effects: [] },
    Damage: { text: 'Adds to Attack before the server applies damage modifiers and opposing defense.', effects: ['damageIncrease', 'armorPierce'] },
    Speed: { text: 'Higher speed acts earlier in a combat round. Stagger can skip an action.', effects: ['stun'] },
} satisfies Record<string, { text: string; effects: string[] }>;

type StatName = keyof typeof hints;
interface StatHintProps {
    name: StatName;
    heroName: string;
    current: number;
    base: number;
    remaining?: number;
    effects: ActiveEffect[];
    children: ReactNode;
    meter?: ReactNode;
}

export default function StatHint({ name, heroName, current, base, remaining, effects, children, meter }: StatHintProps) {
    const [open, setOpen] = useState(false);
    const trigger = useRef<HTMLButtonElement>(null);
    const closeTimer = useRef<number>();
    const id = useId();
    const delta = current - base;
    const effectTypes: string[] = hints[name].effects;
    const related = effects.filter(effect => effectTypes.includes(effect.type));

    const show = () => { window.clearTimeout(closeTimer.current); setOpen(true); };
    const leave = () => { closeTimer.current = window.setTimeout(() => setOpen(false), 120); };
    useEffect(() => () => window.clearTimeout(closeTimer.current), []);

    return <div className={meter ? styles.vitalGroup : styles.statGroup}
        onPointerEnter={event => { if (event.pointerType === 'mouse') show(); }}
        onPointerLeave={event => { if (event.pointerType === 'mouse') leave(); }}>
        <button ref={trigger} type="button" className={meter ? styles.vitalHeader : styles.statItem}
            aria-label={`${heroName} ${name} details`} aria-describedby={open ? id : undefined}
            onFocus={show} onClick={show} onBlur={() => setOpen(false)}>{children}</button>
        {meter}
        {open && <Overlay show target={trigger.current} placement="top" flip containerPadding={8}
            offset={[0, 5]} transition={false} rootClose onHide={event => {
                if (event.type === 'keyup' || !trigger.current?.contains(event.target as Node)) setOpen(false);
            }}>
            {({ ref, style }) => <div ref={ref} style={style} id={id} role="tooltip" className={styles.statHint}
                onPointerEnter={() => window.clearTimeout(closeTimer.current)} onPointerLeave={leave}>
                <strong>{heroName} · {name}</strong>
                <p>{hints[name].text}</p>
                {remaining !== undefined && <p>Remaining: {remaining} / {current}</p>}
                <dl>
                    <div><dt>{meter ? 'Base max' : 'Base'}</dt><dd>{base ?? '—'}</dd></div>
                    <div><dt>{meter ? 'Current max' : 'Current'}</dt><dd>{current}</dd></div>
                    <div><dt>Change</dt><dd>{Number.isFinite(delta) ? `${delta > 0 ? '+' : ''}${delta}` : '—'}</dd></div>
                </dl>
                {related.map(effect => <p className={styles.hintEffect} key={effect.type}>
                    {effect.name} · {effect.value}{effect.type === 'damageIncrease' ? '%' : ''} — {effect.description}
                </p>)}
            </div>}
        </Overlay>}
    </div>;
}
