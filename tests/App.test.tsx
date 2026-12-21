import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../client/src/App';

// Mock react-chessboard to avoid canvas/drag internals in jsdom
vi.mock('react-chessboard', () => ({
  Chessboard: (props: { id?: string; boardOrientation?: string }) => (
    <div
      data-testid="mock-chessboard"
      data-orientation={props.boardOrientation}
    />
  ),
}));

describe('App', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders Mode Hub with all 3 modes and guest identity', () => {
    render(<App />);

    expect(screen.getByText('Choose Your Game Mode')).toBeInTheDocument();
    expect(screen.getByText('Local 1v1')).toBeInTheDocument();
    expect(screen.getByText('Play vs. Computer')).toBeInTheDocument();
    expect(screen.getByText('Play a Friend Online')).toBeInTheDocument();
    expect(screen.getByText('Sign In')).toBeInTheDocument();
  });

  it('enters Local 1v1, switches time control, flips board, changes theme, and handles resign', () => {
    render(<App />);

    fireEvent.click(screen.getByText('Local 1v1'));

    expect(screen.getByText('Chess — Local 1v1')).toBeInTheDocument();
    expect(screen.getByText('Player 1 (White)')).toBeInTheDocument();
    expect(screen.getByText('Player 2 (Black)')).toBeInTheDocument();
    expect(screen.getByTestId('mock-chessboard')).toBeInTheDocument();

    fireEvent.click(screen.getByText('5+3'));
    expect(screen.getAllByText('05:00')).toHaveLength(2);

    const board = screen.getByTestId('mock-chessboard');
    expect(board).toHaveAttribute('data-orientation', 'white');
    fireEvent.click(screen.getByText('Flip'));
    expect(board).toHaveAttribute('data-orientation', 'black');

    const themeSelect = screen.getByLabelText('Board theme') as HTMLSelectElement;
    fireEvent.change(themeSelect, { target: { value: 'newspaper' } });
    expect(themeSelect.value).toBe('newspaper');

    fireEvent.click(screen.getByText('Resign'));
    expect(screen.getByRole('dialog', { name: 'Game over' })).toBeInTheDocument();
    expect(screen.getByText('Black wins')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Play Again'));
    expect(screen.queryByRole('dialog', { name: 'Game over' })).not.toBeInTheDocument();
  });

  it('enters Bot mode setup with all 5 difficulty levels and starts match', () => {
    render(<App />);

    fireEvent.click(screen.getByText('Play vs. Computer'));
    expect(screen.getByText('Play vs. Stockfish')).toBeInTheDocument();
    expect(screen.getByText('Level 1: Beginner')).toBeInTheDocument();
    expect(screen.getByText('Level 5: Master')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Start Match'));
    expect(screen.getByTestId('mock-chessboard')).toBeInTheDocument();
  });
});
