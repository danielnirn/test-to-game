import { IconName } from '../components/ui';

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
