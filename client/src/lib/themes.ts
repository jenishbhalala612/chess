import type { BoardTheme } from '../types/chess';

export const BOARD_THEMES: BoardTheme[] = [
  {
    id: 'walnut',
    name: 'Walnut & Maple',
    lightSquare: '#E6D5B8',
    darkSquare: '#9C7652',
    lastMoveLight: 'rgba(201, 154, 73, 0.38)',
    lastMoveDark: 'rgba(201, 154, 73, 0.38)',
  },
  {
    id: 'classic',
    name: 'Tournament Club',
    lightSquare: '#EEEED2',
    darkSquare: '#5B7A58',
    lastMoveLight: 'rgba(201, 154, 73, 0.38)',
    lastMoveDark: 'rgba(201, 154, 73, 0.38)',
  },
  {
    id: 'slate',
    name: 'Slate & Limestone',
    lightSquare: '#D9DDE0',
    darkSquare: '#6C7A86',
    lastMoveLight: 'rgba(201, 154, 73, 0.38)',
    lastMoveDark: 'rgba(201, 154, 73, 0.38)',
  },
  {
    id: 'newspaper',
    name: 'Newspaper Ink',
    lightSquare: '#F2EFE9',
    darkSquare: '#4A4843',
    lastMoveLight: 'rgba(201, 154, 73, 0.38)',
    lastMoveDark: 'rgba(201, 154, 73, 0.38)',
  },
];

export function getThemeById(id: string): BoardTheme {
  return BOARD_THEMES.find((t) => t.id === id) ?? BOARD_THEMES[0];
}
