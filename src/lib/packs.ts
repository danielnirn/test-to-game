import { Platform } from 'react-native';

import { IconName } from '../components/ui';

export interface Pack {
  id: string;
  tests: number;
  /** Price in shekels on the web and Android. The paypal function keeps its own copy, which is what is charged. */
  price: number;
  /**
   * The same pack as an Apple in-app purchase (consumable), created in App Store Connect with this exact id.
   * The apple-purchase function keeps its own copy. On iPhone and iPad the price is the one set there.
   */
  appleProductId: string;
  icon: IconName;
  badge?: string;
}

export const PACKS: Pack[] = [
  { id: 'pack-5', tests: 5, price: 9, appleProductId: 'com.testtogame.app.games5', icon: 'star' },
  { id: 'pack-15', tests: 15, price: 19, appleProductId: 'com.testtogame.app.games15', icon: 'backpack' },
  { id: 'pack-30', tests: 30, price: 32, appleProductId: 'com.testtogame.app.games30', icon: 'trophy', badge: 'הכי משתלם' },
  { id: 'pack-60', tests: 60, price: 59, appleProductId: 'com.testtogame.app.games60', icon: 'bag' },
];

/**
 * How packs are paid for here. On iPhone and iPad only Apple's in-app purchase is allowed for digital content
 * (App Store guideline 3.1.1), and the app may not point to any other way to pay. Everywhere else, PayPal.
 */
export function paysWithApple(os: string = Platform.OS): boolean {
  return os === 'ios';
}

export function packForAppleProduct(productId: string): Pack | undefined {
  return PACKS.find((p) => p.appleProductId === productId);
}
