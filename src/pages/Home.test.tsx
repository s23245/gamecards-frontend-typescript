import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Home from './Home';
import { getCurrentUser, searchGame } from '../services/GameService';

vi.mock('../services/GameService', () => ({ getCurrentUser: vi.fn(), searchGame: vi.fn() }));

it('uses the current authenticated identity and navigates to the matched session', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({ id: 1, firstName: 'Alice', lastName: 'Player',
        email: 'alice@example.test', username: 'alice' });
    vi.mocked(searchGame).mockResolvedValue({ id: 'shared-game', users: ['alice'], heroes: [],
        selectedHeroes: {}, duelStarted: false, completed: false, phase: 'HERO_SELECTION' });
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={['/home']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Routes>
        <Route path="/home" element={<Home />} />
        <Route path="/game-session/:gameId" element={<div>Shared session</div>} />
    </Routes></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'GameCards' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Find Game' })).toBeEnabled());
    expect(screen.getByRole('navigation')).toHaveTextContent('alice');
    await user.click(screen.getByRole('button', { name: 'Find Game' }));
    expect(searchGame).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Shared session')).toBeInTheDocument();
});

it('keeps the Home status visible when loading the profile fails', async () => {
    vi.mocked(getCurrentUser).mockRejectedValueOnce(new Error('offline'));
    render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Home /></MemoryRouter>);
    expect(await screen.findByRole('status')).toHaveTextContent('Unable to load your account.');
    expect(screen.getByRole('button', { name: 'Find Game' })).toBeDisabled();
});

it('blocks repeated matchmaking while pending and keeps the action available after an error', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({ id: 1, username: 'alice', firstName: 'Alice',
        lastName: 'Player', email: 'alice@example.test' });
    let rejectSearch!: (reason: Error) => void;
    vi.mocked(searchGame).mockClear().mockImplementationOnce(() => new Promise((_resolve, reject) => { rejectSearch = reject; }));
    const user = userEvent.setup();
    render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Home /></MemoryRouter>);
    const find = screen.getByRole('button', { name: 'Find Game' });
    await waitFor(() => expect(find).toBeEnabled());
    await user.click(find);
    expect(screen.getByRole('status')).toHaveTextContent('Searching for another player');
    expect(find).toBeDisabled();
    await user.click(find);
    expect(searchGame).toHaveBeenCalledTimes(1);
    rejectSearch(new Error('Unavailable'));
    await waitFor(() => expect(find).toBeEnabled());
    expect(screen.getByRole('status')).toHaveTextContent('Could not start matchmaking.');
});
