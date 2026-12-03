import AsyncStorage from '@react-native-async-storage/async-storage';

/** Whether the one-time "how was it?" prompt was answered or closed on this device. */
export type FeedbackPrompt = 'open' | 'sent' | 'dismissed';

const KEY = 'ttg.feedbackPrompt';

export async function getFeedbackPrompt(): Promise<FeedbackPrompt> {
  const value = await AsyncStorage.getItem(KEY);
  return value === 'sent' || value === 'dismissed' ? value : 'open';
}

export async function setFeedbackPrompt(value: Exclude<FeedbackPrompt, 'open'>): Promise<void> {
  await AsyncStorage.setItem(KEY, value);
}

/** Ask once, after one of the parent's games was played, here or by the child from a link. */
export function shouldAskFeedback(prompt: FeedbackPrompt, played: boolean): boolean {
  return prompt === 'open' && played;
}
