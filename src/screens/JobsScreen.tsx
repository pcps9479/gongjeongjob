import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { JobCard } from '../components/JobCard';
import { OptionSheet } from '../components/OptionSheet';
import { SponsorBanner } from '../components/SponsorBanner';
import { WorkerCard } from '../components/WorkerCard';
import { Badge, Button } from '../components/ui';
import { sponsorAdFor } from '../data/ads';
import { getTrade, TRADES } from '../data/trades';
import { useApp } from '../store/AppStore';
import { color, font, radius, shadow, space } from '../theme';
import { FeedMode, Region, TradeFilter, TradeRole, WorkerIntro } from '../types';
import { todayISO } from '../utils/date';
import { daysUntil, expectedDayPay, rolesLabel } from '../utils/format';
import { JobDetailSheet } from './JobDetailSheet';
import { ReportSheet } from './ReportSheet';
import { UrgentMatchSheet } from './UrgentMatchSheet';
import { TeamSheet } from './TeamSheet';
import { WorkerDetailSheet } from './WorkerDetailSheet';
import { WorkerIntroSheet } from './WorkerIntroSheet';

const REGIONS: Region[] = [
  '서울',
  '경기',
  '인천',
  '부산',
  '대전',
  '대구',
  '광주',
  '울산',
  '세종',
  '강원',
  '충북',
  '충남',
  '전북',
  '전남',
  '경북',
  '경남',
  '제주',
];
const ROLES: TradeRole[] = ['기공', '준기공', '조공'];
const MEMO_CHIPS: TradeFilter[] = ['전체', ...TRADES.map((trade) => trade.key)];

type SortKey = 'recent' | 'pay';

function MiniSwitch({
  label,
  value,
  onToggle,
  accessibilityLabel,
}: {
  label: string;
  value: boolean;
  onToggle: () => void;
  accessibilityLabel: string;
}) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.miniSwitch, pressed && { opacity: 0.7 }]}
    >
      <Text style={[styles.miniSwitchLabel, value && styles.miniSwitchLabelOn]}>{label}</Text>
      <View style={[styles.miniTrack, value && styles.miniTrackOn]}>
        <View style={[styles.miniKnob, value && styles.miniKnobOn]} />
      </View>
    </Pressable>
  );
}

