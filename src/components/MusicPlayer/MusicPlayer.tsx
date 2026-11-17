import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { FaMusic, FaTimes, FaPause, FaPlay, FaRedoAlt, FaVolumeDown, FaVolumeMute, FaVolumeUp } from 'react-icons/fa';
import styles from './MusicPlayer.module.css';

const VOLUME_KEY = 'gamecards.audio.volume';
const MUTED_KEY = 'gamecards.audio.muted';
const LOOP_KEY = 'gamecards.audio.loop';

const readVolume = () => {
    const value = Number.parseFloat(localStorage.getItem(VOLUME_KEY) || '0.65');
    return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0.65;
};

const readBoolean = (key: string, fallback: boolean) => {
    const value = localStorage.getItem(key);
    return value == null ? fallback : value === 'true';
};

const formatTime = (seconds: number) => {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
    const minutes = Math.floor(seconds / 60);
    return `${minutes}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`;
};

const MusicPlayer = () => {
    const audioRef = useRef<HTMLAudioElement>(null);
    const playerRef = useRef<HTMLDivElement>(null);
    const toggleRef = useRef<HTMLButtonElement>(null);
    const playingRef = useRef(false);
    const location = useLocation();
    const [isPlaying, setIsPlaying] = useState(false);
    const [isMuted, setIsMuted] = useState(() => readBoolean(MUTED_KEY, false));
    const [volume, setVolume] = useState(readVolume);
    const [loop, setLoop] = useState(() => readBoolean(LOOP_KEY, true));
    const [expanded, setExpanded] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [playbackBlocked, setPlaybackBlocked] = useState(false);

    const track = useMemo(() => location.pathname.startsWith('/duel')
        ? { name: 'Critical Moment', src: '/assets/music/critical_moment_music.mp3' }
        : { name: 'Wandering Grounds', src: '/assets/music/background_music2.0.mp3' }, [location.pathname]);

    const requestPlay = useCallback(async () => {
        if (!audioRef.current) return;
        playingRef.current = true;
        try {
            await audioRef.current.play();
            setIsPlaying(true);
            setPlaybackBlocked(false);
        } catch {
            playingRef.current = false;
            setIsPlaying(false);
            setPlaybackBlocked(true);
        }
    }, []);

    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;
        audio.volume = volume;
        audio.muted = isMuted;
        audio.loop = loop;
        localStorage.setItem(VOLUME_KEY, volume.toString());
        localStorage.setItem(MUTED_KEY, isMuted.toString());
        localStorage.setItem(LOOP_KEY, loop.toString());
    }, [isMuted, loop, volume]);

    useEffect(() => {
        playingRef.current = isPlaying;
    }, [isPlaying]);

    useEffect(() => {
        setCurrentTime(0);
        setDuration(0);
        if (playingRef.current) void requestPlay();
    }, [requestPlay, track.src]);

    const togglePlayback = () => {
        if (isPlaying) {
            audioRef.current?.pause();
            playingRef.current = false;
            setIsPlaying(false);
            return;
        }
        void requestPlay();
    };

    const toggleMuted = () => setIsMuted((current) => !current);
    useEffect(() => {
        if (!expanded) return;
        const dismissOutside = (event: PointerEvent) => {
            if (event.target instanceof Node && !playerRef.current?.contains(event.target)) setExpanded(false);
        };
        const dismissEscape = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            setExpanded(false);
            if (playerRef.current?.contains(document.activeElement)) toggleRef.current?.focus();
        };
        document.addEventListener('pointerdown', dismissOutside);
        document.addEventListener('keydown', dismissEscape);
        return () => {
            document.removeEventListener('pointerdown', dismissOutside);
            document.removeEventListener('keydown', dismissEscape);
        };
    }, [expanded]);

    return <div ref={playerRef} className={`${styles.musicPlayer} ${location.pathname.startsWith('/duel/') ? styles.duelPlayer : ''} ${expanded ? styles.expanded : ''}`}>
        <audio ref={audioRef} src={track.src} loop={loop}
            onLoadedMetadata={(event) => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
            onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
            onPlay={() => { playingRef.current = true; setIsPlaying(true); }} />

        <button ref={toggleRef} className={styles.toggle} type="button" onClick={() => setExpanded(open => !open)}
            aria-controls={expanded ? 'music-controls' : undefined} aria-expanded={expanded}
            aria-label={expanded ? 'Close audio controls' : 'Open audio controls'} title="Soundtrack">
            {expanded ? <FaTimes aria-hidden="true" /> : <FaMusic aria-hidden="true" />}
        </button>
        {expanded && <section id="music-controls" className={styles.audioPanel} aria-label="Game audio controls">
            <header><span>Soundtrack</span><h2>{track.name}</h2></header>

            <div className={styles.transportControls}>
                <button type="button" onClick={togglePlayback} aria-label={isPlaying ? 'Pause music' : 'Play music'}>
                    {isPlaying ? <FaPause /> : <FaPlay />}
                </button>
                <button type="button" onClick={toggleMuted} aria-label={isMuted ? 'Unmute music' : 'Mute music'}>
                    {isMuted ? <FaVolumeMute /> : volume < 0.5 ? <FaVolumeDown /> : <FaVolumeUp />}
                </button>
                <button type="button" onClick={() => setLoop((current) => !current)} aria-pressed={loop} aria-label="Loop track">
                    <FaRedoAlt />
                </button>
            </div>

            <div className={styles.progressControl}>
                <input type="range" min="0" max={duration || 0} step="0.1" value={Math.min(currentTime, duration || 0)}
                    aria-label="Track progress" onChange={(event) => {
                        const nextTime = Number.parseFloat(event.target.value);
                        if (audioRef.current) audioRef.current.currentTime = nextTime;
                        setCurrentTime(nextTime);
                    }} />
                <div><span>{formatTime(currentTime)}</span><span>{formatTime(duration)}</span></div>
            </div>

            <label className={styles.volumeControl}>
                <span>Volume</span><input type="range" min="0" max="1" step="0.01" value={volume} aria-label="Music volume"
                    onChange={(event) => setVolume(Number.parseFloat(event.target.value))} />
                <strong>{Math.round(volume * 100)}%</strong>
            </label>
            {playbackBlocked && <p role="status">Press play to allow music in this browser.</p>}
        </section>}
    </div>;
};

export default MusicPlayer;
