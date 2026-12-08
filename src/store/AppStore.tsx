import AsyncStorage from '@react-native-async-storage/async-storage';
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
  AppNotification,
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
  WorkerIntro,
} from '../types';
import { nowStamp, todayISO } from '../utils/date';

const STORAGE_KEY = 'gongjeongjob.state.v5';
const LEGACY_KEYS = [
  'gongjeongjob.state.v4',
  'gongjeongjob.state.v3',
  'gongjeongjob.state.v2',
  'tilejob.state.v1',
];

interface PersistShape {
  myJobs: JobPost[];
  appliedIds: string[];
  shifts: ShiftEntry[];
  profile: TechnicianProfile;
  account: UserAccount | null;
  lastAccount: UserAccount | null;
  guest: boolean;
  notifications: AppNotification[];
  reports: ReportItem[];
  /** 내가 쓴 구직 자기소개 */
  myWorkerIntros: WorkerIntro[];
  /** 섭외·연락 요청을 보낸 기술자 자기소개 id */
  workerContacts: string[];
  /** 커뮤니티 글 (시드 + 내가 쓴 글) */
  communityPosts: CommunityPost[];
  /** 공구·자재 장터 글 (시드 + 내가 쓴 글) */
  marketListings: MarketListing[];
  /** 야간 방해금지 (22:00~06:00 알림 끄기) */
  quietHours: boolean;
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
}

export interface ReportInput {
  target: ReportTarget;
  targetName: string;
  reason: ReportReason;
  detail: string;
  jobId?: string;
  jobTitle?: string;
}

