import { nowStamp } from '../utils/date';
import {
  CommunityCategory,
  CommunityComment,
  CommunityPost,
  JobPost,
  MarketCategory,
  MarketListing,
  MarketStatus,
  PayType,
  PayUnit,
  Region,
  RoleNeed,
  ShiftEntry,
  ShiftStatus,
  SiteConditions,
  TechnicianProfile,
  TradeKind,
  TradeRole,
  WorkerIntro,
  WorkerPhoto,
  WorkType,
} from '../types';
import { supabase } from './supabase';

/* ───────────────────────── 공통 ───────────────────────── */

export function toStamp(value?: string | null): string {
  if (!value) return nowStamp();
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const pad = (n: number) => `${n}`.padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(
    date.getMinutes(),
  )}:${pad(date.getSeconds())}`;
}

function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return (parsed ?? fallback) as T;
  } catch {
    return fallback;
  }
}

export const DEFAULT_SITE_CONDITIONS: SiteConditions = {
  materials: false,
  hoisting: false,
  parking: false,
  meal: false,
  sameDayPay: false,
};

/* ───────────────────────── jobs ───────────────────────── */

export interface JobRow {
  id: string;
  author_id: string | null;
  author_name: string | null;
  trade: string | null;
  sub_trades: string[] | null;
  title: string | null;
  region: string | null;
  pay_type: string | null;
  pay_amount: number | null;
  headcount: string | null;
  work_date: string | null;
  conditions: string | null;
  is_urgent: boolean | null;
  ontime_rate: number | null;
  unpaid_count: number | null;
  rating: number | null;
  status: string | null;
  created_at: string | null;
}

interface JobConditions {
  site?: SiteConditions;
  siteChecks?: string[];
  roles?: RoleNeed[];
  workTypes?: WorkType[];
  tileSpec?: string;
  memo?: string;
  district?: string;
  startTime?: string;
  payUnit?: PayUnit;
  area?: number;
  contractorVerified?: boolean;
  contractorRating?: number;
  contractorDeals?: number;
  teamFirst?: boolean;
}

export function jobFromRow(row: JobRow): JobPost {
  const extra = parseJson<JobConditions>(row.conditions, {});
  const roles: RoleNeed[] = Array.isArray(extra.roles) && extra.roles.length
    ? extra.roles
    : [{ role: '기공' as TradeRole, count: 1 }];
  return {
    id: row.id,
    authorId: row.author_id ?? undefined,
    title: row.title ?? '',
    trade: (row.trade ?? '타일') as TradeKind,
    region: (row.region ?? '서울') as Region,
    district: extra.district ?? '',
    date: row.work_date ?? '',
    startTime: extra.startTime ?? '07:00',
    payType: (row.pay_type ?? '일당') as PayType,
    payAmount: row.pay_amount ?? 0,
    payUnit: extra.payUnit,
    roles,
    tileSpec: extra.tileSpec ?? '',
    workTypes: Array.isArray(extra.workTypes) ? extra.workTypes : [],
    area: extra.area,
    conditions: { ...DEFAULT_SITE_CONDITIONS, ...(extra.site ?? {}) },
    siteChecks: Array.isArray(extra.siteChecks) ? extra.siteChecks : [],
    memo: extra.memo ?? '',
    contractor: row.author_name ?? '현장 담당자',
    contractorVerified: extra.contractorVerified ?? false,
    contractorRating: extra.contractorRating ?? Number(row.rating ?? 4.8),
    contractorDeals: extra.contractorDeals ?? 0,
    onTimePayRate: row.ontime_rate ?? 100,
    unpaidCount: row.unpaid_count ?? 0,
    createdAt: toStamp(row.created_at),
    isMine: undefined,
    teamFirst: extra.teamFirst ?? false,
  };
}

export function jobToRow(job: JobPost, authorId: string) {
  const headcount = job.roles
    .filter((role) => role.count > 0)
    .map((role) => `${role.role} ${role.count}명`)
    .join(' · ');
  return {
    author_id: authorId,
    author_name: job.contractor,
    trade: job.trade,
    sub_trades: [job.trade],
    title: job.title,
    region: job.region,
    pay_type: job.payType,
    pay_amount: Math.round(job.payAmount),
    headcount: headcount || '인원 미정',
    work_date: job.date,
    conditions: JSON.stringify({
      site: job.conditions,
      siteChecks: job.siteChecks ?? [],
      roles: job.roles,
      workTypes: job.workTypes,
      tileSpec: job.tileSpec,
      memo: job.memo,
      district: job.district,
      startTime: job.startTime,
      payUnit: job.payUnit,
      area: job.area,
      contractorVerified: job.contractorVerified,
      contractorRating: job.contractorRating,
      contractorDeals: job.contractorDeals,
      teamFirst: job.teamFirst ?? false,
    } satisfies JobConditions),
    is_urgent: false,
    ontime_rate: job.onTimePayRate ?? 100,
    unpaid_count: job.unpaidCount ?? 0,
    rating: job.contractorRating ?? 4.8,
    status: 'open',
  };
}

export async function fetchJobs(): Promise<JobPost[]> {
  const { data, error } = await supabase
    .from('jobs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  return (data as JobRow[]).map(jobFromRow);
}

export async function insertJob(job: JobPost, authorId: string): Promise<JobPost> {
  const { data, error } = await supabase.from('jobs').insert(jobToRow(job, authorId)).select('*').single();
  if (error) throw error;
  return jobFromRow(data as JobRow);
}

/* ─────────────────────── technicians ─────────────────────── */

export interface TechnicianRow {
  id: string;
  author_id: string | null;
  name: string | null;
  trade: string | null;
  sub_trades: string[] | null;
  career_years: number | null;
  region: string | null;
  pay_amount: number | null;
  available_date: string | null;
  skills: string | null;
  bio: string | null;
  no_show_count: number | null;
  verified: boolean | null;
  created_at: string | null;
}

interface TechnicianExtra {
  skills?: WorkType[];
  tools?: string[];
  grade?: TradeRole;
  availableDays?: number;
  photos?: WorkerPhoto[];
  urgentToday?: boolean;
  urgentTomorrow?: boolean;
  availableDates?: string[];
  rating?: number;
  deals?: number;
}

export function technicianFromRow(row: TechnicianRow): WorkerIntro {
  const extra = parseJson<TechnicianExtra>(row.skills, {});
  const trades: TradeKind[] = [row.trade as TradeKind, ...((row.sub_trades ?? []) as TradeKind[])].filter(
    Boolean,
  ) as TradeKind[];
  return {
    id: row.id,
    authorId: row.author_id ?? undefined,
    name: row.name ?? '기술자',
    grade: extra.grade ?? '기공',
    years: row.career_years ?? 0,
    trades: trades.length ? trades : ['타일'],
    regions: (row.region ?? '서울').split(',').filter(Boolean),
    availableFrom: row.available_date ?? '',
    availableDays: extra.availableDays ?? 7,
    headline: row.bio ?? '',
    skills: Array.isArray(extra.skills) ? extra.skills : [],
    tools: Array.isArray(extra.tools) ? extra.tools : [],
    dayRate: row.pay_amount ?? undefined,
    rating: extra.rating ?? 4.8,
    deals: extra.deals ?? 0,
    verified: row.verified ?? true,
    noShowCount: row.no_show_count ?? 0,
    photos: Array.isArray(extra.photos) ? extra.photos : [],
    urgentToday: extra.urgentToday ?? false,
    urgentTomorrow: extra.urgentTomorrow ?? false,
    availableDates: Array.isArray(extra.availableDates) ? extra.availableDates : [],
    createdAt: toStamp(row.created_at),
  } as WorkerIntro;
}

export function technicianToRow(intro: WorkerIntro, authorId: string) {
  return {
    author_id: authorId,
    name: intro.name,
    trade: intro.trades[0] ?? '타일',
    sub_trades: intro.trades.slice(1),
    career_years: intro.years,
    region: intro.regions.join(','),
    pay_amount: intro.dayRate ?? null,
    available_date: intro.availableFrom,
    skills: JSON.stringify({
      skills: intro.skills,
      tools: intro.tools,
      grade: intro.grade,
      availableDays: intro.availableDays,
      photos: intro.photos,
      urgentToday: intro.urgentToday ?? false,
      urgentTomorrow: intro.urgentTomorrow ?? false,
      availableDates: intro.availableDates ?? [],
      rating: intro.rating,
      deals: intro.deals,
    } satisfies TechnicianExtra),
    bio: intro.headline,
    no_show_count: intro.noShowCount ?? 0,
    verified: intro.verified,
  };
}

export async function fetchTechnicians(): Promise<WorkerIntro[]> {
  const { data, error } = await supabase
    .from('technicians')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  return (data as TechnicianRow[]).map(technicianFromRow);
}

export async function upsertTechnician(intro: WorkerIntro, authorId: string): Promise<WorkerIntro> {
  const row = technicianToRow(intro, authorId);
  if (intro.id && !intro.id.startsWith('wi-')) {
    const { data, error } = await supabase.from('technicians').update(row).eq('id', intro.id).select('*').single();
    if (!error) return technicianFromRow(data as TechnicianRow);
  }
  const { data, error } = await supabase.from('technicians').insert(row).select('*').single();
  if (error) throw error;
  return technicianFromRow(data as TechnicianRow);
}

/* ─────────────────────── community ─────────────────────── */

export interface CommunityPostRow {
  id: string;
  author_id: string | null;
  author_name: string | null;
  category: string | null;
  trade: string | null;
  title: string | null;
  body: string | null;
  likes_count: number | null;
  created_at: string | null;
  community_comments?: CommentRow[] | null;
}

export interface CommentRow {
  id: string;
  post_id: string;
  author_id: string | null;
  author_name: string | null;
  body: string | null;
  created_at: string | null;
}

function commentFromRow(row: CommentRow): CommunityComment {
  return {
    id: row.id,
    authorId: row.author_id ?? undefined,
    author: row.author_name ?? '회원',
    body: row.body ?? '',
    createdAt: toStamp(row.created_at),
  };
}

export function postFromRow(row: CommunityPostRow): CommunityPost {
  const comments = (row.community_comments ?? [])
    .slice()
    .sort((a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? ''))
    .map(commentFromRow);
  return {
    id: row.id,
    authorId: row.author_id ?? undefined,
    category: (row.category ?? '시공 질문') as CommunityCategory,
    trade: (row.trade ?? '타일') as TradeKind,
    title: row.title ?? '',
    body: row.body ?? '',
    author: row.author_name ?? '회원',
    authorBadge: '',
    createdAt: toStamp(row.created_at),
    likes: row.likes_count ?? 0,
    comments,
  };
}

export async function fetchCommunityPosts(): Promise<CommunityPost[]> {
  const { data, error } = await supabase
    .from('community_posts')
    .select('*, community_comments(*)')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data as CommunityPostRow[]).map(postFromRow);
}

export async function insertCommunityPost(
  input: { category: CommunityCategory; trade: TradeKind; title: string; body: string },
  author: { id: string; name: string },
): Promise<CommunityPost> {
  const { data, error } = await supabase
    .from('community_posts')
    .insert({
      author_id: author.id,
      author_name: author.name,
      category: input.category,
      trade: input.trade,
      title: input.title,
      body: input.body,
      likes_count: 0,
    })
    .select('*, community_comments(*)')
    .single();
  if (error) throw error;
  return postFromRow(data as CommunityPostRow);
}

export async function insertComment(
  postId: string,
  body: string,
  author: { id: string; name: string },
): Promise<void> {
  const { error } = await supabase
    .from('community_comments')
    .insert({ post_id: postId, author_id: author.id, author_name: author.name, body });
  if (error) throw error;
}

export async function bumpPostLikes(postId: string, delta: 1 | -1): Promise<number> {
  const { data, error } = await supabase.rpc('increment_post_likes', { p_post_id: postId, p_delta: delta });
  if (error) throw error;
  return Number(data ?? 0);
}

/* ─────────────────────── market ─────────────────────── */

export interface MarketRow {
  id: string;
  author_id: string | null;
  author_name: string | null;
  trade: string | null;
  region: string | null;
  district: string | null;
  category: string | null;
  title: string | null;
  price: number | null;
  negotiable: boolean | null;
  status: string | null;
  description: string | null;
  image_urls: string[] | null;
  created_at: string | null;
}

export function marketFromRow(row: MarketRow): MarketListing {
  return {
    id: row.id,
    authorId: row.author_id ?? undefined,
    imageUrls: Array.isArray(row.image_urls) ? row.image_urls : [],
    title: row.title ?? '',
    category: (row.category ?? '기타') as MarketCategory,
    trade: (row.trade ?? '타일') as TradeKind,
    region: (row.region ?? '서울') as Region,
    district: row.district ?? '',
    price: row.price ?? 0,
    negotiable: row.negotiable ?? false,
    status: (row.status ?? '판매중') as MarketStatus,
    description: row.description ?? '',
    seller: row.author_name ?? '회원',
    sellerBadge: '',
    createdAt: toStamp(row.created_at),
    views: 0,
  };
}

export async function fetchMarketItems(): Promise<MarketListing[]> {
  const { data, error } = await supabase
    .from('market_items')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data as MarketRow[]).map(marketFromRow);
}

export async function insertMarketItem(
  input: {
    title: string;
    category: MarketCategory;
    trade: TradeKind;
    region: Region;
    district: string;
    price: number;
    negotiable?: boolean;
    status: MarketStatus;
    description: string;
    imageUrls: string[];
  },
  author: { id: string; name: string },
): Promise<MarketListing> {
  const { data, error } = await supabase
    .from('market_items')
    .insert({
      author_id: author.id,
      author_name: author.name,
      trade: input.trade,
      region: input.region,
      district: input.district,
      category: input.category,
      title: input.title,
      price: Math.round(input.price),
      negotiable: input.negotiable ?? false,
      status: input.status,
      description: input.description,
      image_urls: input.imageUrls,
    })
    .select('*')
    .single();
  if (error) throw error;
  return marketFromRow(data as MarketRow);
}

export async function setMarketStatus(id: string, status: MarketStatus): Promise<void> {
  const { error } = await supabase.from('market_items').update({ status }).eq('id', id);
  if (error) throw error;
}

/* ─────────────────────── 공수달력 ─────────────────────── */

export interface CalendarRow {
  id: string;
  user_id: string;
  work_date: string | null;
  site_name: string | null;
  mandays: number | null;
  daily_rate: number | null;
  paid: boolean | null;
  trade: string | null;
  status: string | null;
  memo: string | null;
  photo_urls: string[] | null;
  created_at: string | null;
}

function shiftFromRow(row: CalendarRow): ShiftEntry {
  return {
    id: row.id,
    date: row.work_date ?? '',
    siteName: row.site_name ?? '',
    trade: (row.trade ?? '타일') as TradeKind,
    shift: Number(row.mandays ?? 1),
    dayRate: row.daily_rate ?? 0,
    status: (row.status ?? '예정') as ShiftStatus,
    paid: row.paid ?? false,
    memo: row.memo ?? undefined,
    photoUrls: Array.isArray(row.photo_urls) ? row.photo_urls : [],
  };
}

export async function fetchCalendar(userId: string): Promise<ShiftEntry[]> {
  const { data, error } = await supabase
    .from('calendar_entries')
    .select('*')
    .eq('user_id', userId)
    .order('work_date', { ascending: true })
    .limit(500);
  if (error) throw error;
  return (data as CalendarRow[]).map(shiftFromRow);
}

export async function upsertCalendar(entry: ShiftEntry, userId: string): Promise<ShiftEntry> {
  const row = {
    user_id: userId,
    work_date: entry.date,
    site_name: entry.siteName,
    mandays: entry.shift,
    daily_rate: Math.round(entry.dayRate),
    paid: entry.paid,
    trade: entry.trade,
    status: entry.status,
    memo: entry.memo ?? null,
    photo_urls: entry.photoUrls ?? [],
  };
  const isRemote = /^[0-9a-f]{8}-[0-9a-f]{4}-/.test(entry.id);
  if (isRemote) {
    const { data, error } = await supabase.from('calendar_entries').update(row).eq('id', entry.id).select('*').single();
    if (!error) return shiftFromRow(data as CalendarRow);
  }
  const { data, error } = await supabase.from('calendar_entries').insert(row).select('*').single();
  if (error) throw error;
  return shiftFromRow(data as CalendarRow);
}

export async function deleteCalendar(id: string): Promise<void> {
  const { error } = await supabase.from('calendar_entries').delete().eq('id', id);
  if (error) throw error;
}

export async function setCalendarPaid(id: string, paid: boolean): Promise<void> {
  const { error } = await supabase.from('calendar_entries').update({ paid }).eq('id', id);
  if (error) throw error;
}

/* ─────────────────────── 신고 · 차단 ─────────────────────── */

export async function insertReport(input: {
  reporterId: string;
  targetType: string;
  targetId: string;
  targetAuthorId?: string | null;
  reason: string;
  detail: string;
}): Promise<void> {
  const { error } = await supabase.from('reports').insert({
    reporter_id: input.reporterId,
    target_type: input.targetType,
    target_id: input.targetId,
    target_author_id: input.targetAuthorId ?? null,
    reason: input.reason,
    detail: input.detail,
  });
  if (error) throw error;
}

export async function fetchBlocks(userId: string): Promise<string[]> {
  const { data, error } = await supabase.from('blocks').select('blocked_user_id').eq('blocker_id', userId);
  if (error) throw error;
  return (data ?? []).map((row) => row.blocked_user_id as string);
}

export async function addBlock(userId: string, blockedUserId: string): Promise<void> {
  const { error } = await supabase
    .from('blocks')
    .upsert({ blocker_id: userId, blocked_user_id: blockedUserId }, { onConflict: 'blocker_id,blocked_user_id' });
  if (error) throw error;
}

export async function removeBlock(userId: string, blockedUserId: string): Promise<void> {
  const { error } = await supabase
    .from('blocks')
    .delete()
    .eq('blocker_id', userId)
    .eq('blocked_user_id', blockedUserId);
  if (error) throw error;
}

/* ─────────────────────── 프로필 · 계정 ─────────────────────── */

export interface ProfileRow {
  id: string;
  nickname: string | null;
  trade: string | null;
  region: string | null;
  career_years: number | null;
  verified: boolean | null;
  ontime_rate: number | null;
  no_show_count: number | null;
}

export async function fetchProfile(userId: string): Promise<ProfileRow | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) throw error;
  return (data as ProfileRow) ?? null;
}

export async function upsertProfile(
  userId: string,
  patch: Partial<Pick<ProfileRow, 'nickname' | 'trade' | 'region' | 'career_years'>>,
): Promise<void> {
  const { error } = await supabase.from('profiles').upsert({ id: userId, ...patch });
  if (error) throw error;
}

export async function deleteMyAccount(): Promise<void> {
  const { error } = await supabase.rpc('delete_my_account');
  if (error) throw error;
}

/** 로그인 사용자의 user_metadata(역할·이름·연락처 등)를 갱신한다 */
export async function updateAccountMeta(patch: Record<string, unknown>): Promise<void> {
  const cleaned = Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined));
  if (!Object.keys(cleaned).length) return;
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  const current = (data.user?.user_metadata ?? {}) as Record<string, unknown>;
  const { error: updateError } = await supabase.auth.updateUser({ data: { ...current, ...cleaned } });
  if (updateError) throw updateError;
}
/* ─────────────────── 역매칭 · 내 팀 · 섭외 요청 (v1.7.0) ─────────────────── */

export interface SlotRow {
  user_id: string;
  work_date: string;
}

/** 향후 빈 날짜 공개(역매칭) — 공개 읽기라 발주처가 기술자 빈 날짜를 볼 수 있다 */
export async function fetchAvailableSlots(): Promise<SlotRow[]> {
  const today = new Date();
  const pad = (n: number) => `${n}`.padStart(2, '0');
  const from = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
  const { data, error } = await supabase
    .from('available_slots')
    .select('user_id,work_date')
    .gte('work_date', from)
    .limit(2000);
  if (error) throw error;
  return (data ?? []) as SlotRow[];
}

export async function setAvailableSlot(userId: string, workDate: string, open: boolean): Promise<void> {
  if (open) {
    const { error } = await supabase
      .from('available_slots')
      .upsert({ user_id: userId, work_date: workDate }, { onConflict: 'user_id,work_date' });
    if (error) throw error;
    return;
  }
  const { error } = await supabase
    .from('available_slots')
    .delete()
    .eq('user_id', userId)
    .eq('work_date', workDate);
  if (error) throw error;
}

export interface TeamFavoriteRow {
  technician_id: string;
  technician_name: string | null;
}

export async function fetchTeamFavorites(ownerId: string): Promise<TeamFavoriteRow[]> {
  const { data, error } = await supabase
    .from('team_favorites')
    .select('technician_id,technician_name')
    .eq('owner_id', ownerId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as TeamFavoriteRow[];
}

export async function addTeamFavorite(ownerId: string, technicianId: string, name?: string): Promise<void> {
  const { error } = await supabase
    .from('team_favorites')
    .upsert(
      { owner_id: ownerId, technician_id: technicianId, technician_name: name ?? null },
      { onConflict: 'owner_id,technician_id' },
    );
  if (error) throw error;
}

export async function removeTeamFavorite(ownerId: string, technicianId: string): Promise<void> {
  const { error } = await supabase
    .from('team_favorites')
    .delete()
    .eq('owner_id', ownerId)
    .eq('technician_id', technicianId);
  if (error) throw error;
}

export async function insertScoutRequest(input: {
  contractorId: string;
  technicianId: string;
  technicianUserId?: string | null;
  technicianName?: string;
  jobId?: string;
  jobTitle?: string;
  message?: string;
}): Promise<void> {
  const { error } = await supabase.from('scout_requests').insert({
    contractor_id: input.contractorId,
    technician_id: input.technicianId,
    technician_user_id: input.technicianUserId ?? null,
    technician_name: input.technicianName ?? null,
    job_id: input.jobId ?? null,
    job_title: input.jobTitle ?? null,
    message: input.message ?? null,
    status: 'sent',
  });
  if (error) throw error;
}

/* ─────────────────────── Storage ─────────────────────── */

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export async function uploadImage(uri: string, userId: string): Promise<string> {
  const response = await fetch(uri);
  const blob = await response.blob();
  if (blob.size > MAX_IMAGE_BYTES) throw new Error('사진 용량이 5MB 를 넘어요. 다른 사진을 선택해 주세요.');
  const ext = (blob.type.split('/')[1] ?? 'jpg').replace('jpeg', 'jpg');
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from('images').upload(path, blob, {
    contentType: blob.type || 'image/jpeg',
    upsert: false,
  });
  if (error) throw error;
  const { data } = supabase.storage.from('images').getPublicUrl(path);
  return data.publicUrl;
}

/* ─────────────────────── 시드(데모) 데이터 조회 ─────────────────────── */

/** 회원 프로필 기본값을 계정 정보로 채운다 */
export function profileFromAccount(account: {
  name: string;
  handle: string;
  trades: TradeKind[];
  years?: number;
  regions: string[];
}, base: TechnicianProfile): TechnicianProfile {
  return {
    ...base,
    name: account.name || base.name,
    handle: account.handle || base.handle,
    trades: account.trades.length ? account.trades : base.trades,
    years: account.years ?? base.years,
    regions: account.regions.length ? account.regions : base.regions,
  };
}
