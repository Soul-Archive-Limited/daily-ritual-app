import * as AppleAuthentication from 'expo-apple-authentication';
import Constants from 'expo-constants';

import { withSystemPrompt } from '@/components/systemPrompt';

const extra = (Constants.expoConfig?.extra ?? {}) as { googleIosClientId?: string; googleWebClientId?: string };

/**
 * Email sign-in (6-digit code) is built but off until the server can send email
 * (Cloudflare Email Service needs the Workers Paid plan). Turn on together with the server.
 */
export const EMAIL_SIGNIN = false;

/** Google sign-in is set up for this build. */
export const hasGoogle = !!extra.googleIosClientId;

/** Sign in with Apple or Google and return the identity token (null if cancelled). */
export async function providerToken(provider: 'apple' | 'google'): Promise<string | null> {
  if (provider === 'apple') {
    const cred = await withSystemPrompt(() =>
      AppleAuthentication.signInAsync({ requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL] }),
    );
    return cred.identityToken;
  }
  const { GoogleSignin, isSuccessResponse } = await import('@react-native-google-signin/google-signin');
  GoogleSignin.configure({ iosClientId: extra.googleIosClientId, webClientId: extra.googleWebClientId });
  const r = await GoogleSignin.signIn();
  return isSuccessResponse(r) ? r.data.idToken : null;
}

/** True when the error just means the person closed the sign-in sheet. */
export const cancelled = (e: unknown) => {
  const code = (e as { code?: string }).code;
  return code === 'ERR_REQUEST_CANCELED' || code === 'SIGN_IN_CANCELLED';
};
