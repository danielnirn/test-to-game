import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * The parent's permission to send what they write and the photos they attach to the AI service (Anthropic's Claude),
 * asked once before the first request, as App Store guideline 5.1.2(i) requires. Kept on this device; deleting the
 * account clears it with the app's other keys. Raise the version when what is sent, or to whom, changes, so every
 * parent is asked again.
 */
const KEY = 'ttg.aiConsent';
export const AI_CONSENT_VERSION = '1';

export interface ConsentKV {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export function createAiConsent(kv: ConsentKV) {
  return {
    async granted(): Promise<boolean> {
      return (await kv.getItem(KEY).catch(() => null)) === AI_CONSENT_VERSION;
    },
    grant(): Promise<void> {
      return kv.setItem(KEY, AI_CONSENT_VERSION);
    },
    withdraw(): Promise<void> {
      return kv.removeItem(KEY);
    },
  };
}

export const aiConsent = createAiConsent(AsyncStorage);
