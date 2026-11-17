import { Link } from 'react-router-dom';
import Brand from '../Brand/Brand';
import styles from './Navbar.module.css';

export default function Navbar({ username }: { username?: string | null }) {
    return <nav className={styles.navbar} aria-label="Main navigation">
        <Link to="/home" className={styles.brandLink} aria-label="GameCards home"><Brand compact /></Link>
        <div className={styles.account}>
            {username && <span className={styles.username} title={username}>{username}</span>}
            <Link to="/account" className={styles.navLink}>Account</Link>
        </div>
    </nav>;
}
