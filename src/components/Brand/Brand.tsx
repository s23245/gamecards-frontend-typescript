import styles from './Brand.module.css';

export default function Brand({ compact = false }: { compact?: boolean }) {
    if (compact) return <img className={styles.banner} src="/assets/images/gothic/gamecards-logo-banner.png"
        width="2172" height="724" alt="" />;

    return <img className={styles.crest} src="/assets/images/gothic/gamecards-crest.webp"
        width="1448" height="1086" alt="GameCards" />;
}
