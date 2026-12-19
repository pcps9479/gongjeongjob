import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LoginSheet } from './src/components/LoginSheet';
import { TabBar } from './src/components/TabBar';
import { AuthScreen } from './src/screens/AuthScreen';
import { CommunityScreen, CommunityComposeKind } from './src/screens/CommunityScreen';
import { JobsScreen } from './src/screens/JobsScreen';
import { NotificationSheet } from './src/screens/NotificationSheet';
import { PostJobScreen } from './src/screens/PostJobScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { ShiftCalendarScreen } from './src/screens/ShiftCalendarScreen';
import { AppProvider, useApp } from './src/store/AppStore';
import { color, font, radius, shadow, space } from './src/theme';
import { TabKey } from './src/types';

const TAB_META: Record<TabKey, { title: string; caption: string; contractorCaption?: string; technicianCaption?: string }> = {
  jobs: { title: '현장 일감', caption: '공정별 현장 구인 · 안심 매칭' },
  community: { title: '커뮤니티 · 장터', caption: '현장 이야기 · 중고 공구·자재 직거래' },
  calendar: { title: '공수달력', caption: '출역 기록 · 미수금 정산' },
  profile: { title: '내 정보', caption: '주력 공정 · 포트폴리오', contractorCaption: '업체 정보 · 사업자 인증' },
};

function Splash() {
  return (
    <View style={styles.splash}>
      <StatusBar style="dark" />
      <View style={styles.splashLogo}>
        <Ionicons name="layers" size={26} color="#FFFFFF" />
      </View>
      <Text style={styles.splashBrand}>일소장</Text>
      <Text style={styles.splashTag}>공정별 인테리어 구인구직</Text>
      <ActivityIndicator color={color.accent} style={{ marginTop: 14 }} />
    </View>
  );
}

