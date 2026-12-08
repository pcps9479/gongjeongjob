import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

/**
 * 공정잡 Supabase 프로젝트 (Northeast Asia · Seoul · Free)
 * - Project URL / anon(publishable) key 는 공개되어도 되는 값입니다 (RL S 로 보호).
 * - service_role key 는 절대 앱 코드에 넣지 않습니다.
 * - 다른 프로젝트로 옮길 때는 EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY 로 덮어쓸 수 있습니다.
 */
export const SUPABASE_PROJECT_REF = 'auvvxrshohnyviglmnoh';
export const SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL ?? `https://${SUPABASE_PROJECT_REF}.supabase.co`;
export const SUPABASE_ANON_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? 'sb_publishable_dUf98TmUAoW8M6cU32q2vA_G6E8z6HL';
export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: Platform.OS === 'web',
    flowType: 'pkce',
  },
});

/** Supabase 대시보드 Auth > URL Configuration 에 등록해야 하는 값 */
export const AUTH_SITE_URL = 'https://pcps9479.github.io/gongjeongjob/';
export const AUTH_REDIRECT_URLS = ['https://pcps9479.github.io/gongjeongjob/', 'http://localhost:8081'];
export const OAUTH_CALLBACK_URL = `${SUPABASE_URL}/auth/v1/callback`;

export type SocialProvider = 'kakao' | 'google' | 'naver';

export const SOCIAL_PROVIDER_META: Record<
  SocialProvider,
  { label: string; supabaseProvider: string; consoleUrl: string; consoleName: string; supported: boolean }
> = {
  kakao: {
    label: '카카오',
    supabaseProvider: 'kakao',
    consoleUrl: 'https://developers.kakao.com/console/app',
    consoleName: '카카오 디벨로퍼스',
    supported: true,
  },
  google: {
    label: '구글',
    supabaseProvider: 'google',
    consoleUrl: 'https://console.cloud.google.com/apis/credentials',
    consoleName: 'Google Cloud Console',
    supported: true,
  },
  naver: {
    label: '네이버',
    supabaseProvider: 'naver',
    consoleUrl: 'https://developers.naver.com/apps',
    consoleName: '네이버 개발자센터',
    supported: false,
  },
};

export function oauthGuidance(provider: SocialProvider): string {
  const meta = SOCIAL_PROVIDER_META[provider];
  if (!meta.supported) {
    return `${meta.label} 로그인은 Supabase 기본 제공 provider 가 아니어서 ${meta.consoleName} 키 등록만으로는 켜지지 않아요. 이메일 로그인을 이용하거나, 네이버 OAuth 를 중계하는 Edge Function 을 추가로 배포해야 합니다. (설정 위치: ${meta.consoleUrl})`;
  }
  return `${meta.label} 로그인이 아직 설정되지 않았어요. ${meta.consoleName}에서 Client ID/Secret 을 발급해 Supabase Dashboard > Authentication > Providers > ${meta.label} 에 입력하고, Redirect URL 에 ${OAUTH_CALLBACK_URL} 를 등록하면 바로 작동합니다. 그동안은 이메일 로그인을 이용해 주세요.`;
}

/** Supabase 프로젝트에서 실제로 켜져 있는 OAuth provider 인지 확인한다 */
export async function isProviderEnabled(provider: string): Promise<boolean> {
  try {
    const response = await fetch(`${SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: SUPABASE_ANON_KEY },
    });
    if (!response.ok) return false;
    const settings = (await response.json()) as { external?: Record<string, boolean> };
    return Boolean(settings?.external?.[provider]);
  } catch {
    return false;
  }
}

export function authErrorMessage(error: unknown): string {
  const raw = error as { message?: string; error_description?: string; status?: number } | null;
  const message = raw?.error_description || raw?.message || '알 수 없는 오류';
  if (/Invalid login credentials/i.test(message)) return '이메일 또는 비밀번호가 맞지 않아요.';
  if (/Email not confirmed/i.test(message)) {
    return '이메일 인증이 아직 끝나지 않았어요. 받은 메일의 인증 링크를 눌러 주세요.';
  }
  if (/User already registered|already registered/i.test(message)) {
    return '이미 가입된 이메일이에요. 로그인해 주세요.';
  }
  if (/Password should be at least/i.test(message)) return '비밀번호가 너무 짧아요. 6자 이상으로 입력해 주세요.';
  if (/rate limit|Too many requests/i.test(message)) return '요청이 너무 잦아요. 잠시 후 다시 시도해 주세요.';
  if (/provider is not enabled|Unsupported provider|validation_failed/i.test(message)) {
    return '이 로그인 수단이 아직 설정되지 않았어요. 이메일 로그인을 이용해 주세요.';
  }
  return message;
}
