import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session, User } from '@supabase/supabase-js';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { normalizeTrade } from '../data/trades';
import { buildSeedNotifications } from '../data/notifications';
import { seedCommunityPosts, seedMarketListings } from '../data/community';
import { seedJobs, seedProfile, seedShifts } from '../data/seed';
import { seedWorkerIntros } from '../data/workerIntros';
import {
  addBlock,
  addTeamFavorite,
  bumpPostLikes,
  deleteCalendar,
  deleteMyAccount,
  fetchAvailableSlots,
  fetchBlocks,
  fetchCalendar,
  fetchCommunityPosts,
  fetchJobs,
  fetchMarketItems,
  fetchProfile,
  fetchTeamFavorites,
  fetchTechnicians,
  insertComment,
  insertCommunityPost,
  insertJob,
  insertMarketItem,
  insertReport,
  insertScoutRequest,
  removeBlock,
  removeTeamFavorite,
  setAvailableSlot,
  setCalendarPaid,
  setMarketStatus,
  updateAccountMeta,
  uploadImage,
  upsertCalendar,
  upsertProfile,
  upsertTechnician,
} from '../lib/db';
import { Platform } from 'react-native';
import {
  authErrorMessage,
  isProviderEnabled,
  oauthGuidance,
  SocialProvider,
  SUPABASE_PROJECT_REF,
  supabase,
} from '../lib/supabase';
import {
  AppNotification,
  AuthProvider,
  CommunityCategory,
  CommunityPost,
  FeedMode,
  JobPost,
  MarketCategory,
  MarketListing,
  MarketStatus,
  NotificationKind,
  Region,
  ReportItem,
  ReportReason,
  ReportTarget,
  ShiftEntry,
  TechnicianProfile,
  TradeFilter,
  TradeKind,
  UserAccount,
  UserRole,
  WorkerIntro,
} from '../types';
import { addDays, nowStamp, todayISO } from '../utils/date';

const STORAGE_KEY = 'gongjeongjob.local.v6';
const LEGACY_KEYS = ['gongjeongjob.state.v5', 'gongjeongjob.state.v4', 'gongjeongjob.state.v3'];

interface LocalShape {
  appliedIds: string[];
  notifications: AppNotification[];
  reports: ReportItem[];
  workerContacts: string[];
  quietHours: boolean;
  guest: boolean;
  lastAccount: UserAccount | null;
  profile: TechnicianProfile;
  guestShifts: ShiftEntry[];
  /** 내가 공개한 빈 날짜 (역매칭) — 서버 available_slots 와 같이 쓴다 */
  myAvailableDates: string[];
  /** 내 팀 즐찾 기술자 id */
  teamIds: string[];
  teamNames: Record<string, string>;
}

export interface CommunityPostInput {
  category: CommunityCategory;
  trade: TradeKind;
  title: string;
  body: string;
}

export interface MarketListingInput {
  title: string;
  category: MarketCategory;
  trade: TradeKind;
  region: Region;
  district: string;
  price: number;
  negotiable?: boolean;
  description: string;
  status: MarketStatus;
  imageUrls?: string[];
}

export interface ReportInput {
  target: ReportTarget;
  targetName: string;
  reason: ReportReason;
  detail: string;
  jobId?: string;
  jobTitle?: string;
  targetId?: string;
  targetAuthorId?: string;
}

export interface SignupInput {
  email: string;
  password: string;
  role: UserRole;
  name: string;
  phone: string;
  trades: TradeKind[];
  years?: number;
  regions: string[];
  businessName?: string;
  businessNumber?: string;
  businessVerified?: boolean;
  provider?: AuthProvider;
}

type AuthResult = { ok: boolean; error?: string; needsConfirm?: boolean };

