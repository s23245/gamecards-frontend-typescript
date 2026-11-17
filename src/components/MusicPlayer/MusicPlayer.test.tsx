import { fireEvent, render, screen } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import MusicPlayer from './MusicPlayer';

beforeEach(() => {
    localStorage.clear();
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
});

afterEach(() => vi.restoreAllMocks());

const renderPlayer = () => render(<MemoryRouter initialEntries={['/home']}
    future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
    <Routes><Route path="*" element={<><MusicPlayer /><Link to="/duel/game-1">Open duel</Link></>} /></Routes>
</MemoryRouter>);

it('starts paused, persists audio preferences, and changes track with the route', async () => {
    localStorage.setItem('gamecards.audio.volume', '0.35');
    localStorage.setItem('gamecards.audio.muted', 'true');
    renderPlayer();

    expect(screen.queryByRole('button', { name: 'Play music' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Open audio controls' }));
    expect(screen.getByRole('heading', { name: 'Wandering Grounds' })).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: 'Music volume' })).toHaveValue('0.35');
    expect(screen.getByRole('button', { name: 'Unmute music' })).toBeInTheDocument();

    fireEvent.change(screen.getByRole('slider', { name: 'Music volume' }), { target: { value: '0.42' } });
    expect(localStorage.getItem('gamecards.audio.volume')).toBe('0.42');
    fireEvent.click(screen.getAllByRole('button', { name: 'Play music' })[0]);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();

    const audio = document.querySelector('audio');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('region', { name: 'Game audio controls' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Open audio controls' }));
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('region', { name: 'Game audio controls' })).toBeNull();
    expect(document.querySelector('audio')).toBe(audio);
    expect(HTMLMediaElement.prototype.pause).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Open audio controls' }));
    fireEvent.click(screen.getByRole('link', { name: 'Open duel' }));
    expect(await screen.findByRole('heading', { name: 'Critical Moment' })).toBeInTheDocument();
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(2);
});
