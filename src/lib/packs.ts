import { Platform } from 'react-native';

import { IconName } from '../components/ui';

/**
 * Whether this platform may sell game packs through PayPal. Not on iPhone and iPad: the App Store requires its own
 * in-app purchase for digital content, and also forbids pointing to another way to pay (guideline 3.1.1), so the
 * iOS app shows no prices and no buy buttons at all. Free games for feedback stay, since they are not a purchase.
 */
export function canBuyPacks(os: string = Platform.OS): boolean {
  return os !== 'ios';
}

export interface Pack {
  id: string;
  tests: number;
  /** Price in shekels. The paypal function keeps its own copy, which is what is charged. */
  price: number;
  icon: IconName;
  badge?: string;
}

export const PACKS: Pack[] = [
  { id: 'pack-5', tests: 5, price: 9, icon: 'star' },
  { id: 'pack-15', tests: 15, price: 19, icon: 'backpack' },
  { id: 'pack-30', tests: 30, price: 32, icon: 'trophy', badge: 'הכי משתלם' },
  { id: 'pack-60', tests: 60, price: 59, icon: 'bag' },
];
