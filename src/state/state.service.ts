import { Injectable } from '@nestjs/common';
import { IntentName } from '../intent/intents.config';
import { Turn } from '../llm/llm.service';

type Mood = 'verde' | 'amarillo' | 'rojo';

export interface MoodEntry {
  date: string;
  mood: Mood;
}

export interface ConversationState {
  phone: string;
  turns: Turn[];
  lastIntent: IntentName | null;
  moodLog: MoodEntry[];
  checkinStreak: number;
  onboarded: boolean;
  lastSeen: number;
}

const MAX_TURNS = 8;
const MAX_SEEN_IDS = 100;
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 30;

@Injectable()
export class StateService {
  private readonly states = new Map<string, ConversationState>();
  private readonly seenIds = new Set<string>();
  private readonly rate = new Map<string, number[]>();

  get(phone: string): ConversationState {
    let state = this.states.get(phone);
    if (!state) {
      state = {
        phone,
        turns: [],
        lastIntent: null,
        moodLog: [],
        checkinStreak: 0,
        onboarded: false,
        lastSeen: Date.now(),
      };
      this.states.set(phone, state);
    }
    return state;
  }

  appendTurn(phone: string, turn: Turn): void {
    const state = this.get(phone);
    state.turns.push(turn);
    if (state.turns.length > MAX_TURNS) {
      state.turns = state.turns.slice(-MAX_TURNS);
    }
    state.lastSeen = Date.now();
  }

  recordMood(phone: string, mood: Mood): void {
    const state = this.get(phone);
    const today = new Date().toISOString().slice(0, 10);
    if (!state.moodLog.some((m) => m.date === today)) {
      state.checkinStreak += 1;
    }
    state.moodLog = state.moodLog.filter((m) => m.date !== today);
    state.moodLog.push({ date: today, mood });
    if (state.moodLog.length > 30) state.moodLog = state.moodLog.slice(-30);
  }

  moodSummary(phone: string): string {
    const { moodLog, checkinStreak } = this.get(phone);
    if (moodLog.length === 0) return 'Todavía no tiene registros de ánimo.';
    const recent = moodLog.slice(-7);
    const counts = recent.reduce<Record<string, number>>((acc, m) => {
      acc[m.mood] = (acc[m.mood] ?? 0) + 1;
      return acc;
    }, {});
    const detail = recent.map((m) => `${m.date}: ${m.mood}`).join(', ');
    return `Racha de check-ins: ${checkinStreak}. Últimos días -> ${detail}. Conteo: ${JSON.stringify(counts)}.`;
  }

  isDuplicate(messageId: string | undefined): boolean {
    if (!messageId) return false;
    if (this.seenIds.has(messageId)) return true;
    this.seenIds.add(messageId);
    if (this.seenIds.size > MAX_SEEN_IDS) {
      const first = this.seenIds.values().next().value;
      if (first) this.seenIds.delete(first);
    }
    return false;
  }

  isRateLimited(phone: string): boolean {
    const now = Date.now();
    const hits = (this.rate.get(phone) ?? []).filter(
      (t) => now - t < RATE_WINDOW_MS,
    );
    hits.push(now);
    this.rate.set(phone, hits);
    return hits.length > RATE_LIMIT;
  }

  activePhones(): number {
    return this.states.size;
  }

  allPhones(): string[] {
    return [...this.states.keys()];
  }
}
