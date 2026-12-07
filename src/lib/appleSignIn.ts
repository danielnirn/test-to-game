import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';

/** What Apple returns for a name; each part may be missing. */
type AppleName = Pick<AppleAuthentication.AppleAuthenticationFullName, 'givenName' | 'familyName'> | null | undefined;

/** The parent's name from Apple's answer, or null. Apple sends it only on the first sign-in. */
export function appleFullName(name: AppleName): string | null {
  const full = [name?.givenName, name?.familyName].filter((p) => p && p.trim()).join(' ').trim();
  return full || null;
}

/** True on an iPhone or iPad that offers Sign in with Apple. Always false on Android and on the web. */
export async function appleSignInAvailable(): Promise<boolean> {
  if (Platform.OS !== 'ios') return false;
  return AppleAuthentication.isAvailableAsync().catch(() => false);
}

export interface AppleIdentity {
  /** Apple's signed token, for Supabase to verify. */
  idToken: string;
  /** The nonce before hashing: Apple got its hash, Supabase checks the token against this. */
  nonce: string;
  name: string | null;
}

/** Shows Apple's sign-in sheet. Resolves null when the parent closes it. */
export async function requestAppleIdentity(): Promise<AppleIdentity | null> {
  const nonce = Crypto.randomUUID();
  const hashed = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce);
  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
      nonce: hashed,
    });
    if (!credential.identityToken) throw new Error('ההתחברות עם Apple נכשלה');
    return { idToken: credential.identityToken, nonce, name: appleFullName(credential.fullName) };
  } catch (e) {
    if ((e as { code?: string })?.code === 'ERR_REQUEST_CANCELED') return null;
    throw e;
  }
}
