import type { User } from '@supabase/supabase-js';
import type { AppState } from '../types';
import type { SessionState } from '../views/sessionView';
import { createInitialState, saveState, todayStamp } from './storage';
import { pushCloudState } from './cloudSync';

export type ViewName = 'today' | 'path' | 'progress' | 'settings' | 'lesson' | 'session';

export interface AppContext {
  state: AppState;
  view: ViewName;
  activeLessonRuleId: string | null;
  peekRuleId: string | null;
  session: SessionState | null;
  showCustomModal: boolean;
  showOnboarding: boolean;
  onboardingStep: number;
  cloudUser: User | null;
  syncBusy: boolean;
  render: () => void;
}

export function createContext(render: () => void): AppContext {
  return {
    state: createInitialState(),
    view: 'today',
    activeLessonRuleId: null,
    peekRuleId: null,
    session: null,
    showCustomModal: false,
    showOnboarding: false,
    onboardingStep: 0,
    cloudUser: null,
    syncBusy: false,
    render,
  };
}

let toastTimer: number | null = null;

export function showToast(msg: string): void {
  document.querySelector('.toast')?.remove();
  if (toastTimer) window.clearTimeout(toastTimer);
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  document.body.appendChild(el);
  toastTimer = window.setTimeout(() => el.remove(), 2600);
}

export function applyTheme(state: AppState): void {
  document.documentElement.setAttribute('data-theme', state.theme);
}

export function persistContext(ctx: AppContext): void {
  void saveState(ctx.state);
  if (ctx.cloudUser) void pushCloudState(ctx.cloudUser.id, ctx.state);
}

export function recordDailyActivity(state: AppState): void {
  const today = todayStamp();
  if (state.lastStudyDate !== today) {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    state.streakDays = state.lastStudyDate === todayStamp(yesterday) ? state.streakDays + 1 : 1;
    state.lastStudyDate = today;
    state.todayCount = 0;
  }
  state.todayCount += 1;
}

export function shuffle<T>(arr: T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