interface AppContextValue extends PersistShape {
  ready: boolean;
  jobs: JobPost[];
  /** 시드 + 내가 쓴 자기소개를 합친 기술자 구직 목록 */
  workerIntros: WorkerIntro[];
  /** 내 구직 자기소개 (없으면 null) */
  myWorkerIntro: WorkerIntro | null;
  feedTrade: TradeFilter;
  setFeedTrade: (trade: TradeFilter) => void;
  feedMode: FeedMode;
  setFeedMode: (mode: FeedMode) => void;
  unreadCount: number;
  isApplied: (jobId: string) => boolean;
  /** 지원/취소 토글 후 새 상태(true=지원함) 반환 */
  toggleApply: (jobId: string) => boolean;
  addJob: (job: JobPost) => void;
  /** 자기소개 등록·수정 (id 기준 upsert) */
  saveWorkerIntro: (intro: WorkerIntro) => void;
  isWorkerRequested: (workerId: string) => boolean;
  requestWorkerContact: (workerId: string) => void;
  /** 커뮤니티 글 작성 */
  addCommunityPost: (input: CommunityPostInput) => CommunityPost;
  togglePostLike: (postId: string) => void;
  addPostComment: (postId: string, body: string) => void;
  /** 장터 글 작성 */
  addMarketListing: (input: MarketListingInput) => MarketListing;
  updateMarketStatus: (listingId: string, status: MarketStatus) => void;
  /** 야간 방해금지 설정 */
  quietHours: boolean;
  setQuietHours: (next: boolean) => void;
  saveShift: (entry: ShiftEntry) => void;
  deleteShift: (id: string) => void;
  togglePaid: (id: string) => void;
  updateProfile: (patch: Partial<TechnicianProfile>) => void;
  resetDemo: () => void;
  /** 로그인 · 회원가입 완료 */
  signIn: (account: UserAccount) => void;
  /** 로그아웃 (최근 계정은 남겨 재로그인 가능) */
  signOut: () => void;
  /** 로그인 없이 둘러보기 */
  continueAsGuest: () => void;
  /** 둘러보기 종료 → 로그인 화면 */
  exitGuest: () => void;
  updateAccount: (patch: Partial<UserAccount>) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  /** 앱 안에서 발생한 이벤트(긴급 매칭 수락 등)를 알림함에 추가 */
  addNotification: (input: { kind: NotificationKind; title: string; body: string; jobId?: string }) => void;
  submitReport: (input: ReportInput) => ReportItem;
  toast: string | null;
  showToast: (message: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** 이전 버전(타일잡) 저장 데이터에 공정 필드를 채워 넣는다 */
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
  const trades = Array.isArray(profile.trades) && profile.trades.length
    ? profile.trades.map((trade) => normalizeTrade(trade))
    : (['타일'] as TechnicianProfile['trades']);
  return {
    ...seedProfile,
    ...profile,
    trades,
    tradeTools: profile.tradeTools ?? { 타일: profile.tools ?? seedProfile.tools },
  };
}

function normalizeWorkerIntro(intro: WorkerIntro): WorkerIntro {
  const trades = Array.isArray(intro.trades) && intro.trades.length
    ? intro.trades.map((trade) => normalizeTrade(trade))
    : (['타일'] as WorkerIntro['trades']);
  return {
    ...intro,
    trades,
    regions: Array.isArray(intro.regions) ? intro.regions : [],
    skills: Array.isArray(intro.skills) ? intro.skills : [],
    tools: Array.isArray(intro.tools) ? intro.tools : [],
    photos: Array.isArray(intro.photos) ? intro.photos : [],
    availableDays: intro.availableDays || 7,
    isMine: true,
  };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [myJobs, setMyJobs] = useState<JobPost[]>([]);
  const [appliedIds, setAppliedIds] = useState<string[]>([]);
  const [shifts, setShifts] = useState<ShiftEntry[]>(seedShifts);
  const [profile, setProfile] = useState<TechnicianProfile>(seedProfile);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [lastAccount, setLastAccount] = useState<UserAccount | null>(null);
  const [guest, setGuest] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [myWorkerIntros, setMyWorkerIntros] = useState<WorkerIntro[]>([]);
  const [workerContacts, setWorkerContacts] = useState<string[]>([]);
  const [communityPosts, setCommunityPosts] = useState<CommunityPost[]>(seedCommunityPosts);
  const [marketListings, setMarketListings] = useState<MarketListing[]>(seedMarketListings);
  const [quietHours, setQuietHoursState] = useState(true);
  const [feedTrade, setFeedTrade] = useState<TradeFilter>('전체');
  const [feedMode, setFeedMode] = useState<FeedMode>('jobs');
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2400);
  }, []);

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
          const saved = JSON.parse(raw) as Partial<PersistShape>;
          if (Array.isArray(saved.myJobs)) setMyJobs(saved.myJobs.map(normalizeJob));
          if (Array.isArray(saved.appliedIds)) setAppliedIds(saved.appliedIds);
          if (Array.isArray(saved.shifts) && saved.shifts.length) {
            setShifts(saved.shifts.map(normalizeShift));
          }
          if (saved.profile) setProfile(normalizeProfile(saved.profile));
          if (saved.account) setAccount(saved.account);
          if (saved.lastAccount) setLastAccount(saved.lastAccount);
          if (saved.guest) setGuest(true);
          if (Array.isArray(saved.notifications)) setNotifications(saved.notifications);
          if (Array.isArray(saved.reports)) setReports(saved.reports);
          if (Array.isArray(saved.myWorkerIntros)) {
            setMyWorkerIntros(saved.myWorkerIntros.map(normalizeWorkerIntro));
          }
          if (Array.isArray(saved.workerContacts)) setWorkerContacts(saved.workerContacts);
          if (Array.isArray(saved.communityPosts) && saved.communityPosts.length) {
            setCommunityPosts(saved.communityPosts);
          }
          if (Array.isArray(saved.marketListings) && saved.marketListings.length) {
            setMarketListings(saved.marketListings);
          }
          if (typeof saved.quietHours === 'boolean') setQuietHoursState(saved.quietHours);
        }
      } catch {
        // 저장소를 쓸 수 없는 환경(웹 시크릿 모드 등)에서는 메모리 상태만 사용
      } finally {
        if (mounted) setReady(true);
      }
    })();
    return () => {
      mounted = false;
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const payload: PersistShape = {
      myJobs,
      appliedIds,
      shifts,
      profile,
      account,
      lastAccount,
      guest,
      notifications,
      reports,
      myWorkerIntros,
      workerContacts,
      communityPosts,
      marketListings,
      quietHours,
    };
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(payload)).catch(() => undefined);
  }, [
    ready,
    myJobs,
    appliedIds,
    shifts,
    profile,
    account,
    lastAccount,
    guest,
    notifications,
    reports,
    myWorkerIntros,
    workerContacts,
    communityPosts,
    marketListings,
    quietHours,
  ]);

  const jobs = useMemo(() => [...myJobs, ...seedJobs], [myJobs]);

  const workerIntros = useMemo(() => [...myWorkerIntros, ...seedWorkerIntros], [myWorkerIntros]);
  const myWorkerIntro = useMemo(
    () => myWorkerIntros.find((item) => item.isMine) ?? myWorkerIntros[0] ?? null,
    [myWorkerIntros],
  );

  const isApplied = useCallback((jobId: string) => appliedIds.includes(jobId), [appliedIds]);

  const toggleApply = useCallback((jobId: string) => {
    let next = false;
    setAppliedIds((prev) => {
      next = !prev.includes(jobId);
      return next ? [...prev, jobId] : prev.filter((id) => id !== jobId);
    });
    return next;
  }, []);

  const addJob = useCallback((job: JobPost) => {
    setMyJobs((prev) => [job, ...prev]);
  }, []);

  const saveWorkerIntro = useCallback((intro: WorkerIntro) => {
    setMyWorkerIntros((prev) => {
      const exists = prev.some((item) => item.id === intro.id);
      return exists
        ? prev.map((item) => (item.id === intro.id ? { ...intro, isMine: true } : item))
        : [{ ...intro, isMine: true }, ...prev];
    });
  }, []);

  const isWorkerRequested = useCallback(
    (workerId: string) => workerContacts.includes(workerId),
    [workerContacts],
  );

  const requestWorkerContact = useCallback((workerId: string) => {
    setWorkerContacts((prev) => (prev.includes(workerId) ? prev : [...prev, workerId]));
  }, []);

  /** 작성자 표기: 발주처는 업체명, 기술자는 이름 */
  const authorName = account?.role === 'contractor'
    ? account.businessName || account.name || profile.name
    : account?.name || profile.name;
  const authorBadge = account?.role === 'contractor'
    ? '현장소장'
    : `${profile.trades[0] ?? '타일'} ${profile.grade} ${profile.years}년`;

  const addCommunityPost = useCallback(
    (input: CommunityPostInput) => {
      const post: CommunityPost = {
        id: newId('cm'),
        category: input.category,
        trade: input.trade,
        title: input.title.trim(),
        body: input.body.trim(),
        author: authorName,
        authorBadge,
        createdAt: nowStamp(),
        likes: 0,
        comments: [],
        isMine: true,
      };
      setCommunityPosts((prev) => [post, ...prev]);
      return post;
    },
    [authorBadge, authorName],
  );

  const togglePostLike = useCallback((postId: string) => {
    setCommunityPosts((prev) =>
      prev.map((post) =>
        post.id === postId
          ? {
              ...post,
              liked: !post.liked,
              likes: Math.max(0, post.likes + (post.liked ? -1 : 1)),
            }
          : post,
      ),
    );
  }, []);

  const addPostComment = useCallback(
    (postId: string, body: string) => {
      const text = body.trim();
      if (!text) return;
      setCommunityPosts((prev) =>
        prev.map((post) =>
          post.id === postId
            ? {
                ...post,
                comments: [
                  ...post.comments,
                  {
                    id: newId('cmc'),
                    author: authorName,
                    authorBadge,
                    body: text,
                    createdAt: nowStamp(),
                    isMine: true,
                  },
                ],
              }
            : post,
        ),
      );
    },
    [authorBadge, authorName],
  );

  const addMarketListing = useCallback(
    (input: MarketListingInput) => {
      const listing: MarketListing = {
        id: newId('mk'),
        title: input.title.trim(),
        category: input.category,
        trade: input.trade,
        region: input.region,
        district: input.district.trim() || '인근',
        price: input.price,
        negotiable: input.negotiable,
        status: input.status,
        description: input.description.trim(),
        seller: authorName,
        sellerBadge: authorBadge,
        createdAt: nowStamp(),
        views: 0,
        isMine: true,
      };
      setMarketListings((prev) => [listing, ...prev]);
      return listing;
    },
    [authorBadge, authorName],
  );

  const updateMarketStatus = useCallback((listingId: string, status: MarketStatus) => {
    setMarketListings((prev) =>
      prev.map((listing) => (listing.id === listingId ? { ...listing, status } : listing)),
    );
  }, []);

  const setQuietHours = useCallback((next: boolean) => {
    setQuietHoursState(next);
  }, []);

  const saveShift = useCallback((entry: ShiftEntry) => {
    setShifts((prev) => {
      const exists = prev.some((e) => e.id === entry.id);
      return exists ? prev.map((e) => (e.id === entry.id ? entry : e)) : [...prev, entry];
    });
  }, []);

  const deleteShift = useCallback((id: string) => {
    setShifts((prev) => prev.filter((e) => e.id !== id));
  }, []);

  const togglePaid = useCallback((id: string) => {
    setShifts((prev) => prev.map((e) => (e.id === id ? { ...e, paid: !e.paid } : e)));
  }, []);

  const updateProfile = useCallback((patch: Partial<TechnicianProfile>) => {
    setProfile((prev) => ({ ...prev, ...patch }));
  }, []);

  const signIn = useCallback((next: UserAccount) => {
    setAccount(next);
    setLastAccount(next);
    setGuest(false);
    setFeedMode('jobs');
    setFeedTrade('전체');
    setNotifications(buildSeedNotifications(next.role));
    if (next.role === 'technician') {
      setProfile((prev) => ({
        ...prev,
        name: next.name || prev.name,
        handle: next.handle || prev.handle,
        trades: next.trades.length ? next.trades : prev.trades,
        years: next.years ?? prev.years,
        regions: next.regions.length ? next.regions : prev.regions,
      }));
    }
  }, []);

  const signOut = useCallback(() => {
    setAccount(null);
    setGuest(false);
    setNotifications([]);
    setFeedMode('jobs');
  }, []);

  const continueAsGuest = useCallback(() => {
    setAccount(null);
    setGuest(true);
    setNotifications([]);
    setFeedMode('jobs');
    setFeedTrade('전체');
  }, []);

  const exitGuest = useCallback(() => {
    setGuest(false);
  }, []);

  const updateAccount = useCallback((patch: Partial<UserAccount>) => {
    setAccount((prev) => (prev ? { ...prev, ...patch } : prev));
    setLastAccount((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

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

  const submitReport = useCallback((input: ReportInput) => {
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
    return item;
  }, []);

  const resetDemo = useCallback(() => {
    setMyJobs([]);
    setAppliedIds([]);
    setShifts(seedShifts);
    setProfile(seedProfile);
    setFeedTrade('전체');
    setFeedMode('jobs');
    setReports([]);
    setMyWorkerIntros([]);
    setWorkerContacts([]);
    setCommunityPosts(seedCommunityPosts);
    setMarketListings(seedMarketListings);
    setNotifications(account ? buildSeedNotifications(account.role) : []);
    AsyncStorage.removeItem(STORAGE_KEY).catch(() => undefined);
    for (const key of LEGACY_KEYS) AsyncStorage.removeItem(key).catch(() => undefined);
  }, [account]);

  const unreadCount = useMemo(() => notifications.filter((item) => !item.read).length, [notifications]);

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      jobs,
      workerIntros,
      myWorkerIntro,
      myWorkerIntros,
      workerContacts,
      myJobs,
      appliedIds,
      shifts,
      profile,
      account,
      lastAccount,
      guest,
      notifications,
      reports,
      communityPosts,
      marketListings,
      unreadCount,
      feedTrade,
      setFeedTrade,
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
      saveShift,
      deleteShift,
      togglePaid,
      updateProfile,
      resetDemo,
      signIn,
      signOut,
      continueAsGuest,
      exitGuest,
      updateAccount,
      markNotificationRead,
      markAllNotificationsRead,
      addNotification,
      submitReport,
      toast,
      showToast,
    }),
    [
      ready,
      jobs,
      workerIntros,
      myWorkerIntro,
      myWorkerIntros,
      workerContacts,
      myJobs,
      appliedIds,
      shifts,
      profile,
      account,
      lastAccount,
      guest,
      notifications,
      reports,
      communityPosts,
      marketListings,
      unreadCount,
      feedTrade,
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
      saveShift,
      deleteShift,
      togglePaid,
      updateProfile,
      resetDemo,
      signIn,
      signOut,
      continueAsGuest,
      exitGuest,
      updateAccount,
      markNotificationRead,
      markAllNotificationsRead,
      addNotification,
      submitReport,
      toast,
      showToast,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