function ModeSwitch({
  mode,
  jobCount,
  workerCount,
  onChange,
}: {
  mode: FeedMode;
  jobCount: number;
  workerCount: number;
  onChange: (next: FeedMode) => void;
}) {
  const items: { key: FeedMode; label: string; icon: React.ComponentProps<typeof Ionicons>['name']; count: number }[] = [
    { key: 'jobs', label: '현장 일감', icon: 'megaphone', count: jobCount },
    { key: 'workers', label: '기술자 찾기', icon: 'people', count: workerCount },
  ];
  return (
    <View style={styles.modeSwitch}>
      {items.map((item) => {
        const active = mode === item.key;
        return (
          <Pressable
            key={item.key}
            onPress={() => onChange(item.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={item.label}
            style={({ pressed }) => [styles.modeItem, active && styles.modeItemActive, pressed && { opacity: 0.8 }]}
          >
            <Ionicons name={item.icon} size={15} color={active ? '#FFFFFF' : color.inkSoft} />
            <Text style={[styles.modeLabel, active && styles.modeLabelActive]}>{item.label}</Text>
            <View style={[styles.modeCount, active && styles.modeCountActive]}>
              <Text style={[styles.modeCountText, active && { color: color.accentDark }]}>{item.count}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

function FilterPill({
  label,
  active,
  icon,
  onPress,
  testID,
}: {
  label: string;
  active?: boolean;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={({ pressed }) => [styles.filterPill, active && styles.filterPillActive, pressed && { opacity: 0.7 }]}
    >
      {icon ? <Ionicons name={icon} size={12} color={active ? '#FFFFFF' : color.inkSoft} /> : null}
      <Text style={[styles.filterPillText, active && styles.filterPillTextActive]} numberOfLines={1}>
        {label}
      </Text>
      <Ionicons name="chevron-down" size={11} color={active ? '#FFFFFF' : color.muted} />
    </Pressable>
  );
}

export function JobsScreen({
  focusJobId,
  onFocusHandled,
}: {
  focusJobId?: string | null;
  onFocusHandled?: () => void;
}) {
  const {
    jobs,
    appliedIds,
    isApplied,
    toggleApply,
    showToast,
    feedTrade,
    setFeedTrade,
    feedQuery,
    guest,
    account,
    requestLogin,
    workerIntros,
    myWorkerIntro,
    feedMode,
    setFeedMode,
    isWorkerRequested,
    requestWorkerContact,
    saveWorkerIntro,
    blockUser,
    teamMembers,
    isTeamMember,
    toggleTeamMember,
  } = useApp();
  const today = todayISO();

  const [region, setRegion] = useState<Region | '전체'>('전체');
  const [role, setRole] = useState<TradeRole | '전체'>('전체');
  const [urgentOnly, setUrgentOnly] = useState(false);
  const [sort, setSort] = useState<SortKey>('recent');
  const [regionSheet, setRegionSheet] = useState(false);
  const [roleSheet, setRoleSheet] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedWorkerId, setSelectedWorkerId] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [teamOpen, setTeamOpen] = useState(false);
  const [availableOnly, setAvailableOnly] = useState(false);
  const [introOpen, setIntroOpen] = useState(false);
  const [urgentOpen, setUrgentOpen] = useState(false);

  // 알림함에서 넘어온 공고를 바로 열기
  useEffect(() => {
    if (!focusJobId) return;
    if (jobs.some((job) => job.id === focusJobId)) {
      setFeedMode('jobs');
      setSelectedId(focusJobId);
    }
    onFocusHandled?.();
  }, [focusJobId, jobs, onFocusHandled, setFeedMode]);

  const isWorkers = feedMode === 'workers';

  const tradeJobs = useMemo(() => {
    const q = feedQuery.trim().toLowerCase();
    return jobs.filter((job) => {
      if (feedTrade !== '전체' && job.trade !== feedTrade) return false;
      if (!q) return true;
      const hay = `${job.title} ${job.trade} ${job.region} ${job.district} ${job.contractor} ${job.workTypes.join(' ')} ${job.tileSpec} ${job.memo}`.toLowerCase();
      return hay.includes(q);
    });
  }, [jobs, feedTrade, feedQuery]);

  const tradeWorkers = useMemo(() => {
    const q = feedQuery.trim().toLowerCase();
    return workerIntros.filter((worker) => {
      if (feedTrade !== '전체' && !worker.trades.includes(feedTrade)) return false;
      if (!q) return true;
      const hay = `${worker.name} ${worker.grade} ${worker.trades.join(' ')} ${worker.regions.join(' ')} ${worker.headline} ${worker.skills.join(' ')} ${worker.tools.join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [workerIntros, feedTrade, feedQuery]);

  const filtered = useMemo(() => {
    const list = tradeJobs.filter((job) => {
      if (region !== '전체' && job.region !== region) return false;
      if (role !== '전체' && !job.roles.some((r) => r.role === role && r.count > 0)) return false;
      if (urgentOnly) {
        const diff = daysUntil(job.date, today);
        if (diff < 0 || diff > 1) return false;
      }
      return true;
    });
    return list.sort((a, b) =>
      sort === 'pay' ? expectedDayPay(b) - expectedDayPay(a) : b.createdAt.localeCompare(a.createdAt),
    );
  }, [tradeJobs, region, role, urgentOnly, sort, today]);

  const filteredWorkers = useMemo(() => {
    const list = tradeWorkers.filter((worker) => {
      if (region !== '전체' && !worker.regions.includes(region)) return false;
      if (role !== '전체' && worker.grade !== role) return false;
      if (availableOnly && !(worker.availableDates ?? []).some((date) => date >= today)) return false;
      return true;
    });
    return list.sort((a, b) =>
      sort === 'pay' ? (b.dayRate ?? 0) - (a.dayRate ?? 0) : b.createdAt.localeCompare(a.createdAt),
    );
  }, [tradeWorkers, region, role, availableOnly, sort, today]);

  const selected = useMemo(() => jobs.find((j) => j.id === selectedId) ?? null, [jobs, selectedId]);
  const selectedWorker = useMemo(
    () => workerIntros.find((w) => w.id === selectedWorkerId) ?? null,
    [workerIntros, selectedWorkerId],
  );
  const hasFilter = region !== '전체' || role !== '전체' || urgentOnly || availableOnly;
  const activeTrade = feedTrade === '전체' ? null : getTrade(feedTrade);

  const regionCounts = useMemo(() => {
    const source = isWorkers ? tradeWorkers : tradeJobs;
    const counts: Record<string, number> = { 전체: source.length };
    REGIONS.forEach((item) => {
      counts[item] = isWorkers
        ? tradeWorkers.filter((worker) => worker.regions.includes(item)).length
        : tradeJobs.filter((job) => job.region === item).length;
    });
    return counts;
  }, [isWorkers, tradeJobs, tradeWorkers]);

  const resetFilters = () => {
    setRegion('전체');
    setRole('전체');
    setUrgentOnly(false);
    setAvailableOnly(false);
  };

  const changeTrade = (next: TradeFilter) => {
    setFeedTrade(next);
  };

  const changeMode = (next: FeedMode) => {
    if (next === feedMode) return;
    setFeedMode(next);
    setSort('recent');
    setRole('전체');
    setUrgentOnly(false);
  };

  const handleApply = () => {
    if (!selected) return;
    if (guest) {
      requestLogin('일감에 지원하려면 로그인이 필요해요.');
      return;
    }
    const next = toggleApply(selected.id);
    showToast(next ? '지원했어요. 발주처 확정 시 연락처가 열립니다.' : '지원을 취소했어요.');
  };

  /** 지금 로그인한 기술자의 본인 자기소개인지 */
  const isMyWorkerIntro = (worker: WorkerIntro) =>
    !!account && account.role === 'technician' && myWorkerIntro?.id === worker.id;

  const handleRequestWorker = (worker: WorkerIntro) => {
    if (guest) {
      requestLogin('기술자에게 섭외를 요청하려면 로그인이 필요해요.');
      return;
    }
    if (isMyWorkerIntro(worker)) {
      showToast('내 자기소개예요. 다른 기술자에게 섭외 요청을 보내보세요.');
      return;
    }
    if (isWorkerRequested(worker.id)) {
      showToast(`${worker.name}님에게 이미 섭외 요청을 보냈어요. 수락을 기다리는 중입니다.`);
      return;
    }
    requestWorkerContact(worker);
    showToast(`${worker.name}님에게 섭외·연락 요청을 보냈어요. 수락하면 연락처가 열립니다.`);
  };

  const availableNowCount = tradeWorkers.filter((worker) => worker.availableFrom <= today).length;
  const canWriteIntro = !account || account.role === 'technician';
  /** 내 오늘·내일 긴급 출역 스위치 */
  const toggleUrgent = (key: 'urgentToday' | 'urgentTomorrow') => {
    if (!myWorkerIntro) return;
    const next = !myWorkerIntro[key];
    saveWorkerIntro({
      ...myWorkerIntro,
      urgentToday: key === 'urgentToday' ? next : myWorkerIntro.urgentToday,
      urgentTomorrow: key === 'urgentTomorrow' ? next : myWorkerIntro.urgentTomorrow,
    });
    const day = key === 'urgentToday' ? '오늘' : '내일';
    showToast(
      next
        ? `${day} 긴급 출역을 켰어요. 조건이 맞는 발주처의 매칭 알림을 먼저 받습니다.`
        : `${day} 긴급 출역을 껐어요.`,
    );
  };

  const regionOptions = useMemo(
    () => [
      { value: '전체' as Region | '전체', label: '전체 지역', count: regionCounts['전체'] ?? 0, icon: 'map-outline' as const },
      ...REGIONS.map((item) => ({
        value: item as Region | '전체',
        label: item,
        count: regionCounts[item] ?? 0,
      })),
    ],
    [regionCounts],
  );

  const tradeChipKeys: TradeFilter[] = MEMO_CHIPS;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <ModeSwitch
          mode={feedMode}
          jobCount={jobs.length}
          workerCount={workerIntros.length}
          onChange={changeMode}
        />

        {/* 공정 칩 가로 스크롤 */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginHorizontal: -space.x4 }}
          contentContainerStyle={styles.tradeChips}
        >
          {tradeChipKeys.map((key) => {
            const active = feedTrade === key;
            const trade = key === '전체' ? null : getTrade(key);
            return (
              <Pressable
                key={key}
                testID={key === '전체' ? 'filter-trade-all' : `trade-chip-${key}`}
                onPress={() => changeTrade(key)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`${key} 공정`}
                style={({ pressed }) => [
                  styles.tradeChip,
                  active && styles.tradeChipActive,
                  pressed && { opacity: 0.8 },
                ]}
              >
                {trade ? (
                  <Ionicons name={trade.icon} size={12} color={active ? '#FFFFFF' : color.inkSoft} />
                ) : null}
                <Text style={[styles.tradeChipText, active && styles.tradeChipTextActive]}>{key}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* 한 줄 컴팩트 필터 바 */}
        <View style={styles.filterBar}>
          <FilterPill
            testID="filter-region"
            label={region === '전체' ? '지역' : region}
            active={region !== '전체'}
            onPress={() => setRegionSheet(true)}
          />
          {isWorkers ? (
            <FilterPill
              testID="filter-role"
              label={role === '전체' ? '등급' : role}
              active={role !== '전체'}
              onPress={() => setRoleSheet(true)}
            />
          ) : (
            <Pressable
              testID="filter-urgent"
              onPress={() => setUrgentOnly((prev) => !prev)}
              accessibilityRole="switch"
              accessibilityState={{ checked: urgentOnly }}
              accessibilityLabel="긴급만 보기"
              style={({ pressed }) => [styles.urgentToggle, urgentOnly && styles.urgentToggleOn, pressed && { opacity: 0.75 }]}
            >
              <Text style={[styles.urgentToggleText, urgentOnly && styles.urgentToggleTextOn]}>긴급만</Text>
            </Pressable>
          )}
          {isWorkers ? (
            <Pressable
              testID="filter-available"
              onPress={() => setAvailableOnly((prev) => !prev)}
              accessibilityRole="switch"
              accessibilityState={{ checked: availableOnly }}
              accessibilityLabel="빈 날짜 가능한 기술자만 보기"
              style={({ pressed }) => [styles.availableToggle, availableOnly && styles.availableToggleOn, pressed && { opacity: 0.75 }]}
            >
              <Ionicons name="flash" size={11} color={availableOnly ? '#FFFFFF' : color.green} />
              <Text style={[styles.availableToggleText, availableOnly && styles.availableToggleTextOn]}>빈 날짜</Text>
            </Pressable>
          ) : null}
          {!isWorkers ? (
            <Pressable
              testID="urgent-match-entry"
              onPress={() => setUrgentOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="긴급 펑크 자동 매칭 열기"
              style={({ pressed }) => [styles.urgentMatchPill, pressed && { opacity: 0.85 }]}
            >
              <Ionicons name="flash" size={12} color={color.accentDark} />
              <Text style={styles.urgentMatchText}>긴급 매칭</Text>
            </Pressable>
          ) : (
            <View style={{ flex: 1 }} />
          )}
        </View>

        {activeTrade ? (
          <View style={styles.tradeStrip}>
            <View style={styles.tradeStripIcon}>
              <Ionicons name={activeTrade.icon} size={13} color="#FFFFFF" />
            </View>
            <Text style={styles.tradeStripText} numberOfLines={1}>
              <Text style={{ fontWeight: '800', color: color.ink }}>{activeTrade.key}</Text>
              {' · '}
              {activeTrade.tagline}
            </Text>
          </View>
        ) : null}

        {isWorkers ? (
          <>
            {canWriteIntro ? (
              <Pressable
                onPress={() => {
                  if (!account) {
                    requestLogin('구직 자기소개를 올리려면 로그인이 필요해요.');
                    return;
                  }
                  setIntroOpen(true);
                }}
                accessibilityRole="button"
                accessibilityLabel={myWorkerIntro ? '내 구직 자기소개 수정' : '내 구직 자기소개 등록'}
                style={({ pressed }) => [styles.myIntroCard, pressed && { opacity: 0.85 }]}
              >
                <View style={styles.myIntroIcon}>
                  <Ionicons name={myWorkerIntro ? 'create' : 'person-add'} size={16} color="#FFFFFF" />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.myIntroTitle}>
                    {myWorkerIntro ? '내 구직 자기소개' : '구직 자기소개 올리기'}
                  </Text>
                  <Text style={styles.myIntroText} numberOfLines={1}>
                    {myWorkerIntro
                      ? myWorkerIntro.headline
                      : '한 줄 소개·가능일·시공 사진을 올리면 발주처가 먼저 섭외 요청을 보냅니다.'}
                  </Text>
                </View>
                <View style={styles.myIntroCta}>
                  <Text style={styles.myIntroCtaText}>{myWorkerIntro ? '수정' : '작성'}</Text>
                  <Ionicons name="chevron-forward" size={12} color={color.accentDark} />
                </View>
              </Pressable>
            ) : null}

            {myWorkerIntro ? (
              <View style={styles.urgentSwitchCard}>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={styles.urgentSwitchTitleRow}>
                    <Ionicons name="flash" size={12} color={color.accentDark} />
                    <Text style={styles.urgentSwitchTitle}>긴급 출역 알림</Text>
                  </View>
                  <Text style={styles.urgentSwitchSub}>켜 두면 긴급 펑크 매칭 알림을 먼저 받아요</Text>
                </View>
                <MiniSwitch
                  label="오늘"
                  value={!!myWorkerIntro.urgentToday}
                  onToggle={() => toggleUrgent('urgentToday')}
                  accessibilityLabel="오늘 긴급 출역"
                />
                <MiniSwitch
                  label="내일"
                  value={!!myWorkerIntro.urgentTomorrow}
                  onToggle={() => toggleUrgent('urgentTomorrow')}
                  accessibilityLabel="내일 긴급 출역"
                />
              </View>
            ) : null}

            <Pressable
              testID="my-team-entry"
              onPress={() => setTeamOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={`내 팀 ${teamMembers.length}명 보기`}
              style={({ pressed }) => [styles.teamCard, pressed && { opacity: 0.86 }]}
            >
              <View style={styles.teamIcon}>
                <Ionicons name="star" size={15} color={color.amber} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.teamTitle}>내 팀 {teamMembers.length}명</Text>
                <Text style={styles.teamSub} numberOfLines={1}>
                  {teamMembers.length
                    ? teamMembers.slice(0, 3).map((member) => member.name).join(' · ')
                    : '손발 맞은 기술자를 ⭐ 로 담아두면 새 공고를 먼저 공개할 수 있어요'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={14} color={color.muted} />
            </Pressable>

            <View style={styles.listHeader}>
              <View style={styles.listHeaderLeft}>
                <Text style={styles.listCount}>
                  {feedTrade === '전체' ? '전체' : feedTrade} 기술자{' '}
                  <Text style={{ color: color.accent }}>{filteredWorkers.length}</Text>명
                </Text>
                <Text style={styles.listSub}>오늘 바로 출역 {availableNowCount}명</Text>
                {hasFilter ? (
                  <Pressable onPress={resetFilters} hitSlop={6} style={styles.resetBtn}>
                    <Ionicons name="refresh" size={10} color={color.inkSoft} />
                    <Text style={styles.resetText}>초기화</Text>
                  </Pressable>
                ) : null}
              </View>
              <Pressable
                onPress={() => setSort(sort === 'recent' ? 'pay' : 'recent')}
                style={({ pressed }) => [styles.sortBtn, pressed && { opacity: 0.6 }]}
              >
                <Ionicons name={sort === 'recent' ? 'time-outline' : 'trending-up'} size={12} color={color.ink} />
                <Text style={styles.sortText}>{sort === 'recent' ? '최신순' : '일당 높은순'}</Text>
              </Pressable>
            </View>

            {filteredWorkers.length === 0 ? (
              <View style={styles.empty}>
                <View style={styles.emptyIcon}>
                  <Ionicons name="people-outline" size={26} color={color.muted} />
                </View>
                <Text style={styles.emptyTitle}>조건에 맞는 기술자가 없어요</Text>
                <Text style={styles.emptyText}>
                  {feedTrade === '전체'
                    ? '지역·등급 필터를 넓히면 더 많은 기술자 자기소개가 보입니다.'
                    : `${feedTrade} 자기소개가 아직 없습니다. 다른 공정을 골라보거나 필터를 넓혀보세요.`}
                </Text>
                <Button label="필터 초기화" variant="outline" size="sm" onPress={resetFilters} style={{ marginTop: 8 }} />
              </View>
            ) : (
              <View style={styles.list}>
                {filteredWorkers.map((worker) => (
                  <WorkerCard
                    key={worker.id}
                    worker={worker}
                    requested={isWorkerRequested(worker.id)}
                    mine={isMyWorkerIntro(worker)}
                    teamMember={isTeamMember(worker.id)}
                    onPress={() => setSelectedWorkerId(worker.id)}
                    onRequest={() => handleRequestWorker(worker)}
                    onToggleTeam={() => toggleTeamMember(worker)}
                  />
                ))}
              </View>
            )}

            <View style={styles.noticeCard}>
              <Ionicons name="information-circle" size={14} color={color.blue} />
              <Text style={styles.noticeText}>
                섭외 요청에서 기술자가 수락하면 서로의 연락처가 열립니다. 이름이 마스킹된 기술자는 수락 후 실명이
                공개됩니다.
              </Text>
            </View>
          </>
        ) : (
          <>
            <View style={styles.listHeader}>
              <View style={styles.listHeaderLeft}>
                <Text style={styles.listCount}>
                  {feedTrade === '전체' ? '전체' : feedTrade} 일감{' '}
                  <Text style={{ color: color.accent }}>{filtered.length}</Text>건
                </Text>
                <Text style={styles.listSub}>
                  오늘·내일 {tradeJobs.filter((job) => daysUntil(job.date, today) <= 1 && daysUntil(job.date, today) >= 0).length}건
                </Text>
                {hasFilter ? (
                  <Pressable onPress={resetFilters} hitSlop={6} style={styles.resetBtn}>
                    <Ionicons name="refresh" size={10} color={color.inkSoft} />
                    <Text style={styles.resetText}>초기화</Text>
                  </Pressable>
                ) : null}
              </View>
              <Pressable
                onPress={() => setSort(sort === 'recent' ? 'pay' : 'recent')}
                style={({ pressed }) => [styles.sortBtn, pressed && { opacity: 0.6 }]}
              >
                <Ionicons name={sort === 'recent' ? 'time-outline' : 'trending-up'} size={12} color={color.ink} />
                <Text style={styles.sortText}>{sort === 'recent' ? '최신순' : '급여 높은순'}</Text>
              </Pressable>
            </View>

            {filtered.length === 0 ? (
              <View style={styles.empty}>
                <View style={styles.emptyIcon}>
                  <Ionicons name="search-outline" size={26} color={color.muted} />
                </View>
                <Text style={styles.emptyTitle}>조건에 맞는 일감이 없어요</Text>
                <Text style={styles.emptyText}>
                  {feedTrade === '전체'
                    ? '지역이나 직급 필터를 넓혀보면 더 많은 현장이 보입니다.'
                    : `${feedTrade} 공고가 아직 없습니다. 다른 공정을 골라보거나 필터를 넓혀보세요.`}
                </Text>
                <Button label="필터 초기화" variant="outline" size="sm" onPress={resetFilters} style={{ marginTop: 8 }} />
              </View>
            ) : (
              <View style={styles.list}>
                {filtered.map((job, index) => (
                  <React.Fragment key={job.id}>
                    <JobCard
                      job={job}
                      applied={isApplied(job.id)}
                      today={today}
                      onPress={() => setSelectedId(job.id)}
                    />
                    {index === Math.min(1, filtered.length - 1) ? (
                      <SponsorBanner ad={sponsorAdFor(feedTrade)} />
                    ) : null}
                  </React.Fragment>
                ))}
              </View>
            )}

            <View style={styles.noticeCard}>
              <Ionicons name="shield-checkmark" size={14} color={color.green} />
              <Text style={[styles.noticeText, { color: '#08694A' }]}>
                공고마다 최근 24개월 정시입금률과 체불 건수를 표시합니다. 확정 전에는 연락처가 서로에게 노출되지
                않습니다. · 지원 {appliedIds.length}건
              </Text>
            </View>

            {appliedIds.length > 0 ? (
              <View style={styles.appliedCard}>
                <Text style={styles.appliedTitle}>내 지원 현황</Text>
                {jobs
                  .filter((j) => appliedIds.includes(j.id))
                  .slice(0, 3)
                  .map((j) => (
                    <Pressable key={j.id} onPress={() => setSelectedId(j.id)} style={styles.appliedRow}>
                      <View style={styles.appliedDot} />
                      <Text style={styles.appliedJobTitle} numberOfLines={1}>
                        {j.title}
                      </Text>
                      <Badge label={j.trade} tone={getTrade(j.trade).tone} small />
                      <Badge label={rolesLabel(j.roles)} tone="gray" small />
                      <Ionicons name="chevron-forward" size={13} color={color.muted} />
                    </Pressable>
                  ))}
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      <OptionSheet
        visible={regionSheet}
        onClose={() => setRegionSheet(false)}
        title="지역 선택"
        subtitle="활동 지역 기준"
        options={regionOptions}
        value={region}
        onChange={setRegion}
      />

      <OptionSheet
        visible={roleSheet}
        onClose={() => setRoleSheet(false)}
        title="등급 선택"
        options={[
          { value: '전체' as TradeRole | '전체', label: '전체 등급', count: tradeWorkers.length },
          ...ROLES.map((item) => ({
            value: item as TradeRole | '전체',
            label: item,
            count: tradeWorkers.filter((worker) => worker.grade === item).length,
          })),
        ]}
        value={role}
        onChange={setRole}
      />

      <JobDetailSheet
        job={selected}
        applied={selected ? isApplied(selected.id) : false}
        onClose={() => setSelectedId(null)}
        onToggleApply={handleApply}
        onReport={() => {
          if (guest) {
            requestLogin('신고하려면 로그인이 필요해요.');
            return;
          }
          setReportOpen(true);
        }}
        onViewContact={() => {
          if (guest) {
            requestLogin('연락처를 보려면 로그인이 필요해요.');
            return;
          }
          showToast('연락처는 채용 확정 후 서로에게 공개돼요.');
        }}
        onBlock={() => {
          if (guest) {
            requestLogin('차단하려면 로그인이 필요해요.');
            return;
          }
          if (!selected?.authorId) {
            showToast('작성자 계정을 찾을 수 없어 차단할 수 없어요.');
            return;
          }
          blockUser(selected.authorId, selected.contractor);
          setSelectedId(null);
        }}
      />

      <WorkerDetailSheet
        worker={selectedWorker}
        requested={selectedWorker ? isWorkerRequested(selectedWorker.id) : false}
        mine={selectedWorker ? isMyWorkerIntro(selectedWorker) : false}
        teamMember={selectedWorker ? isTeamMember(selectedWorker.id) : false}
        onClose={() => setSelectedWorkerId(null)}
        onRequest={() => {
          if (selectedWorker) handleRequestWorker(selectedWorker);
        }}
        onToggleTeam={() => {
          if (selectedWorker) toggleTeamMember(selectedWorker);
        }}
      />

      <TeamSheet visible={teamOpen} onClose={() => setTeamOpen(false)} onOpenWorker={(id) => setSelectedWorkerId(id)} />

      <WorkerIntroSheet
        visible={introOpen}
        onClose={() => setIntroOpen(false)}
        onSaved={() => {
          setFeedMode('workers');
        }}
      />

      <ReportSheet visible={reportOpen} onClose={() => setReportOpen(false)} job={selected} defaultTarget="contractor" />

      <UrgentMatchSheet
        visible={urgentOpen}
        onClose={() => setUrgentOpen(false)}
        defaultTrade={feedTrade === '전체' ? '타일' : feedTrade}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.x4, paddingBottom: 130, gap: space.x3 },

  modeSwitch: {
    flexDirection: 'row',
    gap: 4,
    backgroundColor: color.surfaceSunken,
    borderRadius: radius.pill,
    padding: 4,
    marginTop: space.x1,
  },
  modeItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 38,
    borderRadius: radius.pill,
  },
  modeItemActive: { backgroundColor: color.brand, ...shadow.card },
  modeLabel: { fontSize: 13.5, fontWeight: '800', color: color.inkSoft },
  modeLabelActive: { color: '#FFFFFF' },
  modeCount: {
    minWidth: 18,
    paddingHorizontal: 4,
    height: 16,
    borderRadius: 8,
    backgroundColor: 'rgba(16,24,40,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeCountActive: { backgroundColor: '#FFFFFF' },
  modeCountText: { fontSize: 9.5, fontWeight: '800', color: color.inkSoft },

  tradeChips: { paddingHorizontal: space.x4, gap: 6, paddingVertical: 2 },
  tradeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 34,
    paddingHorizontal: 13,
    borderRadius: radius.pill,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
  },
  tradeChipActive: { backgroundColor: color.accent, borderColor: color.accent },
  tradeChipText: { fontSize: 12.5, fontWeight: '700', color: color.inkSoft },
  tradeChipTextActive: { color: '#FFFFFF', fontWeight: '800' },

  filterBar: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    height: 30,
    flexShrink: 1,
  },
  filterPillActive: { backgroundColor: color.brand, borderColor: color.brand },
  filterPillText: { fontSize: 11, fontWeight: '700', color: color.inkSoft, flexShrink: 1 },
  filterPillTextActive: { color: '#FFFFFF' },
  urgentToggle: {
    height: 30,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: color.surface,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  urgentToggleOn: { backgroundColor: color.redSoft, borderColor: '#F7CFCB' },
  urgentToggleText: { fontSize: 11, fontWeight: '700', color: color.inkSoft },
  urgentToggleTextOn: { color: color.red, fontWeight: '800' },
  urgentMatchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    height: 30,
    paddingHorizontal: 9,
    borderRadius: radius.pill,
    backgroundColor: color.accentSoft,
    borderWidth: 1,
    borderColor: '#FFD9C2',
  },
  urgentMatchText: { fontSize: 11, fontWeight: '800', color: color.accentDark },
  availableToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    height: 30,
    paddingHorizontal: 9,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: '#BFEBDC',
    backgroundColor: color.greenSoft,
  },
  availableToggleOn: { backgroundColor: color.green, borderColor: color.green },
  availableToggleText: { fontSize: 11, fontWeight: '800', color: '#08694A' },
  availableToggleTextOn: { color: '#FFFFFF' },

  teamCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: color.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#F8E0B6',
    paddingHorizontal: space.x3,
    paddingVertical: 9,
  },
  teamIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: color.amberSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  teamTitle: { fontSize: 12.5, fontWeight: '800', color: color.ink },
  teamSub: { fontSize: 10, fontWeight: '600', color: color.muted },

  tradeStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: color.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.line,
    paddingHorizontal: space.x3,
    paddingVertical: 7,
  },
  tradeStripIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: color.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tradeStripText: { flex: 1, fontSize: 11, color: color.inkSoft, fontWeight: '600' },

  myIntroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: color.accentSoft,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#FFD9C7',
    paddingHorizontal: space.x3,
    paddingVertical: space.x3,
  },
  myIntroIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: color.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  myIntroTitle: { fontSize: 12.5, fontWeight: '800', color: '#7A3600' },
  myIntroText: { fontSize: 11, lineHeight: 16, fontWeight: '600', color: '#96502A' },
  myIntroCta: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  myIntroCtaText: { fontSize: 11.5, fontWeight: '800', color: color.accentDark },

  urgentSwitchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: color.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.line,
    paddingHorizontal: space.x3,
    paddingVertical: 9,
  },
  urgentSwitchTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  urgentSwitchTitle: { fontSize: 12, fontWeight: '800', color: color.ink },
  urgentSwitchSub: { fontSize: 9.5, lineHeight: 13, fontWeight: '600', color: color.muted },
  miniSwitch: { alignItems: 'center', gap: 3 },
  miniSwitchLabel: { fontSize: 9.5, fontWeight: '800', color: color.muted },
  miniSwitchLabelOn: { color: color.accentDark },
  miniTrack: {
    width: 34,
    height: 19,
    borderRadius: 10,
    backgroundColor: color.lineStrong,
    padding: 2.5,
    justifyContent: 'center',
  },
  miniTrackOn: { backgroundColor: color.accent },
  miniKnob: { width: 14, height: 14, borderRadius: 7, backgroundColor: '#FFFFFF' },
  miniKnobOn: { alignSelf: 'flex-end' },

  listHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  listHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1 },
  listCount: { fontSize: 13, fontWeight: '700', color: color.inkSoft },
  listSub: { fontSize: 10, fontWeight: '600', color: color.muted },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  resetText: { fontSize: 9.5, fontWeight: '700', color: color.inkSoft },
  sortBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
  },
  sortText: { fontSize: 11, fontWeight: '700', color: color.ink },

  list: { gap: space.x2 + 2 },

  empty: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: 40,
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.line,
  },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: color.surfaceSunken,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: { ...font.h3, color: color.ink },
  emptyText: { ...font.small, color: color.muted, textAlign: 'center', paddingHorizontal: 32 },

  noticeCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: color.blueSoft,
    borderRadius: radius.md,
    padding: space.x3,
    borderWidth: 1,
    borderColor: '#D3E0FF',
  },
  noticeText: { flex: 1, fontSize: 11, lineHeight: 16, color: '#2B4C9B', fontWeight: '600' },

  appliedCard: {
    backgroundColor: color.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.line,
    padding: space.x3,
    gap: 5,
  },
  appliedTitle: { fontSize: 12, fontWeight: '800', color: color.ink, marginBottom: 2 },
  appliedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: color.surfaceAlt,
    borderRadius: radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 7,
  },
  appliedDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: color.green },
  appliedJobTitle: { flex: 1, fontSize: 11.5, fontWeight: '700', color: color.ink },
});