function Root() {
  const insets = useSafeAreaInsets();
  const {
    ready,
    account,
    guest,
    toast,
    unreadCount,
    feedMode,
    feedQuery,
    setFeedQuery,
    loginPrompt,
    requestLogin,
    closeLoginPrompt,
  } = useApp();
  const [tab, setTab] = useState<TabKey>('jobs');
  const [notifOpen, setNotifOpen] = useState(false);
  const [focusJobId, setFocusJobId] = useState<string | null>(null);
  const [composeJob, setComposeJob] = useState(false);
  const [communityCompose, setCommunityCompose] = useState<CommunityComposeKind>(null);

  const isContractor = account?.role === 'contractor';
  const accountId = account?.id;

  // 로그인·게스트 진입 시에만 기본 탭을 잡는다 (프로필 수정으로 탭이 튀지 않도록)
  useEffect(() => {
    if (guest && !accountId) {
      setTab('jobs');
      return;
    }
    if (!accountId) return;
    setTab('jobs');
  }, [accountId, guest]);

  const clearFocus = useCallback(() => setFocusJobId(null), []);

  const openJobFromNotification = useCallback((jobId: string) => {
    setTab('jobs');
    setFocusJobId(jobId);
  }, []);

  if (!ready) return <Splash />;
  if (!account && !guest) return <AuthScreen />;

  const meta = TAB_META[tab];
  const headerTitle = tab === 'jobs' && feedMode === 'workers' ? '기술자 찾기' : meta.title;
  const headerCaption =
    tab === 'jobs' && feedMode === 'workers'
      ? '일할 기술자 찾기 · 섭외·연락 요청'
      : guest && tab === 'profile'
        ? '로그인하면 내 정보가 열려요'
        : isContractor && meta.contractorCaption
          ? meta.contractorCaption
          : !isContractor && meta.technicianCaption
            ? meta.technicianCaption
            : meta.caption;

  const screens: { key: TabKey; node: React.ReactNode }[] = [
    { key: 'jobs', node: <JobsScreen focusJobId={focusJobId} onFocusHandled={clearFocus} /> },
    {
      key: 'community',
      node: (
        <CommunityScreen
          composeRequest={communityCompose}
          onComposeHandled={() => setCommunityCompose(null)}
        />
      ),
    },
    { key: 'calendar', node: <ShiftCalendarScreen /> },
    {
      key: 'profile',
      node: (
        <ProfileScreen
          onNavigate={setTab}
          onOpenNotifications={() => setNotifOpen(true)}
          onComposeJob={() => setComposeJob(true)}
        />
      ),
    },
  ];

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />

      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View style={styles.brandRow}>
          <View style={styles.logo}>
            <Ionicons name="layers" size={17} color="#FFFFFF" />
          </View>
          <Text style={styles.brand}>일소장</Text>
          {guest ? (
            <View style={styles.guestTag}>
              <Text style={styles.guestTagText}>둘러보기</Text>
            </View>
          ) : (
            <View style={styles.roleTag}>
              <Ionicons name={isContractor ? 'business' : 'hammer'} size={9} color="#C94F00" />
              <Text style={styles.roleTagText}>{isContractor ? '발주처' : '기술자'}</Text>
            </View>
          )}
          <View style={{ flex: 1 }} />
          <Pressable
            onPress={() => setNotifOpen(true)}
            style={({ pressed }) => [styles.bell, pressed && { opacity: 0.6 }]}
            accessibilityLabel={`알림${unreadCount ? ` ${unreadCount}건` : ''}`}
            accessibilityRole="button"
          >
            <Ionicons name="notifications-outline" size={19} color={color.ink} />
            {unreadCount ? (
              <View style={styles.bellCount}>
                <Text style={styles.bellCountText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
              </View>
            ) : null}
          </Pressable>
          <Pressable
            onPress={() => setTab('profile')}
            style={({ pressed }) => [styles.bell, pressed && { opacity: 0.6 }]}
            accessibilityLabel="내 정보"
            accessibilityRole="button"
          >
            <Ionicons name={tab === 'profile' ? 'person' : 'person-outline'} size={19} color={tab === 'profile' ? color.accentDark : color.ink} />
          </Pressable>
        </View>

        {tab === 'jobs' ? (
          <View style={styles.searchBox}>
            <Ionicons name="search" size={17} color={color.muted} />
            <TextInput
              value={feedQuery}
              onChangeText={setFeedQuery}
              placeholder="원하는 일자리나 기술을 검색해보세요"
              placeholderTextColor={color.muted}
              style={styles.searchInput}
              testID="feed-search"
              returnKeyType="search"
              accessibilityLabel="일감 검색"
            />
            {feedQuery ? (
              <Pressable onPress={() => setFeedQuery('')} hitSlop={8} accessibilityRole="button" accessibilityLabel="검색어 지우기">
                <Ionicons name="close-circle" size={17} color={color.muted} />
              </Pressable>
            ) : null}
          </View>
        ) : (
          <View style={styles.titleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{headerTitle}</Text>
              <Text style={styles.caption}>{headerCaption}</Text>
            </View>
          </View>
        )}
      </View>

      <View style={styles.screenArea}>
        {screens.map((screen) => (
          <View key={screen.key} style={[styles.screen, { display: tab === screen.key ? 'flex' : 'none' }]}>
            {screen.node}
          </View>
        ))}
      </View>

      <TabBar tab={tab} onChange={setTab} bottomInset={insets.bottom} />

      {/* 플로팅 등록 버튼 — 홈: 일감 올리기 / 커뮤니티: 글쓰기 (비로그인은 로그인 모달) */}
      {!composeJob && (tab === 'jobs' || tab === 'community') ? (
        <Pressable
          testID="fab-compose"
          onPress={() => {
            if (!account) {
              requestLogin(tab === 'jobs' ? '일감을 올리려면 로그인이 필요해요.' : '글을 쓰려면 로그인이 필요해요.');
              return;
            }
            if (tab === 'jobs') {
              setComposeJob(true);
            } else {
              setCommunityCompose('auto');
            }
          }}
          accessibilityRole="button"
          accessibilityLabel={tab === 'jobs' ? '일감 올리기' : '글쓰기'}
          style={({ pressed }) => [
            styles.fab,
            { bottom: Math.max(insets.bottom, 8) + 74 },
            pressed && { transform: [{ scale: 0.96 }], opacity: 0.94 },
          ]}
        >
          <Ionicons name="add" size={20} color="#FFFFFF" />
          <Text style={styles.fabText}>{tab === 'jobs' ? '일감 올리기' : '글쓰기'}</Text>
        </Pressable>
      ) : null}

      {/* 공고 등록 전체 화면 */}
      {composeJob ? (
        <View style={styles.composeScreen}>
          <View style={[styles.composeHeader, { paddingTop: insets.top + 8 }]}>
            <Pressable
              onPress={() => setComposeJob(false)}
              accessibilityRole="button"
              accessibilityLabel="공고 등록 닫기"
              hitSlop={8}
              style={styles.composeClose}
            >
              <Ionicons name="close" size={22} color={color.ink} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={styles.composeHeaderTitle}>현장 공고 올리기</Text>
              <Text style={styles.composeHeaderSub}>공정을 고르면 조건·단가 입력이 그 공정에 맞게 바뀝니다</Text>
            </View>
          </View>
          <PostJobScreen onDone={() => setComposeJob(false)} initialMode="job" />
        </View>
      ) : null}

      <NotificationSheet
        visible={notifOpen}
        onClose={() => setNotifOpen(false)}
        onOpenJob={openJobFromNotification}
      />

      <LoginSheet visible={!!loginPrompt} notice={loginPrompt?.message} onClose={closeLoginPrompt} />

      {toast ? (
        <View style={[styles.toastWrap, { bottom: insets.bottom + 96 }]} pointerEvents="none">
          <View style={styles.toast}>
            <Ionicons name="checkmark-circle" size={15} color="#FFB37A" />
            <Text style={styles.toastText}>{toast}</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <Root />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.bg },

  splash: { flex: 1, backgroundColor: color.bg, alignItems: 'center', justifyContent: 'center', gap: 4 },
  splashLogo: {
    width: 58,
    height: 58,
    borderRadius: 19,
    backgroundColor: color.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  splashBrand: { fontSize: 26, fontWeight: '800', color: color.ink, letterSpacing: -0.6 },
  splashTag: { fontSize: 11.5, fontWeight: '600', color: color.inkSoft },

  header: {
    backgroundColor: color.bg,
    paddingHorizontal: space.x4,
    paddingBottom: space.x3,
    gap: 10,
  },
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
  roleTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: color.brandSoft,
    borderWidth: 1,
    borderColor: '#FFD9C2',
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    marginLeft: 2,
  },
  roleTagText: { fontSize: 9, fontWeight: '800', color: color.accentDark },
  guestTag: {
    backgroundColor: color.surfaceSunken,
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    marginLeft: 2,
  },
  guestTagText: { fontSize: 9, fontWeight: '800', color: color.inkSoft },
  bell: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellCount: {
    position: 'absolute',
    top: 2,
    right: 1,
    minWidth: 15,
    height: 15,
    borderRadius: 8,
    paddingHorizontal: 3,
    backgroundColor: color.accent,
    borderWidth: 1.5,
    borderColor: color.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellCountText: { fontSize: 8.5, fontWeight: '800', color: '#FFFFFF' },

  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    backgroundColor: color.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.line,
    paddingHorizontal: 13,
    ...shadow.card,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: color.ink,
    paddingVertical: 0,
  } as object,

  titleRow: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 2 },
  title: { fontSize: 22, fontWeight: '800', color: color.ink, letterSpacing: -0.6 },
  caption: { ...font.tiny, color: color.inkSoft, fontWeight: '600', marginTop: 2 },

  screenArea: { flex: 1 },
  screen: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },

  fab: {
    position: 'absolute',
    right: space.x4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    height: 46,
    paddingLeft: 11,
    paddingRight: 16,
    borderRadius: radius.pill,
    backgroundColor: color.accent,
    ...shadow.fab,
  },
  fabText: { fontSize: 13.5, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.2 },

  composeScreen: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: color.bg },
  composeHeader: {
    backgroundColor: color.bg,
    paddingHorizontal: space.x4,
    paddingBottom: space.x3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: color.line,
  },
  composeClose: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  composeHeaderTitle: { fontSize: 17, fontWeight: '800', color: color.ink, letterSpacing: -0.3 },
  composeHeaderSub: { fontSize: 10.5, fontWeight: '600', color: color.inkSoft, marginTop: 2 },

  toastWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', paddingHorizontal: 20 },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(31,36,43,0.94)',
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxWidth: '100%',
    ...shadow.sheet,
  },
  toastText: { ...font.small, color: '#FFFFFF', fontWeight: '600', flexShrink: 1 },
});
