import type { LocalGameState, StoredSettings } from '../types/chess';

const GAME_STORAGE_KEY = 'chess_l1_game_state_v1';
const SETTINGS_STORAGE_KEY = 'chess_l1_settings_v1';

export function saveGameState(state: LocalGameState): void {
  try {
    localStorage.setItem(GAME_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function loadGameState(): LocalGameState | null {
  try {
    const raw = localStorage.getItem(GAME_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalGameState>;
    if (typeof parsed.fen !== 'string' || typeof parsed.pgn !== 'string') {
      return null;
    }
    return parsed as LocalGameState;
  } catch {
    return null;
  }
}

export function clearGameState(): void {
  try {
    localStorage.removeItem(GAME_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function saveSettings(settings: StoredSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export function loadSettings(): StoredSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { themeId: 'classic', muted: false };
    const parsed = JSON.parse(raw) as Partial<StoredSettings>;
    return {
      themeId: typeof parsed.themeId === 'string' ? parsed.themeId : 'classic',
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : false,
    };
  } catch {
    return { themeId: 'classic', muted: false };
  }
}
