import { FaBolt, FaHeart, FaShieldAlt, FaMagic, FaArrowUp, FaArrowDown, FaLayerGroup, FaFlagCheckered } from 'react-icons/fa';
import type { CombatKind } from '../DuelStage/combatPresentation';

const icons = {
    damage: FaBolt, healing: FaHeart, revive: FaHeart, block: FaShieldAlt,
    mana: FaMagic, buff: FaArrowUp, debuff: FaArrowDown, card: FaLayerGroup,
    result: FaFlagCheckered,
};

export default function EventIcon({ kind }: { kind: CombatKind }) {
    const Icon = icons[kind];
    return <Icon aria-hidden="true" focusable="false" />;
}
