export type Subject = 'language' | 'math' | 'english' | 'reading' | 'other';

export const SUBJECT_LABELS: Record<Subject, string> = {
  language: 'שפה',
  math: 'חשבון',
  english: 'אנגלית',
  reading: 'הבנת הנקרא',
  other: 'אחר',
};

export const TEST_LIMIT = 10;

export interface Test {
  id: string;
  ownerId: string;
  title: string;
  subject: Subject;
  grade?: string | null;
  /** Full game HTML. Omitted in list results. */
  html?: string;
  isPublic: boolean;
  shareCode: string;
  createdAt: string;
}

export interface ChatImage {
  base64: string;
  mediaType: 'image/jpeg' | 'image/png' | 'image/webp';
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  images?: ChatImage[];
}

export interface GenerateResult {
  /** A follow-up question from the assistant, when it needs more details. */
  reply?: string;
  /** The created game, when one was generated. */
  test?: Test;
}

export interface Quota {
  used: number;
  limit: number;
}

export class QuotaError extends Error {
  constructor() {
    super(`הגעתם למכסה של ${TEST_LIMIT} מבחנים`);
    this.name = 'QuotaError';
  }
}

export interface DataStore {
  listMine(): Promise<Test[]>;
  listSharedWithMe(): Promise<Test[]>;
  listLibrary(): Promise<Test[]>;
  getTest(id: string): Promise<Test | null>;
  generate(messages: ChatMessage[]): Promise<GenerateResult>;
  setPublic(id: string, isPublic: boolean): Promise<void>;
  redeemShare(code: string): Promise<Test>;
  deleteTest(id: string): Promise<void>;
  quota(): Promise<Quota>;
}