export interface AppContextValue extends LocalShape {
  ready: boolean;
  authBusy: boolean;
  authError: string | null;
  sessionUserId: string | null;
  account: UserAccount | null;
  jobs: JobPost[];
  workerIntros: WorkerIntro[];
  myWorkerIntro: WorkerIntro | null;
  myWorkerIntros: WorkerIntro[];
  myJobs: JobPost[];
  communityPosts: CommunityPost[];
  marketListings: MarketListing[];
  shifts: ShiftEntry[];
  feedTrade: TradeFilter;
  setFeedTrade: (trade: TradeFilter) => void;
  feedQuery: string;
  setFeedQuery: (query: string) => void;
  feedMode: FeedMode;
  setFeedMode: (mode: FeedMode) => void;
  unreadCount: number;
  isApplied: (jobId: string) => boolean;
  toggleApply: (jobId: string) => boolean;
  addJob: (job: JobPost) => Promise<void>;
  saveWorkerIntro: (intro: WorkerIntro) => Promise<void>;
  isWorkerRequested: (workerId: string) => boolean;
  requestWorkerContact: (worker: WorkerIntro) => void;
  /* ── 역매칭 빈 날짜 ── */
  myAvailableDates: string[];
  isDateOpen: (date: string) => boolean;
  toggleAvailableDate: (date: string) => void;
  /* ── 내 팀 ── */
  teamIds: string[];
  teamMembers: { id: string; name: string; worker: WorkerIntro | null }[];
  isTeamMember: (workerId: string) => boolean;
  toggleTeamMember: (worker: WorkerIntro) => void;
  addCommunityPost: (input: CommunityPostInput) => Promise<CommunityPost | null>;
  togglePostLike: (postId: string) => void;
  addPostComment: (postId: string, body: string) => Promise<void>;
  addMarketListing: (input: MarketListingInput) => Promise<MarketListing | null>;
  updateMarketStatus: (listingId: string, status: MarketStatus) => Promise<void>;
  quietHours: boolean;
  setQuietHours: (next: boolean) => void;
  saveShift: (entry: ShiftEntry) => Promise<void>;
  deleteShift: (id: string) => Promise<void>;
  togglePaid: (id: string) => Promise<void>;
  updateProfile: (patch: Partial<TechnicianProfile>) => void;
  resetDemo: () => void;
  signIn: (account: UserAccount) => void;
  signOut: () => Promise<void>;
  continueAsGuest: () => void;
  exitGuest: () => void;
  /** 비로그인 상태에서 계정이 필요한 동작을 누르면 로그인 모달을 연다 */
  loginPrompt: { message: string } | null;
  requestLogin: (message?: string) => void;
  closeLoginPrompt: () => void;
  requireLogin: (message?: string) => boolean;
  updateAccount: (patch: Partial<UserAccount>) => Promise<void>;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  addNotification: (input: { kind: NotificationKind; title: string; body: string; jobId?: string }) => void;
  submitReport: (input: ReportInput) => Promise<ReportItem>;
  toast: string | null;
  showToast: (message: string) => void;
  /* ── 인증(서버) ── */
  signUpWithEmail: (input: SignupInput) => Promise<AuthResult>;
  signInWithEmail: (email: string, password: string) => Promise<AuthResult>;
  signInWithOAuth: (provider: SocialProvider, role?: UserRole) => Promise<AuthResult>;
  completeOnboarding: (input: Omit<SignupInput, 'email' | 'password'>) => Promise<AuthResult>;
  deleteAccount: () => Promise<AuthResult>;
  /* ── 신고 · 차단 ── */
  blockUser: (userId: string, name?: string) => Promise<void>;
  unblockUser: (userId: string) => Promise<void>;
  blockedIds: string[];
  blockedUsers: { id: string; name: string }[];
  reportContent: (input: {
    targetType: 'post' | 'comment' | 'listing' | 'job' | 'worker' | 'contractor';
    targetId: string;
    targetAuthorId?: string;
    targetName: string;
    reason: string;
    detail?: string;
  }) => Promise<void>;
  uploadPhoto: (uri: string) => Promise<string>;
  refresh: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function normalizeJob(job: JobPost): JobPost {
  return {
    ...job,
    trade: normalizeTrade(job.trade),
    payUnit: job.payType === '도급' ? (job.payUnit ?? '㎡') : undefined,
    siteChecks: job.siteChecks ?? [],
  };
}

function normalizeShift(entry: ShiftEntry): ShiftEntry {
  return { ...entry, trade: normalizeTrade(entry.trade) };
}

function normalizeProfile(profile: TechnicianProfile): TechnicianProfile {
  const trades =
    Array.isArray(profile.trades) && profile.trades.length
      ? profile.trades.map((trade) => normalizeTrade(trade))
      : (['타일'] as TechnicianProfile['trades']);
  return {
    ...seedProfile,
    ...profile,
    trades,
    tradeTools: profile.tradeTools ?? { 타일: profile.tools ?? seedProfile.tools },
  };
}

interface AccountMeta {
  role?: UserRole;
  name?: string;
  phone?: string;
  trades?: TradeKind[];
  years?: number;
  regions?: string[];
  business_name?: string;
  business_number?: string;
  business_verified?: boolean;
  handle?: string;
  provider?: AuthProvider;
}

export function accountFromUser(user: User, fallback?: UserAccount | null): UserAccount {
  const meta = (user.user_metadata ?? {}) as AccountMeta;
  const emailName = (user.email ?? 'member').split('@')[0] ?? 'member';
  const provider: AuthProvider =
    meta.provider ??
    ((user.app_metadata?.provider as AuthProvider | undefined) === 'email'
      ? 'email'
      : ((user.app_metadata?.provider as AuthProvider | undefined) ?? 'email'));
  return {
    id: user.id,
    role: meta.role ?? fallback?.role ?? 'technician',
    name: meta.name ?? fallback?.name ?? emailName,
    handle: meta.handle ?? fallback?.handle ?? `@${emailName.slice(0, 14)}`,
    phone: meta.phone ?? fallback?.phone ?? '',
    provider,
    phoneVerified: Boolean(meta.phone ?? fallback?.phone),
    trades: (meta.trades as TradeKind[] | undefined) ?? fallback?.trades ?? [],
    years: meta.years ?? fallback?.years,
    regions: (meta.regions as string[] | undefined) ?? fallback?.regions ?? [],
    businessName: meta.business_name ?? fallback?.businessName,
    businessNumber: meta.business_number ?? fallback?.businessNumber,
    businessVerified: meta.business_verified ?? fallback?.businessVerified,
    agreedTerms: true,
    agreedPrivacy: true,
    agreedLocation: true,
    createdAt: user.created_at ? user.created_at.slice(0, 19) : nowStamp(),
  };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [sessionUserId, setSessionUserId] = useState<string | null>(null);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [lastAccount, setLastAccount] = useState<UserAccount | null>(null);
  const [guest, setGuest] = useState(false);

  const [jobs, setJobs] = useState<JobPost[]>([]);
  const [workerIntros, setWorkerIntros] = useState<WorkerIntro[]>([]);
  const [communityPosts, setCommunityPosts] = useState<CommunityPost[]>([]);
  const [marketListings, setMarketListings] = useState<MarketListing[]>([]);
  const [shifts, setShifts] = useState<ShiftEntry[]>([]);
  const [guestShifts, setGuestShifts] = useState<ShiftEntry[]>(seedShifts);
  const [appliedIds, setAppliedIds] = useState<string[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [workerContacts, setWorkerContacts] = useState<string[]>([]);
  const [myAvailableDates, setMyAvailableDates] = useState<string[]>([]);
  const [slotMap, setSlotMap] = useState<Record<string, string[]>>({});
  const [teamIds, setTeamIds] = useState<string[]>([]);
  const [teamNames, setTeamNames] = useState<Record<string, string>>({});
  const [quietHours, setQuietHoursState] = useState(true);
  const [profile, setProfile] = useState<TechnicianProfile>(seedProfile);
  const [blockedIds, setBlockedIds] = useState<string[]>([]);
  const [blockedNames, setBlockedNames] = useState<Record<string, string>>({});
  const [feedTrade, setFeedTrade] = useState<TradeFilter>('전체');
  const [feedQuery, setFeedQuery] = useState('');
  const [feedMode, setFeedMode] = useState<FeedMode>('jobs');
  const [loginPrompt, setLoginPrompt] = useState<{ message: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const localLoaded = useRef(false);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  /* ── 로컬 저장소(기기 설정·알림·지원 내역) 복원 ── */
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        let raw = await AsyncStorage.getItem(STORAGE_KEY);
        for (const key of LEGACY_KEYS) {
          if (raw) break;
          raw = await AsyncStorage.getItem(key);
        }
        if (raw && mounted) {
          const saved = JSON.parse(raw) as Partial<LocalShape>;
          if (Array.isArray(saved.appliedIds)) setAppliedIds(saved.appliedIds);
          if (Array.isArray(saved.notifications)) setNotifications(saved.notifications);
          if (Array.isArray(saved.reports)) setReports(saved.reports);
          if (Array.isArray(saved.workerContacts)) setWorkerContacts(saved.workerContacts);
          if (Array.isArray(saved.myAvailableDates)) setMyAvailableDates(saved.myAvailableDates);
          if (Array.isArray(saved.teamIds)) setTeamIds(saved.teamIds);
          if (saved.teamNames && typeof saved.teamNames === 'object') setTeamNames(saved.teamNames);
          if (typeof saved.quietHours === 'boolean') setQuietHoursState(saved.quietHours);
          if (saved.guest) setGuest(true);
          if (saved.lastAccount) setLastAccount(saved.lastAccount);
          if (saved.profile) setProfile(normalizeProfile(saved.profile));
          if (Array.isArray(saved.guestShifts) && saved.guestShifts.length) {
            setGuestShifts(saved.guestShifts.map(normalizeShift));
          }
        }
      } catch {
        // 저장소를 쓸 수 없는 환경(웹 시크릿 모드 등)에서는 메모리 상태만 사용
      } finally {
        localLoaded.current = true;
      }
    })();
    return () => {
      mounted = false;
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!localLoaded.current) return;
    const payload: LocalShape = {
      appliedIds,
      notifications,
      reports,
      workerContacts,
      quietHours,
      guest,
      lastAccount,
      profile,
      guestShifts,
      myAvailableDates,
      teamIds,
      teamNames,
    };
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(payload)).catch(() => undefined);
  }, [appliedIds, notifications, reports, workerContacts, quietHours, guest, lastAccount, profile, guestShifts, myAvailableDates, teamIds, teamNames]);

  /* ── 서버 데이터 로딩 ── */
  const loadPublic = useCallback(async () => {
    const [jobRows, techRows, postRows, marketRows, slotRows] = await Promise.all([
      fetchJobs().catch(() => null),
      fetchTechnicians().catch(() => null),
      fetchCommunityPosts().catch(() => null),
      fetchMarketItems().catch(() => null),
      fetchAvailableSlots().catch(() => null),
    ]);
    if (slotRows) {
      const map: Record<string, string[]> = {};
      slotRows.forEach((row) => {
        if (!row?.user_id || !row?.work_date) return;
        map[row.user_id] = [...(map[row.user_id] ?? []), row.work_date];
      });
      setSlotMap(map);
    }
    if (jobRows && jobRows.length) setJobs(jobRows.map(normalizeJob));
    else setJobs((prev) => (prev.length ? prev : seedJobs.map(normalizeJob)));
    if (techRows && techRows.length) setWorkerIntros(techRows);
    else setWorkerIntros((prev) => (prev.length ? prev : seedWorkerIntros));
    if (postRows) setCommunityPosts(postRows.length ? postRows : seedCommunityPosts);
    else setCommunityPosts((prev) => (prev.length ? prev : seedCommunityPosts));
    if (marketRows) setMarketListings(marketRows.length ? marketRows : seedMarketListings);
    else setMarketListings((prev) => (prev.length ? prev : seedMarketListings));
  }, []);

  const loadMine = useCallback(async (userId: string) => {
    const [calendar, blocks, profileRow, teamRows, slotRows] = await Promise.all([
      fetchCalendar(userId).catch(() => null),
      fetchBlocks(userId).catch(() => null),
      fetchProfile(userId).catch(() => null),
      fetchTeamFavorites(userId).catch(() => null),
      fetchAvailableSlots().catch(() => null),
    ]);
    if (calendar) setShifts(calendar.map(normalizeShift));
    if (blocks) setBlockedIds(blocks);
    if (teamRows) {
      setTeamIds(teamRows.map((row) => row.technician_id));
      setTeamNames(
        teamRows.reduce<Record<string, string>>((acc, row) => {
          if (row.technician_name) acc[row.technician_id] = row.technician_name;
          return acc;
        }, {}),
      );
    }
    if (slotRows) {
      const map: Record<string, string[]> = {};
      slotRows.forEach((row) => {
        if (!row?.user_id || !row?.work_date) return;
        map[row.user_id] = [...(map[row.user_id] ?? []), row.work_date];
      });
      setSlotMap(map);
      setMyAvailableDates([...(map[userId] ?? [])].sort());
    }
    if (profileRow) {
      setProfile((prev) =>
        normalizeProfile({
          ...prev,
          name: profileRow.nickname || prev.name,
          trades: profileRow.trade ? [normalizeTrade(profileRow.trade as TradeKind)] : prev.trades,
          years: profileRow.career_years ?? prev.years,
          regions: profileRow.region ? profileRow.region.split(',') : prev.regions,
        }),
      );
    }
  }, []);

  const refresh = useCallback(async () => {
    await loadPublic();
    if (sessionUserId) await loadMine(sessionUserId);
  }, [loadMine, loadPublic, sessionUserId]);

  const applySession = useCallback(
    async (session: Session | null) => {
      if (!session?.user) {
        setSessionUserId(null);
        setAccount(null);
        setBlockedIds([]);
        setShifts([]);
        return;
      }
      const next = accountFromUser(session.user);
      setSessionUserId(session.user.id);
      setAccount(next);
      setLastAccount(next);
      setGuest(false);
      await loadMine(session.user.id);
    },
    [loadMine],
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!active) return;
        await applySession(data.session ?? null);
        // 로그인 벽 없이 바로 구인구직 피드로 진입 — 비로그인 방문자는 둘러보기(guest) 상태
        if (!data.session?.user) setGuest(true);
        await loadPublic();
      } finally {
        // 세션 확인이 끝날 때까지 스플래시를 유지해 로그인 화면이 잠깐 스쳐 보이지 않게 한다
        if (active) setReady(true);
      }
    })();

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      void applySession(session ?? null);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [applySession, loadPublic]);

  /* ── 파생 목록 (차단 필터 · 내 글 표시) ── */
  const visibleJobs = useMemo(
    () =>
      jobs
        .filter((job) => !job.authorId || !blockedIds.includes(job.authorId))
        .map((job) => ({ ...job, isMine: !!job.authorId && job.authorId === sessionUserId })),
    [jobs, blockedIds, sessionUserId],
  );

  const visibleWorkers = useMemo(
    () =>
      workerIntros
        .filter((intro) => !intro.authorId || !blockedIds.includes(intro.authorId))
        .map((intro) => {
          const mine = !!intro.authorId && intro.authorId === sessionUserId;
          const today = todayISO();
          const merged = new Set<string>([
            ...(intro.availableDates ?? []),
            ...((intro.authorId ? slotMap[intro.authorId] : undefined) ?? []),
            ...(mine ? myAvailableDates : []),
          ]);
          let availableDates = Array.from(merged)
            .filter((date) => date >= today)
            .sort();
          // 역매칭 빈 날짜를 따로 켜지 않았으면, 자기소개에 적은 출역 가능 기간을 그대로 쓴다
          if (!availableDates.length && intro.availableFrom) {
            const start = intro.availableFrom > today ? intro.availableFrom : today;
            const span = Math.max(1, Math.min(intro.availableDays ?? 1, 7));
            availableDates = Array.from({ length: span }, (_, i) => addDays(start, i)).filter(
              (date) => date <= addDays(today, 6),
            );
          }
          return { ...intro, isMine: mine, availableDates };
        }),
    [workerIntros, blockedIds, sessionUserId, slotMap, myAvailableDates],
  );

  const visiblePosts = useMemo(
    () =>
      communityPosts
        .filter((post) => !post.authorId || !blockedIds.includes(post.authorId))
        .map((post) => {
          const mine = !!post.authorId && post.authorId === sessionUserId;
          return {
            ...post,
            isMine: mine,
            authorBadge:
              post.authorBadge ||
              (post.category === '현장 팁' ? '현장 팁 공유' : post.category === '체불·노쇼 주의' ? '안전 정보' : '시공 질문'),
          };
        }),
    [communityPosts, blockedIds, sessionUserId],
  );

  const visibleListings = useMemo(
    () =>
      marketListings
        .filter((item) => !item.authorId || !blockedIds.includes(item.authorId))
        .map((item) => ({ ...item, isMine: !!item.authorId && item.authorId === sessionUserId })),
    [marketListings, blockedIds, sessionUserId],
  );

  const myWorkerIntros = useMemo(
    () => visibleWorkers.filter((intro) => intro.isMine),
    [visibleWorkers],
  );
  const myWorkerIntro = useMemo(() => myWorkerIntros[0] ?? null, [myWorkerIntros]);

  const myJobs = useMemo(() => visibleJobs.filter((job) => job.isMine), [visibleJobs]);

  const isApplied = useCallback((jobId: string) => appliedIds.includes(jobId), [appliedIds]);

  const toggleApply = useCallback((jobId: string) => {
    let next = false;
    setAppliedIds((prev) => {
      next = !prev.includes(jobId);
      return next ? [...prev, jobId] : prev.filter((id) => id !== jobId);
    });
    return next;
  }, []);

  const authorName = useCallback(
    () =>
      account
        ? account.role === 'contractor'
          ? account.businessName || account.name
          : account.name
        : profile.name,
    [account, profile.name],
  );

  const requestLogin = useCallback((message = '로그인 후 이용할 수 있어요.') => {
    setLoginPrompt({ message });
  }, []);

  const closeLoginPrompt = useCallback(() => setLoginPrompt(null), []);

  const requireLogin = useCallback(
    (message = '로그인 후 이용할 수 있어요.') => {
      if (sessionUserId) return true;
      setLoginPrompt({ message });
      return false;
    },
    [sessionUserId],
  );

  // 로그인에 성공하면 열려 있던 로그인 모달을 자동으로 닫는다
  useEffect(() => {
    if (sessionUserId) setLoginPrompt(null);
  }, [sessionUserId]);

  /* ── 쓰기 ── */
  const addJob = useCallback(
    async (job: JobPost) => {
      if (!requireLogin('공고를 올리려면 로그인이 필요해요.')) return;
      const withAuthor: JobPost = { ...job, authorId: sessionUserId ?? undefined };
      setJobs((prev) => [{ ...withAuthor, isMine: true }, ...prev]);
      try {
        const saved = await insertJob(withAuthor, sessionUserId!);
        setJobs((prev) => prev.map((item) => (item.id === job.id ? { ...saved, isMine: true } : item)));
      } catch (error) {
        showToast(`공고 저장에 실패했어요: ${(error as Error).message}`);
      }
    },
    [requireLogin, sessionUserId, showToast],
  );

  const saveWorkerIntro = useCallback(
    async (intro: WorkerIntro) => {
      if (!requireLogin('자기소개를 올리려면 로그인이 필요해요.')) return;
      setWorkerIntros((prev) => {
        const exists = prev.some((item) => item.id === intro.id);
        return exists
          ? prev.map((item) => (item.id === intro.id ? { ...intro, isMine: true } : item))
          : [{ ...intro, isMine: true }, ...prev];
      });
      try {
        const saved = await upsertTechnician({ ...intro, authorId: sessionUserId ?? undefined }, sessionUserId!);
        setWorkerIntros((prev) => {
          const withoutLocal = prev.filter((item) => item.id !== intro.id && item.id !== saved.id);
          return [{ ...saved, isMine: true }, ...withoutLocal];
        });
      } catch (error) {
        showToast(`자기소개 저장에 실패했어요: ${(error as Error).message}`);
      }
    },
    [requireLogin, sessionUserId, showToast],
  );

  const isWorkerRequested = useCallback(
    (workerId: string) => workerContacts.includes(workerId),
    [workerContacts],
  );

  const requestWorkerContact = useCallback(
    (worker: WorkerIntro) => {
      setWorkerContacts((prev) => (prev.includes(worker.id) ? prev : [...prev, worker.id]));
      if (sessionUserId) {
        void insertScoutRequest({
          contractorId: sessionUserId,
          technicianId: worker.id,
          technicianUserId: worker.authorId ?? null,
          technicianName: worker.name,
          message: '섭외·연락 요청',
        }).catch(() => undefined);
      }
    },
    [sessionUserId],
  );

  /* ── 역매칭: 내 빈 날짜 공개 토글 ── */
  const isDateOpen = useCallback((date: string) => myAvailableDates.includes(date), [myAvailableDates]);

  const toggleAvailableDate = useCallback(
    (date: string) => {
      if (!sessionUserId) {
        setLoginPrompt({ message: '로그인하면 이번 주 빈 날짜를 공개하고 발주처 섭외 요청을 받을 수 있어요.' });
        return;
      }
      const open = !myAvailableDates.includes(date);
      setMyAvailableDates((prev) => (open ? [...prev, date].sort() : prev.filter((item) => item !== date)));
      setSlotMap((prev) => {
        const mine = prev[sessionUserId] ?? [];
        const next = open
          ? Array.from(new Set([...mine, date])).sort()
          : mine.filter((item) => item !== date);
        return { ...prev, [sessionUserId]: next };
      });
      void setAvailableSlot(sessionUserId, date, open).catch((error) => {
        showToast(`빈 날짜 저장에 실패했어요: ${(error as Error).message}`);
      });
    },
    [myAvailableDates, sessionUserId, showToast],
  );

  /* ── 내 팀 즐겨찾기 ── */
  const isTeamMember = useCallback((workerId: string) => teamIds.includes(workerId), [teamIds]);

  const toggleTeamMember = useCallback(
    (worker: WorkerIntro) => {
      if (!requireLogin('내 팀에 추가하려면 로그인이 필요해요.')) return;
      const member = teamIds.includes(worker.id);
      setTeamIds((prev) => (member ? prev.filter((id) => id !== worker.id) : [...prev, worker.id]));
      setTeamNames((prev) => ({ ...prev, [worker.id]: worker.name }));
      showToast(
        member
          ? `${worker.name}님을 내 팀에서 뺐어요.`
          : `${worker.name}님을 내 팀에 추가했어요. 새 공고를 팀에게 먼저 공개할 수 있습니다.`,
      );
      if (sessionUserId) {
        const run = member
          ? removeTeamFavorite(sessionUserId, worker.id)
          : addTeamFavorite(sessionUserId, worker.id, worker.name);
        void run.catch(() => undefined);
      }
    },
    [requireLogin, sessionUserId, showToast, teamIds],
  );

  const teamMembers = useMemo(
    () =>
      teamIds.map((id) => {
        const worker = visibleWorkers.find((item) => item.id === id) ?? null;
        return { id, name: worker?.name ?? teamNames[id] ?? '기술자', worker };
      }),
    [teamIds, visibleWorkers, teamNames],
  );

  const addCommunityPost = useCallback(
    async (input: CommunityPostInput) => {
      if (!requireLogin('글을 쓰려면 로그인이 필요해요.')) return null;
      try {
        const saved = await insertCommunityPost(input, {
          id: sessionUserId!,
          name: account?.role === 'contractor' ? account.businessName || account.name : authorName(),
        });
        setCommunityPosts((prev) => [saved, ...prev]);
        return saved;
      } catch (error) {
        showToast(`글 등록에 실패했어요: ${(error as Error).message}`);
        return null;
      }
    },
    [account, authorName, requireLogin, sessionUserId, showToast],
  );

  const togglePostLike = useCallback(
    (postId: string) => {
      const target = communityPosts.find((post) => post.id === postId);
      const delta: 1 | -1 = target?.liked ? -1 : 1;
      setCommunityPosts((prev) =>
        prev.map((post) =>
          post.id === postId
            ? { ...post, liked: !post.liked, likes: Math.max(0, post.likes + (post.liked ? -1 : 1)) }
            : post,
        ),
      );
      if (sessionUserId) void bumpPostLikes(postId, delta).catch(() => undefined);
    },
    [communityPosts, sessionUserId],
  );

  const addPostComment = useCallback(
    async (postId: string, body: string) => {
      const text = body.trim();
      if (!text) return;
      if (!requireLogin('댓글을 쓰려면 로그인이 필요해요.')) return;
      try {
        await insertComment(postId, text, { id: sessionUserId!, name: authorName() });
        setCommunityPosts((prev) =>
          prev.map((post) =>
            post.id === postId
              ? {
                  ...post,
                  comments: [
                    ...post.comments,
                    {
                      id: newId('cmc'),
                      authorId: sessionUserId ?? undefined,
                      author: authorName(),
                      body: text,
                      createdAt: nowStamp(),
                      isMine: true,
                    },
                  ],
                }
              : post,
          ),
        );
      } catch (error) {
        showToast(`댓글 등록에 실패했어요: ${(error as Error).message}`);
      }
    },
    [authorName, requireLogin, sessionUserId, showToast],
  );

  const addMarketListing = useCallback(
    async (input: MarketListingInput) => {
      if (!requireLogin('장터에 글을 올리려면 로그인이 필요해요.')) return null;
      try {
        const saved = await insertMarketItem({ ...input, imageUrls: input.imageUrls ?? [] }, {
          id: sessionUserId!,
          name: authorName(),
        });
        setMarketListings((prev) => [saved, ...prev]);
        return saved;
      } catch (error) {
        showToast(`장터 등록에 실패했어요: ${(error as Error).message}`);
        return null;
      }
    },
    [authorName, requireLogin, sessionUserId, showToast],
  );

  const updateMarketStatus = useCallback(
    async (listingId: string, status: MarketStatus) => {
      setMarketListings((prev) =>
        prev.map((listing) => (listing.id === listingId ? { ...listing, status } : listing)),
      );
      try {
        await setMarketStatus(listingId, status);
      } catch (error) {
        showToast(`상태 변경에 실패했어요: ${(error as Error).message}`);
      }
    },
    [showToast],
  );

  const setQuietHours = useCallback((next: boolean) => setQuietHoursState(next), []);

  const saveShift = useCallback(
    async (entry: ShiftEntry) => {
      if (!sessionUserId) {
        setGuestShifts((prev) => {
          const exists = prev.some((item) => item.id === entry.id);
          return exists ? prev.map((item) => (item.id === entry.id ? entry : item)) : [...prev, entry];
        });
        return;
      }
      try {
        const saved = await upsertCalendar(entry, sessionUserId);
        setShifts((prev) => {
          const exists = prev.some((item) => item.id === saved.id);
          return exists ? prev.map((item) => (item.id === saved.id ? saved : item)) : [...prev, saved];
        });
      } catch (error) {
        showToast(`공수 저장에 실패했어요: ${(error as Error).message}`);
      }
    },
    [sessionUserId, showToast],
  );

  const deleteShift = useCallback(
    async (id: string) => {
      if (!sessionUserId) {
        setGuestShifts((prev) => prev.filter((item) => item.id !== id));
        return;
      }
      setShifts((prev) => prev.filter((item) => item.id !== id));
      try {
        await deleteCalendar(id);
      } catch (error) {
        showToast(`삭제에 실패했어요: ${(error as Error).message}`);
      }
    },
    [sessionUserId, showToast],
  );

  const togglePaid = useCallback(
    async (id: string) => {
      const target = shifts.find((item) => item.id === id);
      const nextPaid = !target?.paid;
      if (!sessionUserId) {
        setGuestShifts((prev) => prev.map((item) => (item.id === id ? { ...item, paid: !item.paid } : item)));
        return;
      }
      setShifts((prev) => prev.map((item) => (item.id === id ? { ...item, paid: nextPaid } : item)));
      try {
        await setCalendarPaid(id, nextPaid);
      } catch (error) {
        showToast(`정산 상태 변경에 실패했어요: ${(error as Error).message}`);
      }
    },
    [sessionUserId, shifts, showToast],
  );

  const updateProfile = useCallback((patch: Partial<TechnicianProfile>) => {
    setProfile((prev) => ({ ...prev, ...patch }));
  }, []);

  const updateAccount = useCallback(
    async (patch: Partial<UserAccount>) => {
      setAccount((prev) => (prev ? { ...prev, ...patch } : prev));
      setLastAccount((prev) => (prev ? { ...prev, ...patch } : prev));
      if (!sessionUserId) return;
      try {
        await updateAccountMeta({
          name: patch.name,
          phone: patch.phone,
          business_name: patch.businessName,
          business_number: patch.businessNumber,
          business_verified: patch.businessVerified,
          trades: patch.trades,
          years: patch.years,
          regions: patch.regions,
        });
        if (patch.name) await upsertProfile(sessionUserId, { nickname: patch.name });
      } catch (error) {
        showToast(`계정 정보 저장에 실패했어요: ${(error as Error).message}`);
      }
    },
    [sessionUserId, showToast],
  );

  /* ── 인증 ── */
  const signUpWithEmail = useCallback(
    async (input: SignupInput): Promise<AuthResult> => {
      setAuthBusy(true);
      setAuthError(null);
      try {
        const { data, error } = await supabase.auth.signUp({
          email: input.email.trim(),
          password: input.password,
          options: {
            emailRedirectTo: 'https://pcps9479.github.io/gongjeongjob/',
            data: {
              role: input.role,
              name: input.name,
              phone: input.phone,
              trades: input.trades,
              years: input.years,
              regions: input.regions,
              business_name: input.businessName,
              business_number: input.businessNumber,
              business_verified: input.businessVerified,
              provider: input.provider ?? 'email',
              handle: `@${input.email.trim().split('@')[0]?.slice(0, 14)}`,
            },
          },
        });
        if (error) throw error;
        if (!data.session) {
          return { ok: false, needsConfirm: true, error: '가입 확인 메일을 보냈어요. 메일의 링크를 누르면 로그인됩니다.' };
        }
        const next = accountFromUser(data.session.user);
        setAccount(next);
        setLastAccount(next);
        setGuest(false);
        setSessionUserId(data.session.user.id);
        await upsertProfile(data.session.user.id, {
          nickname: input.name,
          trade: input.trades[0] ?? null,
          region: input.regions.join(','),
          career_years: input.years ?? null,
        }).catch(() => undefined);
        await loadMine(data.session.user.id);
        return { ok: true };
      } catch (error) {
        const message = authErrorMessage(error);
        setAuthError(message);
        return { ok: false, error: message };
      } finally {
        setAuthBusy(false);
      }
    },
    [loadMine],
  );

  const signInWithEmail = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      if (data.session) {
        const next = accountFromUser(data.session.user);
        setAccount(next);
        setLastAccount(next);
        setGuest(false);
        setSessionUserId(data.session.user.id);
      }
      return { ok: true };
    } catch (error) {
      const message = authErrorMessage(error);
      setAuthError(message);
      return { ok: false, error: message };
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signInWithOAuth = useCallback(async (provider: SocialProvider, role?: UserRole): Promise<AuthResult> => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const label = provider === 'kakao' ? '카카오' : provider === 'google' ? '구글' : '네이버';
      const enabled = provider === 'naver' ? false : await isProviderEnabled(provider);
      if (!enabled) {
        const message = oauthGuidance(provider);
        setAuthError(message);
        showToast(`${label} 로그인은 아직 준비 중이에요. 이메일 로그인을 이용해 주세요.`);
        return { ok: false, error: message };
      }
      const { data, error } = await supabase.auth.signInWithOAuth({
        // Supabase 는 kakao/google 을 기본 제공합니다. 네이버는 별도 OAuth 중계가 필요합니다.
        provider: provider === 'naver' ? ('naver' as 'kakao') : provider,
        options: {
          redirectTo: 'https://pcps9479.github.io/gongjeongjob/',
          skipBrowserRedirect: true,
          queryParams: role ? { role } : undefined,
        },
      });
      // provider 미설정이면 여기서 오류가 나므로, 화면을 떠나지 않고 안내 문구를 보여준다
      if (error) throw error;
      const url = data?.url;
      if (!url) throw new Error('no oauth url');
      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined') window.location.assign(url);
      } else {
        const { Linking } = await import('react-native');
        await Linking.openURL(url);
      }
      return { ok: true };
    } catch (error) {
      const message = oauthGuidance(provider);
      setAuthError(message);
      // eslint-disable-next-line no-console
      console.warn('[oauth]', (error as Error)?.message);
      return { ok: false, error: message };
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const completeOnboarding = useCallback(
    async (input: Omit<SignupInput, 'email' | 'password'>): Promise<AuthResult> => {
      if (!sessionUserId) return { ok: false, error: '로그인이 필요해요.' };
      setAuthBusy(true);
      try {
        await updateAccountMeta({
          role: input.role,
          name: input.name,
          phone: input.phone,
          trades: input.trades,
          years: input.years,
          regions: input.regions,
          business_name: input.businessName,
          business_number: input.businessNumber,
          business_verified: input.businessVerified,
          provider: input.provider,
        });
        await upsertProfile(sessionUserId, {
          nickname: input.name,
          trade: input.trades[0] ?? null,
          region: input.regions.join(','),
          career_years: input.years ?? null,
        }).catch(() => undefined);
        const { data } = await supabase.auth.getUser();
        if (data.user) setAccount(accountFromUser(data.user));
        return { ok: true };
      } catch (error) {
        const message = authErrorMessage(error);
        setAuthError(message);
        return { ok: false, error: message };
      } finally {
        setAuthBusy(false);
      }
    },
    [sessionUserId],
  );

  const deleteAccount = useCallback(async (): Promise<AuthResult> => {
    setAuthBusy(true);
    try {
      await deleteMyAccount();
      // 계정이 이미 삭제되어 로그아웃 API 는 401 이 되므로, 저장된 세션만 직접 지운다
      await AsyncStorage.removeItem(`sb-${SUPABASE_PROJECT_REF}-auth-token`).catch(() => undefined);
      setAccount(null);
      setSessionUserId(null);
      setGuest(true);
      setLastAccount(null);
      setBlockedIds([]);
      setShifts([]);
      setNotifications([]);
      setReports([]);
      setAppliedIds([]);
      setMyAvailableDates([]);
      setTeamIds([]);
      setTeamNames({});
      setSlotMap({});
      await AsyncStorage.removeItem(STORAGE_KEY).catch(() => undefined);
      return { ok: true };
    } catch (error) {
      const message = (error as Error).message || '탈퇴 처리에 실패했어요.';
      return { ok: false, error: message };
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signIn = useCallback((next: UserAccount) => {
    setAccount(next);
    setLastAccount(next);
    setGuest(false);
    setFeedMode('jobs');
    setFeedTrade('전체');
    if (!notifications.length) setNotifications(buildSeedNotifications(next.role));
  }, [notifications.length]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut().catch(() => undefined);
    setAccount(null);
    setSessionUserId(null);
    setGuest(true);
    setLoginPrompt(null);
    setNotifications([]);
    setBlockedIds([]);
    setShifts([]);
    setFeedMode('jobs');
    setMyAvailableDates([]);
    setTeamIds([]);
    setTeamNames({});
    setSlotMap({});
  }, []);

  const continueAsGuest = useCallback(() => {
    setAccount(null);
    setGuest(true);
    setNotifications([]);
    setFeedMode('jobs');
    setFeedTrade('전체');
    void loadPublic();
  }, [loadPublic]);

  const exitGuest = useCallback(() => setGuest(false), []);

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((item) => (item.id === id ? { ...item, read: true } : item)));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
  }, []);

  const addNotification = useCallback(
    (input: { kind: NotificationKind; title: string; body: string; jobId?: string }) => {
      const item: AppNotification = {
        id: newId('ntf'),
        kind: input.kind,
        title: input.title,
        body: input.body,
        at: nowStamp(),
        read: false,
        jobId: input.jobId,
      };
      setNotifications((prev) => [item, ...prev]);
    },
    [],
  );

  const submitReport = useCallback(
    async (input: ReportInput) => {
      const stamp = nowStamp();
      const dateKey = todayISO().replace(/-/g, '');
      const receiptNo = `R-${dateKey}-${Math.floor(1000 + Math.random() * 9000)}`;
      const item: ReportItem = {
        id: newId('rpt'),
        receiptNo,
        target: input.target,
        targetName: input.targetName,
        jobId: input.jobId,
        jobTitle: input.jobTitle,
        reason: input.reason,
        detail: input.detail.trim(),
        createdAt: stamp,
        status: '접수',
      };
      setReports((prev) => [item, ...prev]);
      if (sessionUserId) {
        await insertReport({
          reporterId: sessionUserId,
          targetType: input.target,
          targetId: input.targetId ?? input.jobId ?? 'unknown',
          targetAuthorId: input.targetAuthorId ?? null,
          reason: input.reason,
          detail: input.detail.trim(),
        }).catch(() => undefined);
      }
      return item;
    },
    [sessionUserId],
  );

  const reportContent = useCallback(
    async (input: {
      targetType: 'post' | 'comment' | 'listing' | 'job' | 'worker' | 'contractor';
      targetId: string;
      targetAuthorId?: string;
      targetName: string;
      reason: string;
      detail?: string;
    }) => {
      if (!requireLogin('신고하려면 로그인이 필요해요.')) return;
      const stamp = nowStamp();
      const dateKey = todayISO().replace(/-/g, '');
      const receiptNo = `R-${dateKey}-${Math.floor(1000 + Math.random() * 9000)}`;
      const item: ReportItem = {
        id: newId('rpt'),
        receiptNo,
        target: input.targetType === 'listing' || input.targetType === 'job' ? 'contractor' : 'worker',
        targetName: input.targetName,
        reason: input.reason as ReportReason,
        detail: input.detail?.trim() ?? '',
        createdAt: stamp,
        status: '접수',
      };
      setReports((prev) => [item, ...prev]);
      try {
        await insertReport({
          reporterId: sessionUserId!,
          targetType: input.targetType,
          targetId: input.targetId,
          targetAuthorId: input.targetAuthorId ?? null,
          reason: input.reason,
          detail: input.detail?.trim() ?? '',
        });
        showToast(`신고가 접수됐어요. 접수번호 ${receiptNo}`);
      } catch (error) {
        showToast(`신고 접수에 실패했어요: ${(error as Error).message}`);
      }
    },
    [requireLogin, sessionUserId, showToast],
  );

  const blockUser = useCallback(
    async (userId: string, name?: string) => {
      if (!requireLogin('차단하려면 로그인이 필요해요.')) return;
      if (userId === sessionUserId) {
        showToast('내 계정은 차단할 수 없어요.');
        return;
      }
      setBlockedIds((prev) => (prev.includes(userId) ? prev : [...prev, userId]));
      if (name) setBlockedNames((prev) => ({ ...prev, [userId]: name }));
      try {
        await addBlock(sessionUserId!, userId);
        showToast(`${name ?? '작성자'}님을 차단했어요. 피드에서 글과 댓글이 숨겨집니다.`);
      } catch (error) {
        showToast(`차단에 실패했어요: ${(error as Error).message}`);
      }
    },
    [requireLogin, sessionUserId, showToast],
  );

  const unblockUser = useCallback(
    async (userId: string) => {
      setBlockedIds((prev) => prev.filter((id) => id !== userId));
      if (!sessionUserId) return;
      try {
        await removeBlock(sessionUserId, userId);
        showToast('차단을 해제했어요.');
      } catch (error) {
        showToast(`차단 해제에 실패했어요: ${(error as Error).message}`);
      }
    },
    [sessionUserId, showToast],
  );

  const uploadPhoto = useCallback(
    async (uri: string) => {
      if (!requireLogin('사진을 올리려면 로그인이 필요해요.')) throw new Error('로그인이 필요해요.');
      return uploadImage(uri, sessionUserId!);
    },
    [requireLogin, sessionUserId],
  );

  const resetDemo = useCallback(() => {
    setAppliedIds([]);
    setReports([]);
    setWorkerContacts([]);
    setGuestShifts(seedShifts);
    AsyncStorage.removeItem(STORAGE_KEY).catch(() => undefined);
    void loadPublic();
  }, [loadPublic]);

  const unreadCount = useMemo(() => notifications.filter((item) => !item.read).length, [notifications]);
  const blockedUsers = useMemo(
    () => blockedIds.map((id) => ({ id, name: blockedNames[id] ?? '차단한 사용자' })),
    [blockedIds, blockedNames],
  );

  const effectiveShifts = sessionUserId ? shifts : guestShifts;

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      authBusy,
      authError,
      sessionUserId,
      jobs: visibleJobs,
      workerIntros: visibleWorkers,
      myWorkerIntro,
      myWorkerIntros,
      workerContacts,
      myJobs,
      appliedIds,
      shifts: effectiveShifts,
      guestShifts,
      profile,
      account,
      lastAccount,
      guest,
      notifications,
      reports,
      communityPosts: visiblePosts,
      marketListings: visibleListings,
      unreadCount,
      feedTrade,
      setFeedTrade,
      feedQuery,
      setFeedQuery,
      feedMode,
      setFeedMode,
      addCommunityPost,
      togglePostLike,
      addPostComment,
      addMarketListing,
      updateMarketStatus,
      quietHours,
      setQuietHours,
      isApplied,
      toggleApply,
      addJob,
      saveWorkerIntro,
      isWorkerRequested,
      requestWorkerContact,
      myAvailableDates,
      isDateOpen,
      toggleAvailableDate,
      teamIds,
      teamNames,
      teamMembers,
      isTeamMember,
      toggleTeamMember,
      saveShift,
      deleteShift,
      togglePaid,
      updateProfile,
      resetDemo,
      signIn,
      signOut,
      continueAsGuest,
      exitGuest,
      loginPrompt,
      requestLogin,
      closeLoginPrompt,
      requireLogin,
      updateAccount,
      markNotificationRead,
      markAllNotificationsRead,
      addNotification,
      submitReport,
      toast,
      showToast,
      signUpWithEmail,
      signInWithEmail,
      signInWithOAuth,
      completeOnboarding,
      deleteAccount,
      blockUser,
      unblockUser,
      blockedIds,
      blockedUsers,
      reportContent,
      uploadPhoto,
      refresh,
    }),
    [
      ready,
      authBusy,
      authError,
      sessionUserId,
      visibleJobs,
      visibleWorkers,
      myWorkerIntro,
      myWorkerIntros,
      workerContacts,
      myJobs,
      appliedIds,
      effectiveShifts,
      guestShifts,
      profile,
      account,
      lastAccount,
      guest,
      notifications,
      reports,
      visiblePosts,
      visibleListings,
      unreadCount,
      feedTrade,
      feedQuery,
      feedMode,
      addCommunityPost,
      togglePostLike,
      addPostComment,
      addMarketListing,
      updateMarketStatus,
      quietHours,
      setQuietHours,
      isApplied,
      toggleApply,
      addJob,
      saveWorkerIntro,
      isWorkerRequested,
      requestWorkerContact,
      myAvailableDates,
      isDateOpen,
      toggleAvailableDate,
      teamIds,
      teamNames,
      teamMembers,
      isTeamMember,
      toggleTeamMember,
      saveShift,
      deleteShift,
      togglePaid,
      updateProfile,
      resetDemo,
      signIn,
      signOut,
      continueAsGuest,
      exitGuest,
      loginPrompt,
      requestLogin,
      closeLoginPrompt,
      requireLogin,
      updateAccount,
      markNotificationRead,
      markAllNotificationsRead,
      addNotification,
      submitReport,
      toast,
      showToast,
      signUpWithEmail,
      signInWithEmail,
      signInWithOAuth,
      completeOnboarding,
      deleteAccount,
      blockUser,
      unblockUser,
      blockedIds,
      blockedUsers,
      reportContent,
      uploadPhoto,
      refresh,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
