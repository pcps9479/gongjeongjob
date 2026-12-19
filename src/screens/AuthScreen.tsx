import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TermsSheet, TermsKey, TERMS_DOCS } from '../components/TermsSheet';
import { TRADES } from '../data/trades';
import { useApp } from '../store/AppStore';
import { color, font, radius, shadow, space } from '../theme';
import { TradeKind, UserRole } from '../types';
import { formatBizNumber, formatPhone } from '../utils/format';

type Step = 'welcome' | 'email' | 'details' | 'terms';

const YEARS_OPTIONS: { label: string; value: number }[] = [
  { label: '1년 미만', value: 0 },
  { label: '1~3년', value: 2 },
  { label: '4~6년', value: 5 },
  { label: '7~10년', value: 9 },
  { label: '10년 이상', value: 13 },
];

const REGION_OPTIONS = ['서울', '경기', '인천', '부산', '대전', '대구', '광주', '울산'];

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 7 }}>
      <View style={styles.fieldLabelRow}>
        <Text style={styles.fieldLabel}>{label}</Text>
        {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
      </View>
      {children}
    </View>
  );
}

export function AuthScreen({
  embedded,
  onClose,
  notice,
}: {
  /** 피드 위에 뜨는 로그인 모달 안에 들어갈 때 */
  embedded?: boolean;
  onClose?: () => void;
  /** 계정이 필요한 동작을 눌러 로그인 모달이 열린 이유 */
  notice?: string;
} = {}) {
  const insets = useSafeAreaInsets();
  const {
    signInWithEmail,
    signUpWithEmail,
    signInWithOAuth,
    continueAsGuest,
    lastAccount,
    showToast,
    authBusy,
  } = useApp();

  const [step, setStep] = useState<Step>('welcome');
  const [role, setRole] = useState<UserRole>('technician');
  const [mode, setMode] = useState<'signup' | 'login'>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [trades, setTrades] = useState<TradeKind[]>([]);
  const [years, setYears] = useState(5);
  const [regions, setRegions] = useState<string[]>(['서울']);
  const [businessName, setBusinessName] = useState('');
  const [businessNumber, setBusinessNumber] = useState('');
  const [agree, setAgree] = useState({ terms: false, privacy: false, location: false });
  const [termsDoc, setTermsDoc] = useState<TermsKey | null>(null);
  const [error, setError] = useState<string | null>(null);

  const digits = useMemo(() => phone.replace(/\D/g, ''), [phone]);
  const allAgreed = agree.terms && agree.privacy && agree.location;
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const startEmail = (nextMode: 'signup' | 'login') => {
    setMode(nextMode);
    setError(null);
    setStep('email');
  };

  const submitEmail = () => {
    if (!emailValid) {
      setError('이메일 형식을 확인해 주세요.');
      return;
    }
    if (password.length < 6) {
      setError('비밀번호는 6자 이상으로 입력해 주세요.');
      return;
    }
    setError(null);
    if (mode === 'login') {
      void (async () => {
        const result = await signInWithEmail(email, password);
        if (!result.ok) setError(result.error ?? '로그인에 실패했어요.');
        else showToast('로그인했어요. 반가워요!');
      })();
      return;
    }
    setStep('details');
  };

  const submitDetails = () => {
    if (name.trim().length < 2) {
      setError('이름(또는 업체명)을 2자 이상 입력해 주세요.');
      return;
    }
    if (digits.length < 10) {
      setError('휴대폰 번호를 정확히 입력해 주세요.');
      return;
    }
    if (role === 'technician' && (!trades.length || !regions.length)) {
      setError('주력 공정과 활동 지역을 1개 이상 골라주세요.');
      return;
    }
    if (role === 'contractor' && businessName.trim().length < 2) {
      setError('업체명을 입력해 주세요.');
      return;
    }
    setError(null);
    setStep('terms');
  };

  const submitSignup = () => {
    if (!allAgreed) return;
    setError(null);
    void (async () => {
      const result = await signUpWithEmail({
        email,
        password,
        role,
        name: role === 'contractor' ? name.trim() : name.trim(),
        phone: formatPhone(digits),
        trades: role === 'technician' ? trades : [],
        years: role === 'technician' ? years : undefined,
        regions: role === 'technician' ? regions : [],
        businessName: role === 'contractor' ? businessName.trim() : undefined,
        businessNumber: role === 'contractor' ? businessNumber : undefined,
        businessVerified: role === 'contractor',
        provider: 'email',
      });
      if (result.ok) {
        showToast('가입이 완료됐어요. 일소장을 시작해 보세요.');
        return;
      }
      if (result.needsConfirm) {
        setError(result.error ?? '가입 확인 메일을 확인해 주세요.');
        setMode('login');
        setStep('email');
        return;
      }
      setError(result.error ?? '가입에 실패했어요.');
    })();
  };

  const oauth = (provider: 'kakao' | 'google' | 'naver') => {
    setError(null);
    void (async () => {
      const result = await signInWithOAuth(provider, role);
      if (!result.ok) setError(result.error ?? '로그인 설정이 필요해요.');
    })();
  };

  const toggleTrade = (trade: TradeKind) =>
    setTrades((prev) => (prev.includes(trade) ? prev.filter((item) => item !== trade) : [...prev, trade]));
  const toggleRegion = (region: string) =>
    setRegions((prev) => (prev.includes(region) ? prev.filter((item) => item !== region) : [...prev, region]));

  const renderWelcome = () => (
    <>
      <View style={[styles.hero, { paddingTop: embedded ? 16 : insets.top + 12 }]}>
        <View style={styles.brandRow}>
          <View style={styles.logo}>
            <Ionicons name="layers" size={16} color="#FFFFFF" />
          </View>
          <Text style={styles.brand}>일소장</Text>
          <View style={{ flex: 1 }} />
          {embedded ? (
            <Pressable
              onPress={onClose}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="로그인 닫기"
              testID="login-close"
              style={styles.closeBtn}
            >
              <Ionicons name="close" size={19} color={color.inkSoft} />
            </Pressable>
          ) : (
            <Pressable onPress={() => startEmail('login')} hitSlop={8} accessibilityRole="button" style={styles.loginLink}>
              <Text style={styles.loginLinkText}>로그인</Text>
            </Pressable>
          )}
        </View>
        <Text style={styles.heroTitle}>공정별 현장 구인·구직</Text>
        <Text style={styles.heroSub}>타일 · 목공 · 철거 · 도배·마루 · 필름 · 전기·설비</Text>
      </View>

      <View style={styles.card}>
        {notice ? (
          <View style={styles.noticeBox} testID="login-notice">
            <View style={styles.noticeIcon}>
              <Ionicons name="lock-closed" size={13} color={color.accentDark} />
            </View>
            <Text style={styles.noticeText}>{notice}</Text>
          </View>
        ) : null}
        <Text style={styles.cardTitle}>어떤 역할로 시작할까요?</Text>
        <View style={styles.roleRow}>
          {(
            [
              { key: 'technician' as UserRole, icon: 'hammer' as const, title: '일자리 찾기', caption: '기술자' },
              { key: 'contractor' as UserRole, icon: 'business' as const, title: '인력 구하기', caption: '발주처 · 현장소장' },
            ]
          ).map((item) => {
            const active = role === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => setRole(item.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={item.key === 'technician' ? '시공 기술자 역할 선택' : '발주처 · 현장소장 역할 선택'}
                style={[styles.roleCard, active && styles.roleCardActive]}
              >
                <View style={[styles.roleIcon, active && { backgroundColor: color.accent }]}>
                  <Ionicons name={item.icon} size={15} color={active ? '#FFFFFF' : color.accentDark} />
                </View>
                <View style={{ flex: 1, gap: 1 }}>
                  <Text style={[styles.roleTitle, active && { color: color.accentDark }]}>{item.title}</Text>
                  <Text style={styles.roleCaption} numberOfLines={1}>
                    {item.caption}
                  </Text>
                </View>
                {active ? (
                  <Ionicons name="checkmark-circle" size={16} color={color.accent} />
                ) : (
                  <Ionicons name="ellipse-outline" size={15} color={color.lineStrong} />
                )}
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.cardCaption}>이메일로 가입하거나 카카오·네이버·구글 계정으로 시작할 수 있어요</Text>

        {error ? (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={13} color={color.red} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <View style={{ gap: 7 }}>
          <Pressable
            onPress={() => oauth('kakao')}
            accessibilityRole="button"
            accessibilityLabel="카카오로 계속하기"
            testID="auth-kakao"
            style={styles.kakaoBtn}
          >
            <Ionicons name="chatbubble-ellipses" size={17} color="#3C1E1E" />
            <Text style={styles.kakaoText}>카카오로 계속하기</Text>
          </Pressable>

          <View style={styles.compactRow}>
            <Pressable
              onPress={() => oauth('naver')}
              accessibilityRole="button"
              accessibilityLabel="네이버로 계속하기"
              testID="auth-naver"
              style={[styles.compactBtn, { backgroundColor: '#03C75A', borderColor: '#03C75A' }]}
            >
              <Text style={[styles.providerMark, { color: '#FFFFFF' }]}>N</Text>
              <Text style={[styles.compactText, { color: '#FFFFFF' }]}>네이버</Text>
            </Pressable>
            <Pressable
              onPress={() => oauth('google')}
              accessibilityRole="button"
              accessibilityLabel="구글로 계속하기"
              testID="auth-google"
              style={[styles.compactBtn, { backgroundColor: '#FFFFFF', borderColor: color.lineStrong }]}
            >
              <Text style={[styles.providerMark, { color: '#EA4335' }]}>G</Text>
              <Text style={[styles.compactText, { color: color.ink }]}>구글</Text>
            </Pressable>
            <Pressable
              onPress={() => startEmail('signup')}
              accessibilityRole="button"
              accessibilityLabel="이메일로 계속하기"
              testID="auth-email-start"
              style={[styles.compactBtn, { backgroundColor: color.brand, borderColor: color.brand }]}
            >
              <Ionicons name="mail" size={15} color="#FFFFFF" />
              <Text style={[styles.compactText, { color: '#FFFFFF' }]}>이메일</Text>
            </Pressable>
          </View>
        </View>

        {lastAccount ? (
          <View style={styles.recentCard}>
            <View style={styles.recentAvatar}>
              <Text style={styles.recentAvatarText}>{lastAccount.name.slice(0, 1)}</Text>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.recentLabel}>최근 로그인</Text>
              <Text style={styles.recentName} numberOfLines={1}>
                {lastAccount.role === 'contractor'
                  ? `${lastAccount.businessName ?? lastAccount.name} · 담당 ${lastAccount.name}`
                  : `${lastAccount.name} · 시공 기술자`}
              </Text>
            </View>
          </View>
        ) : null}

        <Pressable
          onPress={() => {
            if (embedded) {
              onClose?.();
              return;
            }
            continueAsGuest();
            showToast('둘러보기 모드로 입장했어요. 글쓰기·지원은 로그인 후 가능해요.');
          }}
          accessibilityRole="button"
          accessibilityLabel="로그인 없이 둘러보기"
          style={styles.guestBtn}
        >
          <Text style={styles.guestText}>{embedded ? '로그인 없이 계속 둘러보기' : '로그인 없이 둘러보기'}</Text>
          <Ionicons name={embedded ? 'close' : 'arrow-forward'} size={13} color={color.inkSoft} />
        </Pressable>

        {embedded ? (
          <View style={styles.centerRow}>
            <Text style={styles.mutedText}>이미 계정이 있나요?</Text>
            <Pressable onPress={() => startEmail('login')} hitSlop={6} accessibilityRole="button" accessibilityLabel="이메일로 로그인">
              <Text style={styles.linkText}>로그인</Text>
            </Pressable>
          </View>
        ) : null}

        <Text style={styles.termsNote}>
          계속 진행하면{' '}
          <Text style={styles.termsLink} onPress={() => setTermsDoc('terms')}>
            이용약관
          </Text>
          {' · '}
          <Text style={styles.termsLink} onPress={() => setTermsDoc('privacy')}>
            개인정보 처리방침
          </Text>
          {' · '}
          <Text style={styles.termsLink} onPress={() => setTermsDoc('location')}>
            위치기반 서비스 약관
          </Text>
          에 동의하게 됩니다.
        </Text>
      </View>
    </>
  );

  const renderEmail = () => (
    <View style={styles.stepBody}>
      <View style={styles.stepTitleBlock}>
        <Text style={styles.stepKicker}>{mode === 'login' ? '로그인' : '이메일 회원가입'}</Text>
        <Text style={styles.stepTitle}>{mode === 'login' ? '다시 오셨네요' : '계정을 만들게요'}</Text>
        <Text style={styles.stepSub}>
          {mode === 'login'
            ? '가입한 이메일과 비밀번호를 입력해 주세요.'
            : '이메일과 비밀번호만 있으면 바로 시작할 수 있어요.'}
        </Text>
      </View>

      <View style={styles.formCard}>
        <Field label="이메일">
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            placeholderTextColor={color.muted}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            testID="auth-email"
            style={styles.input}
          />
        </Field>
        <Field label="비밀번호" hint="6자 이상">
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="••••••"
            placeholderTextColor={color.muted}
            secureTextEntry
            testID="auth-password"
            style={styles.input}
          />
        </Field>
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Ionicons name="alert-circle" size={13} color={color.red} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <Pressable
        onPress={submitEmail}
        disabled={authBusy}
        accessibilityRole="button"
        accessibilityLabel={mode === 'login' ? '로그인' : '다음'}
        testID="auth-submit"
        style={[styles.primaryBtn, authBusy && styles.primaryBtnDim]}
      >
        {authBusy ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.primaryText}>{mode === 'login' ? '로그인' : '다음'}</Text>
        )}
      </Pressable>

      <View style={styles.centerRow}>
        <Text style={styles.mutedText}>{mode === 'login' ? '아직 계정이 없나요?' : '이미 계정이 있나요?'}</Text>
        <Pressable onPress={() => startEmail(mode === 'login' ? 'signup' : 'login')} hitSlop={6}>
          <Text style={styles.linkText}>{mode === 'login' ? '회원가입' : '로그인'}</Text>
        </Pressable>
      </View>
    </View>
  );

  const renderDetails = () => (
    <View style={styles.stepBody}>
      <View style={styles.stepTitleBlock}>
        <Text style={styles.stepKicker}>{role === 'technician' ? '기술자 정보' : '업체 정보'}</Text>
        <Text style={styles.stepTitle}>{role === 'technician' ? '주력 공정을 골라주세요' : '업체 정보를 등록해 주세요'}</Text>
        <Text style={styles.stepSub}>프로필에 표시되고, 맞춤 공고·섭외에 사용돼요.</Text>
      </View>

      <View style={styles.formCard}>
        <Field label={role === 'technician' ? '이름 · 닉네임' : '담당자 이름'}>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="예) 김현우"
            placeholderTextColor={color.muted}
            testID="auth-name"
            style={styles.input}
          />
        </Field>
        <Field label="휴대폰 번호" hint="연락·정산에 사용">
          <TextInput
            value={phone}
            onChangeText={(text) => setPhone(formatPhone(text))}
            placeholder="010-0000-0000"
            placeholderTextColor={color.muted}
            keyboardType="phone-pad"
            testID="auth-phone"
            style={styles.input}
          />
        </Field>
      </View>

      {role === 'technician' ? (
        <View style={styles.formCard}>
          <Field label="주력 공정" hint="복수 선택">
            <View style={styles.chipWrap}>
              {TRADES.map((trade) => {
                const active = trades.includes(trade.key);
                return (
                  <Pressable
                    key={trade.key}
                    onPress={() => toggleTrade(trade.key)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`${trade.key} 공정`}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Ionicons name={trade.icon} size={13} color={active ? '#FFFFFF' : color.inkSoft} />
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{trade.key}</Text>
                  </Pressable>
                );
              })}
            </View>
          </Field>
          <Field label="경력">
            <View style={styles.chipWrap}>
              {YEARS_OPTIONS.map((option) => {
                const active = years === option.value;
                return (
                  <Pressable
                    key={option.label}
                    onPress={() => setYears(option.value)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{option.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </Field>
          <Field label="활동 지역" hint="복수 선택">
            <View style={styles.chipWrap}>
              {REGION_OPTIONS.map((region) => {
                const active = regions.includes(region);
                return (
                  <Pressable
                    key={region}
                    onPress={() => toggleRegion(region)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{region}</Text>
                  </Pressable>
                );
              })}
            </View>
          </Field>
        </View>
      ) : (
        <View style={styles.formCard}>
          <Field label="업체명">
            <TextInput
              value={businessName}
              onChangeText={setBusinessName}
              placeholder="예) 정한건설"
              placeholderTextColor={color.muted}
              testID="auth-business"
              style={styles.input}
            />
          </Field>
          <Field label="사업자등록번호" hint="10자리">
            <TextInput
              value={businessNumber}
              onChangeText={(text) => setBusinessNumber(formatBizNumber(text))}
              placeholder="000-00-00000"
              placeholderTextColor={color.muted}
              keyboardType="number-pad"
              style={styles.input}
            />
          </Field>
        </View>
      )}

      {error ? (
        <View style={styles.errorBox}>
          <Ionicons name="alert-circle" size={13} color={color.red} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <Pressable onPress={submitDetails} accessibilityRole="button" style={styles.primaryBtn}>
        <Text style={styles.primaryText}>다음</Text>
      </Pressable>
    </View>
  );

  const renderTerms = () => (
    <View style={styles.stepBody}>
      <View style={styles.stepTitleBlock}>
        <Text style={styles.stepKicker}>마지막 단계</Text>
        <Text style={styles.stepTitle}>약관에 동의해 주세요</Text>
        <Text style={styles.stepSub}>필수 항목 3개를 확인하면 가입이 완료됩니다.</Text>
      </View>

      <View style={styles.formCard}>
        <Pressable
          onPress={() => {
            const next = !allAgreed;
            setAgree({ terms: next, privacy: next, location: next });
          }}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: allAgreed }}
          style={styles.agreeAll}
        >
          <View style={[styles.checkbox, allAgreed && styles.checkboxOn]}>
            {allAgreed ? <Ionicons name="checkmark" size={13} color="#FFFFFF" /> : null}
          </View>
          <Text style={styles.agreeAllText}>전체 동의하기</Text>
        </Pressable>

        <View style={styles.dividerLineFull} />

        {TERMS_DOCS.map((doc) => {
          const checked = agree[doc.key];
          return (
            <View key={doc.key} style={styles.agreeRow}>
              <Pressable
                onPress={() => setAgree((prev) => ({ ...prev, [doc.key]: !prev[doc.key] }))}
                accessibilityRole="checkbox"
                accessibilityState={{ checked }}
                accessibilityLabel={`${doc.title} 동의`}
                style={styles.agreePress}
              >
                <View style={[styles.checkbox, checked && styles.checkboxOn]}>
                  {checked ? <Ionicons name="checkmark" size={13} color="#FFFFFF" /> : null}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.agreeTitle}>
                    <Text style={{ color: color.accent }}>[필수] </Text>
                    {doc.title}
                  </Text>
                  <Text style={styles.agreeCaption}>{doc.short}</Text>
                </View>
              </Pressable>
              <Pressable
                onPress={() => setTermsDoc(doc.key)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`${doc.title} 보기`}
              >
                <Text style={styles.docLink}>보기</Text>
              </Pressable>
            </View>
          );
        })}
      </View>

      <View style={styles.infoStrip}>
        <Ionicons name="shield-checkmark" size={14} color={color.green} />
        <Text style={styles.infoStripText}>
          가입 정보는 일소장 서버(Supabase · 서울 리전)에 안전하게 저장되고, 언제든 내 정보에서 탈퇴로 삭제할 수 있어요.
        </Text>
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Ionicons name="alert-circle" size={13} color={color.red} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <Pressable
        onPress={submitSignup}
        disabled={!allAgreed || authBusy}
        accessibilityRole="button"
        accessibilityLabel="가입 완료"
        testID="auth-signup-complete"
        style={[styles.primaryBtn, (!allAgreed || authBusy) && styles.primaryBtnDim]}
      >
        {authBusy ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <>
            <Ionicons name="checkmark-circle" size={17} color="#FFFFFF" />
            <Text style={styles.primaryText}>가입 완료</Text>
          </>
        )}
      </Pressable>
    </View>
  );

  return (
    <View style={[styles.root, embedded && styles.rootEmbedded]}>
      {embedded ? null : <StatusBar style="dark" />}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            step !== 'welcome' && { backgroundColor: color.bg },
            embedded && step === 'welcome' && { backgroundColor: color.surface },
            { paddingBottom: Math.max(insets.bottom, embedded ? 12 : 20) + 16 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {step === 'welcome' ? (
            renderWelcome()
          ) : (
            <>
              <View style={[styles.stepTop, { paddingTop: embedded ? 14 : insets.top + 4 }]}>
                <View style={styles.stepHeader}>
                  <Pressable
                    onPress={() => {
                      if (step === 'email') setStep('welcome');
                      else if (step === 'details') setStep('email');
                      else setStep('details');
                    }}
                    hitSlop={10}
                    accessibilityLabel="뒤로"
                    style={styles.backBtn}
                  >
                    <Ionicons name="chevron-back" size={20} color={color.ink} />
                  </Pressable>
                  <View style={{ flex: 1 }} />
                  <Text style={styles.stepCount}>
                    {step === 'email' ? '1/3' : step === 'details' ? '2/3' : '3/3'}
                  </Text>
                </View>
              </View>
              <View style={styles.stepCard}>
                {step === 'email' ? renderEmail() : step === 'details' ? renderDetails() : renderTerms()}
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <TermsSheet visible={!!termsDoc} initialDoc={termsDoc ?? 'terms'} onClose={() => setTermsDoc(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.bg },
  rootEmbedded: { backgroundColor: color.bg },
  scroll: { flexGrow: 1, backgroundColor: color.bg },

  hero: { paddingHorizontal: space.x5, paddingBottom: space.x5, gap: 6, backgroundColor: color.bg },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  logo: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: color.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: { fontSize: 19, fontWeight: '800', color: color.ink, letterSpacing: -0.4 },
  loginLink: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: color.brandSoft,
    borderWidth: 1,
    borderColor: '#FFD9C2',
  },
  loginLinkText: { fontSize: 12, fontWeight: '800', color: color.accentDark },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { fontSize: 24, lineHeight: 31, fontWeight: '800', color: color.ink, letterSpacing: -0.8, marginTop: 6 },
  heroSub: { ...font.small, color: color.inkSoft, fontWeight: '600' },

  card: {
    backgroundColor: color.surface,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    borderColor: color.line,
    paddingHorizontal: space.x4,
    paddingTop: space.x5,
    paddingBottom: space.x4,
    gap: 11,
    flexGrow: 1,
  },
  cardTitle: { ...font.h2, color: color.ink },
  cardCaption: { ...font.tiny, color: color.muted, fontWeight: '600', marginTop: -3 },


  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: color.accentSoft,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#FFD9C2',
    paddingHorizontal: 11,
    paddingVertical: 10,
  },
  noticeIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeText: { flex: 1, fontSize: 12, lineHeight: 17, fontWeight: '700', color: color.accentDark },

  roleRow: { flexDirection: 'row', gap: 8 },
  roleCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: color.surface,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: color.line,
    paddingHorizontal: 10,
    paddingVertical: 10,
    ...shadow.card,
  },
  roleCardActive: { borderColor: color.accent, backgroundColor: '#FFF9F4' },
  roleIcon: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: color.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleTitle: { fontSize: 13, fontWeight: '800', color: color.ink, letterSpacing: -0.3 },
  roleCaption: { fontSize: 9.5, fontWeight: '600', color: color.muted },

  kakaoBtn: {
    height: 50,
    borderRadius: radius.md,
    backgroundColor: '#FEE500',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  kakaoText: { fontSize: 14.5, fontWeight: '800', color: '#3C1E1E' },

  compactRow: { flexDirection: 'row', gap: 7 },
  compactBtn: {
    flex: 1,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  compactText: { fontSize: 12.5, fontWeight: '700' },
  providerMark: { fontSize: 12.5, fontWeight: '900', width: 16, textAlign: 'center' },

  recentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: color.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.lineStrong,
    paddingHorizontal: space.x3,
    paddingVertical: 10,
  },
  recentAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: color.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recentAvatarText: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
  recentLabel: { fontSize: 9.5, fontWeight: '700', color: color.muted },
  recentName: { fontSize: 12.5, fontWeight: '800', color: color.ink },

  guestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 40,
  },
  guestText: { fontSize: 12.5, fontWeight: '700', color: color.inkSoft },

  termsNote: { fontSize: 10.5, lineHeight: 16, color: color.muted, textAlign: 'center', fontWeight: '500' },
  termsLink: { color: color.inkSoft, textDecorationLine: 'underline', fontWeight: '700' },

  stepTop: { paddingHorizontal: space.x4, paddingBottom: 26, backgroundColor: color.bg },
  stepHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCount: { fontSize: 10.5, fontWeight: '800', color: color.inkSoft },

  stepCard: {
    backgroundColor: color.bg,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    marginTop: -18,
    paddingBottom: 24,
    flexGrow: 1,
  },
  stepBody: { paddingHorizontal: space.x4, paddingTop: space.x5, gap: 12 },
  stepTitleBlock: { gap: 4 },
  stepKicker: { fontSize: 10.5, fontWeight: '800', color: color.accentDark, letterSpacing: 0.2 },
  stepTitle: { ...font.h1, color: color.ink, fontSize: 22 },
  stepSub: { ...font.small, color: color.inkSoft, fontWeight: '500', lineHeight: 18 },

  formCard: {
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.line,
    padding: space.x4,
    gap: 12,
    ...shadow.card,
  },
  fieldLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  fieldLabel: { fontSize: 12.5, fontWeight: '800', color: color.inkSoft },
  fieldHint: { fontSize: 10, fontWeight: '600', color: color.muted },
  input: {
    backgroundColor: color.surfaceAlt,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    fontWeight: '700',
    color: color.ink,
  },

  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: color.surface,
  },
  chipActive: { backgroundColor: color.brand, borderColor: color.brand },
  chipText: { fontSize: 12, fontWeight: '700', color: color.inkSoft },
  chipTextActive: { color: '#FFFFFF' },

  agreeAll: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 2 },
  agreeAllText: { fontSize: 14.5, fontWeight: '800', color: color.ink },
  checkbox: {
    width: 21,
    height: 21,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: color.lineStrong,
    backgroundColor: color.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: { backgroundColor: color.accent, borderColor: color.accent },
  dividerLineFull: { height: 1, backgroundColor: color.line },
  agreeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  agreePress: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9 },
  agreeTitle: { fontSize: 12.5, fontWeight: '700', color: color.ink },
  agreeCaption: { fontSize: 10, fontWeight: '500', color: color.muted, marginTop: 1 },
  docLink: { fontSize: 11, fontWeight: '700', color: color.inkSoft, textDecorationLine: 'underline' },

  infoStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: color.greenSoft,
    borderRadius: radius.sm,
    paddingHorizontal: space.x3,
    paddingVertical: 9,
  },
  infoStripText: { flex: 1, fontSize: 11, fontWeight: '600', color: '#08694A', lineHeight: 16 },

  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: color.redSoft,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  errorText: { flex: 1, fontSize: 11, fontWeight: '700', color: color.red, lineHeight: 16 },

  primaryBtn: {
    height: 52,
    borderRadius: radius.md,
    backgroundColor: color.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    ...shadow.card,
  },
  primaryBtnDim: { opacity: 0.45 },
  primaryText: { fontSize: 15.5, fontWeight: '800', color: '#FFFFFF' },

  centerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  mutedText: { fontSize: 11.5, fontWeight: '600', color: color.muted },
  linkText: { fontSize: 11.5, fontWeight: '800', color: color.accentDark },
});
