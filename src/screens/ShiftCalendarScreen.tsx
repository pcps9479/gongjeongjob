import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PhotoViewer } from '../components/PhotoViewer';
import { Badge, Button, SectionHeader } from '../components/ui';
import { getTrade } from '../data/trades';
import { useApp } from '../store/AppStore';
import { color, font, radius, shadow, space } from '../theme';
import { ShiftEntry, ShiftStatus, TradeKind } from '../types';
import {
  addDays,
  dayTone,
  fullDateKo,
  monthDay,
  monthMatrix,
  monthTitle,
  parseISO,
  sameMonth,
  shiftMonth,
  todayISO,
  WEEKDAYS_KO,
  weekdayKo,
} from '../utils/date';
import { comma, shiftAmount, shiftLabel } from '../utils/format';
import { SettlementRequestSheet } from './SettlementRequestSheet';
import { ShiftEntrySheet } from './ShiftEntrySheet';

const STATUS_COLOR: Record<ShiftStatus, { bg: string; fg: string; dot: string }> = {
  예정: { bg: color.blueSoft, fg: color.blue, dot: color.blue },
  확정: { bg: color.accentSoft, fg: color.accentDark, dot: color.accent },
  완료: { bg: color.greenSoft, fg: color.green, dot: color.green },
};

function statusOf(entries: ShiftEntry[]): ShiftStatus {
  if (entries.some((e) => e.status === '완료')) return '완료';
  if (entries.some((e) => e.status === '확정')) return '확정';
  return '예정';
}

export function ShiftCalendarScreen() {
  const { shifts, saveShift, deleteShift, togglePaid, showToast, myAvailableDates, isDateOpen, toggleAvailableDate, sessionUserId, requireLogin } =
    useApp();
  const today = todayISO();
  const todayDate = parseISO(today);

  const [cursor, setCursor] = useState({ year: todayDate.getFullYear(), month0: todayDate.getMonth() });
  const [selected, setSelected] = useState(today);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<ShiftEntry | null>(null);
  const [unpaidOnly, setUnpaidOnly] = useState(false);
  const [settlementEntry, setSettlementEntry] = useState<ShiftEntry | null>(null);
  const [viewer, setViewer] = useState<{ urls: string[]; title: string } | null>(null);
  const weekDates = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(today, i)), [today]);
  const openCount = weekDates.filter((date) => isDateOpen(date)).length;

  const byDate = useMemo(() => {
    const map = new Map<string, ShiftEntry[]>();
    shifts.forEach((entry) => {
      const list = map.get(entry.date) ?? [];
      list.push(entry);
      map.set(entry.date, list);
    });
    return map;
  }, [shifts]);

  const monthEntries = useMemo(
    () => shifts.filter((e) => sameMonth(e.date, cursor.year, cursor.month0)),
    [shifts, cursor],
  );

  const summary = useMemo(() => {
    const totalShift = monthEntries.reduce((sum, e) => sum + e.shift, 0);
    const expected = monthEntries.reduce((sum, e) => sum + shiftAmount(e), 0);
    const confirmed = monthEntries
      .filter((e) => e.status !== '예정')
      .reduce((sum, e) => sum + shiftAmount(e), 0);
    const paid = monthEntries.filter((e) => e.paid).reduce((sum, e) => sum + shiftAmount(e), 0);
    return { totalShift, expected, confirmed, paid, unpaid: expected - paid };
  }, [monthEntries]);

  const weeks = useMemo(() => monthMatrix(cursor.year, cursor.month0), [cursor]);
  const selectedEntries = byDate.get(selected) ?? [];

  const tradeSummary = useMemo(() => {
    const map = new Map<TradeKind, number>();
    monthEntries.forEach((entry) => map.set(entry.trade, (map.get(entry.trade) ?? 0) + entry.shift));
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [monthEntries]);

  const moveMonth = (delta: number) => {
    const next = shiftMonth(cursor.year, cursor.month0, delta);
    setCursor(next);
    if (!sameMonth(selected, next.year, next.month0)) {
      setSelected(next.year === todayDate.getFullYear() && next.month0 === todayDate.getMonth()
        ? today
        : `${next.year}-${`${next.month0 + 1}`.padStart(2, '0')}-01`);
    }
  };

  const goToday = () => {
    setCursor({ year: todayDate.getFullYear(), month0: todayDate.getMonth() });
    setSelected(today);
  };

  const openAdd = () => {
    if (!requireLogin('공수달력을 저장하려면 로그인이 필요해요.')) return;
    setEditingEntry(null);
    setEditorOpen(true);
  };

  const openEdit = (entry: ShiftEntry) => {
    if (!requireLogin('공수달력을 수정하려면 로그인이 필요해요.')) return;
    setEditingEntry(entry);
    setEditorOpen(true);
  };

  const paidRatio = summary.expected > 0 ? summary.paid / summary.expected : 0;

  /** 미수금 = 수령 체크가 안 된 건 중 이미 일한 날(완료 또는 지난 날짜) */
  const unpaidEntries = useMemo(
    () =>
      shifts
        .filter((entry) => !entry.paid && (entry.status === '완료' || entry.date < today))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [shifts, today],
  );
  const unpaidTotal = unpaidEntries.reduce((sum, entry) => sum + shiftAmount(entry), 0);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {!sessionUserId ? (
          <Pressable
            onPress={() => requireLogin('로그인하면 내 출역 기록과 미수금 정산을 저장할 수 있어요.')}
            accessibilityRole="button"
            accessibilityLabel="로그인하고 내 공수달력 쓰기"
            style={({ pressed }) => [styles.guestNotice, pressed && { opacity: 0.85 }]}
          >
            <View style={styles.guestNoticeIcon}>
              <Ionicons name="lock-closed" size={13} color={color.accentDark} />
            </View>
            <Text style={styles.guestNoticeText}>
              지금은 둘러보기 예시예요. 로그인하면 내 출역 기록이 저장돼요.
            </Text>
            <Text style={styles.guestNoticeCta}>로그인</Text>
          </Pressable>
        ) : null}
        {/* 월 요약 */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryTop}>
            <View>
              <Text style={styles.summaryLabel}>{monthTitle(cursor.year, cursor.month0)} 공수</Text>
              <View style={styles.summaryShiftRow}>
                <Text style={styles.summaryShift}>{summary.totalShift}</Text>
                <Text style={styles.summaryShiftUnit}>공수</Text>
              </View>
            </View>
            <View style={styles.summaryRight}>
              <Text style={styles.summaryRightLabel}>예상 수입</Text>
              <Text style={styles.summaryRightValue}>{comma(summary.expected)}원</Text>
            </View>
          </View>

          <View style={styles.dividerLight} />

          <View style={styles.summaryStats}>
            <View style={styles.summaryStat}>
              <Text style={styles.statLabel}>확정 수입</Text>
              <Text style={styles.statValue}>{comma(summary.confirmed)}원</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.summaryStat}>
              <Text style={styles.statLabel}>수령 완료</Text>
              <Text style={[styles.statValue, { color: '#7CE3B8' }]}>{comma(summary.paid)}원</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.summaryStat}>
              <Text style={styles.statLabel}>미수령</Text>
              <Text style={[styles.statValue, summary.unpaid > 0 ? { color: '#FFB59B' } : null]}>
                {comma(summary.unpaid)}원
              </Text>
            </View>
          </View>

          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.min(100, Math.round(paidRatio * 100))}%` }]} />
          </View>
          <Text style={styles.progressCaption}>
            수령률 {Math.round(paidRatio * 100)}% · 미수령 {comma(summary.unpaid)}원
          </Text>

          <View style={styles.tradeRow}>
            {tradeSummary.length === 0 ? (
              <Text style={styles.tradeEmpty}>이번 달 기록된 공정이 없습니다</Text>
            ) : (
              tradeSummary.map(([kind, shiftSum]) => (
                <View key={kind} style={styles.tradePill}>
                  <Ionicons name={getTrade(kind).icon} size={10} color="#FFF1E5" />
                  <Text style={styles.tradePillText}>
                    {kind} {Number.isInteger(shiftSum) ? shiftSum : shiftSum.toFixed(1)}
                  </Text>
                </View>
              ))
            )}
          </View>
        </View>

        {/* 이번 주 빈 날짜 공개 (역매칭) */}
        <View style={styles.reverseCard} testID="reverse-match">
          <View style={styles.reverseHeader}>
            <View style={styles.reverseIcon}>
              <Ionicons name="flash" size={15} color={color.green} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.reverseTitle}>이번 주 빈 날짜 공개(역매칭)</Text>
              <Text style={styles.reverseSub}>켜 둔 날짜에 발주처가 먼저 섭외 요청을 보냅니다</Text>
            </View>
            <Badge
              label={`${openCount}일 공개`}
              tone={openCount ? 'green' : 'gray'}
              icon="flash"
              small
            />
          </View>

          <View style={styles.weekChips}>
            {weekDates.map((date) => {
              const on = isDateOpen(date);
              const isToday = date === today;
              return (
                <Pressable
                  key={date}
                  testID={`slot-${date}`}
                  onPress={() => toggleAvailableDate(date)}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={`${fullDateKo(date)} 빈 날짜 공개`}
                  style={({ pressed }) => [styles.weekChip, on && styles.weekChipOn, pressed && { opacity: 0.75 }]}
                >
                  <Text style={[styles.weekChipDay, on && { color: '#FFFFFF' }]}>
                    {isToday ? '오늘' : weekdayKo(date)}
                  </Text>
                  <Text style={[styles.weekChipNum, on && { color: '#FFFFFF' }]}>{Number(date.slice(8, 10))}</Text>
                  <View style={[styles.weekDot, on && styles.weekDotOn]} />
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.reverseHint}>
            {sessionUserId
              ? openCount
                ? `${myAvailableDates
                    .slice(0, 3)
                    .map((date) => (date === today ? '오늘' : monthDay(date)))
                    .join(', ')}${myAvailableDates.length > 3 ? ' 외' : ''} 공개 중 · '기술자 찾기'에 빈 날짜 배지가 붙어 바로 섭외 요청을 받습니다.`
                : '빈 날짜를 켜면 기술자 찾기 카드에 12/10 가능 배지가 붙어 발주처가 바로 섭외할 수 있어요.'
              : '로그인하면 빈 날짜를 공개하고 발주처 섭외 요청을 받을 수 있어요.'}
          </Text>
        </View>

        {/* 미수금 정산 도우미 */}
        <View style={styles.unpaidCard}>
          <Pressable
            testID="unpaid-toggle"
            onPress={() => setUnpaidOnly((prev) => !prev)}
            accessibilityRole="switch"
            accessibilityState={{ checked: unpaidOnly }}
            accessibilityLabel="미수금만 보기"
            style={({ pressed }) => [styles.unpaidHeader, pressed && { opacity: 0.8 }]}
          >
            <View style={styles.unpaidIcon}>
              <Ionicons name="wallet-outline" size={16} color={color.amber} />
            </View>
            <View style={{ flex: 1, gap: 1 }}>
              <Text style={styles.unpaidTitle}>미수금만 보기</Text>
              <Text style={styles.unpaidSub}>
                정산 지난 {unpaidEntries.length}건 · {comma(unpaidTotal)}원
              </Text>
            </View>
            <View style={[styles.toggleTrack, unpaidOnly && styles.toggleTrackOn]}>
              <View style={[styles.toggleKnob, unpaidOnly && styles.toggleKnobOn]} />
            </View>
          </Pressable>

          {unpaidOnly ? (
            unpaidEntries.length === 0 ? (
              <View style={styles.unpaidEmpty}>
                <Ionicons name="checkmark-circle" size={18} color={color.green} />
                <Text style={styles.unpaidEmptyText}>미수금이 없어요. 모든 정산이 완료됐습니다.</Text>
              </View>
            ) : (
              <View style={{ gap: 6 }}>
                {unpaidEntries.map((entry) => (
                  <View key={entry.id} style={styles.unpaidRow}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.unpaidSite} numberOfLines={1}>
                        {entry.siteName}
                      </Text>
                      <Text style={styles.unpaidMeta}>
                        {fullDateKo(entry.date)} · {entry.trade} · {shiftLabel(entry.shift)}
                      </Text>
                    </View>
                    <Text style={styles.unpaidAmount}>{comma(shiftAmount(entry))}원</Text>
                    <Pressable
                      testID={`settlement-${entry.id}`}
                      onPress={() => setSettlementEntry(entry)}
                      accessibilityRole="button"
                      accessibilityLabel={`${entry.siteName} 정산 요청 문구`}
                      style={({ pressed }) => [styles.settleBtn, pressed && { opacity: 0.7 }]}
                    >
                      <Ionicons name="copy-outline" size={11} color={color.accentDark} />
                      <Text style={styles.settleBtnText}>정산 요청</Text>
                    </Pressable>
                  </View>
                ))}
                <Text style={styles.unpaidHint}>
                  현장별로 문구를 만들어 문자·카톡으로 바로 보낼 수 있어요. 입금 받으면 '임금 수령'을 체크하세요.
                </Text>
              </View>
            )
          ) : null}
        </View>

        {/* 캘린더 */}
        {!unpaidOnly ? (
        <>
        <View style={styles.calendarCard}>
          <View style={styles.calendarHeader}>
            <Pressable onPress={() => moveMonth(-1)} hitSlop={8} style={styles.navBtn}>
              <Ionicons name="chevron-back" size={18} color={color.ink} />
            </Pressable>
            <View style={styles.calendarTitleWrap}>
              <Text style={styles.calendarTitle}>{monthTitle(cursor.year, cursor.month0)}</Text>
              <Pressable onPress={goToday} style={styles.todayBtn}>
                <Text style={styles.todayText}>오늘</Text>
              </Pressable>
            </View>
            <Pressable onPress={() => moveMonth(1)} hitSlop={8} style={styles.navBtn}>
              <Ionicons name="chevron-forward" size={18} color={color.ink} />
            </Pressable>
          </View>

          <View style={styles.weekRow}>
            {WEEKDAYS_KO.map((day, index) => (
              <Text
                key={day}
                style={[
                  styles.weekLabel,
                  index === 0 && { color: color.red },
                  index === 6 && { color: color.blue },
                ]}
              >
                {day}
              </Text>
            ))}
          </View>

          {weeks.map((week, wi) => (
            <View key={`w-${wi}`} style={styles.week}>
              {week.map((iso, di) => {
                if (!iso) return <View key={`e-${wi}-${di}`} style={styles.dayCell} />;
                const entries = byDate.get(iso) ?? [];
                const dayShift = entries.reduce((sum, e) => sum + e.shift, 0);
                const isSelected = selected === iso;
                const isToday = iso === today;
                const status = statusOf(entries);
                const tone = dayTone(iso);
                return (
                  <Pressable
                    key={iso}
                    onPress={() => setSelected(iso)}
                    style={[styles.dayCell, isSelected && styles.dayCellSelected]}
                  >
                    <Text
                      style={[
                        styles.dayNum,
                        tone === 'sun' && { color: color.red },
                        tone === 'sat' && { color: color.blue },
                        isSelected && { color: '#FFFFFF' },
                      ]}
                    >
                      {parseISO(iso).getDate()}
                    </Text>
                    {isToday && !isSelected ? <View style={styles.todayDot} /> : null}
                    {entries.some((e) => (e.photoUrls ?? []).length) ? (
                      <View style={styles.photoDot}>
                        <Ionicons name="camera" size={7} color={isSelected ? '#FFFFFF' : color.blue} />
                      </View>
                    ) : null}
                    {dayShift > 0 ? (
                      <View
                        style={[
                          styles.shiftPill,
                          { backgroundColor: isSelected ? 'rgba(255,255,255,0.22)' : STATUS_COLOR[status].bg },
                        ]}
                      >
                        <Text
                          style={[
                            styles.shiftPillText,
                            { color: isSelected ? '#FFFFFF' : STATUS_COLOR[status].fg },
                          ]}
                        >
                          {Number.isInteger(dayShift) ? dayShift : dayShift.toFixed(1)}
                        </Text>
                      </View>
                    ) : (
                      <View style={styles.shiftPillEmpty} />
                    )}
                  </Pressable>
                );
              })}
            </View>
          ))}

          <View style={styles.legendRow}>
            {(['예정', '확정', '완료'] as ShiftStatus[]).map((item) => (
              <View key={item} style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: STATUS_COLOR[item].dot }]} />
                <Text style={styles.legendText}>{item}</Text>
              </View>
            ))}
            <Text style={styles.legendHint}>칸 안 숫자 = 공수</Text>
          </View>
        </View>

        {/* 선택 날짜 상세 */}
        <View style={styles.selectedCard}>
          <View style={styles.selectedHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.selectedDate}>{fullDateKo(selected)}</Text>
              <Text style={styles.selectedSub}>
                {selectedEntries.length > 0
                  ? `${selectedEntries.reduce((s, e) => s + e.shift, 0)}공수 · ${comma(
                      selectedEntries.reduce((s, e) => s + shiftAmount(e), 0),
                    )}원`
                  : '기록된 공수가 없습니다'}
              </Text>
            </View>
            <Button label="공수 추가" icon="add" size="sm" onPress={openAdd} />
          </View>

          {selectedEntries.length === 0 ? (
            <View style={styles.emptyDay}>
              <Ionicons name="cafe-outline" size={22} color={color.muted} />
              <Text style={styles.emptyDayText}>이 날은 비어 있어요. 현장을 추가해 보세요.</Text>
            </View>
          ) : (
            <View style={{ gap: space.x2 }}>
              {selectedEntries.map((entry) => {
                const tone = STATUS_COLOR[entry.status];
                return (
                  <View key={entry.id} style={styles.entryCard}>
                    <View style={styles.entryTop}>
                      <View style={{ flex: 1, gap: 3 }}>
                        <Text style={styles.entrySite} numberOfLines={1}>
                          {entry.siteName}
                        </Text>
                        <View style={styles.entryMetaRow}>
                          <Badge label={entry.trade} tone={getTrade(entry.trade).tone} small />
                          <Badge label={shiftLabel(entry.shift)} tone={entry.status === '완료' ? 'green' : entry.status === '확정' ? 'accent' : 'blue'} small />
                          <Text style={styles.entryMeta}>
                            일당 {comma(entry.dayRate)}원
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.entryAmount}>{comma(shiftAmount(entry))}원</Text>
                    </View>

                    {entry.memo ? <Text style={styles.entryMemo}>{entry.memo}</Text> : null}

                    {(entry.photoUrls ?? []).length ? (
                      <Pressable
                        testID={`proof-${entry.id}`}
                        onPress={() => setViewer({ urls: entry.photoUrls ?? [], title: `${entry.siteName} 시공 증빙` })}
                        accessibilityRole="button"
                        accessibilityLabel={`${entry.siteName} 시공 사진 증빙 크게 보기`}
                        style={({ pressed }) => [styles.proofRow, pressed && { opacity: 0.8 }]}
                      >
                        {(entry.photoUrls ?? []).slice(0, 3).map((url) => (
                          <Image key={url} source={{ uri: url }} style={styles.proofThumb} resizeMode="cover" />
                        ))}
                        <View style={styles.proofBadge}>
                          <Ionicons name="camera" size={11} color={color.blue} />
                          <Text style={styles.proofBadgeText}>증빙 {(entry.photoUrls ?? []).length}장</Text>
                        </View>
                      </Pressable>
                    ) : null}

                    <View style={styles.entryActions}>
                      <View style={[styles.statusTag, { backgroundColor: tone.bg }]}>
                        <View style={[styles.statusDot, { backgroundColor: tone.dot }]} />
                        <Text style={[styles.statusText, { color: tone.fg }]}>{entry.status}</Text>
                      </View>

                      <Pressable
                        onPress={() => {
                          if (!requireLogin('공수달력 정산을 저장하려면 로그인이 필요해요.')) return;
                          togglePaid(entry.id);
                          showToast(entry.paid ? '미수령으로 바꿨어요.' : '수령 완료로 체크했어요.');
                        }}
                        style={[styles.payToggle, entry.paid && styles.payToggleOn]}
                      >
                        <Ionicons
                          name={entry.paid ? 'checkmark-circle' : 'ellipse-outline'}
                          size={13}
                          color={entry.paid ? color.green : color.muted}
                        />
                        <Text style={[styles.payToggleText, entry.paid && { color: color.green }]}>
                          {entry.paid ? '임금 수령' : '미수령'}
                        </Text>
                      </Pressable>

                      {!entry.paid && (entry.status === '완료' || entry.date < today) ? (
                        <Pressable
                          onPress={() => setSettlementEntry(entry)}
                          accessibilityRole="button"
                          accessibilityLabel={`${entry.siteName} 정산 요청 문구`}
                          style={({ pressed }) => [styles.settleBtn, pressed && { opacity: 0.7 }]}
                        >
                          <Ionicons name="copy-outline" size={11} color={color.accentDark} />
                          <Text style={styles.settleBtnText}>정산 요청</Text>
                        </Pressable>
                      ) : null}

                      <View style={{ flex: 1 }} />

                      <Pressable onPress={() => openEdit(entry)} hitSlop={6} style={styles.iconBtn}>
                        <Ionicons name="create-outline" size={15} color={color.inkSoft} />
                      </Pressable>
                      <Pressable
                        onPress={() => {
                          if (!requireLogin('공수달력을 삭제하려면 로그인이 필요해요.')) return;
                          deleteShift(entry.id);
                          showToast('공수를 삭제했어요.');
                        }}
                        hitSlop={6}
                        style={styles.iconBtn}
                      >
                        <Ionicons name="trash-outline" size={15} color={color.red} />
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>
        </>
        ) : null}

        <View style={styles.tipCard}>
          <SectionHeader title="공수 정산 팁" caption="이번 달 기준으로 자동 계산됩니다" />
          <View style={styles.tipRow}>
            <Ionicons name="calculator-outline" size={14} color={color.inkSoft} />
            <Text style={styles.tipText}>
              총 {summary.totalShift}공수 × 일당 기준 예상 수입 {comma(summary.expected)}원 · 확정 {comma(summary.confirmed)}원
            </Text>
          </View>
          <View style={styles.tipRow}>
            <Ionicons name="alert-circle-outline" size={14} color={color.amber} />
            <Text style={styles.tipText}>
              미수령 {comma(summary.unpaid)}원은 현장별로 '임금 수령' 체크를 눌러 정리하세요.
            </Text>
          </View>
        </View>
      </ScrollView>

      <ShiftEntrySheet
        visible={editorOpen}
        date={selected}
        entry={editingEntry}
        onClose={() => setEditorOpen(false)}
        onSave={(entry) => {
          saveShift(entry);
          showToast(editingEntry ? '공수를 수정했어요.' : '공수를 추가했어요.');
        }}
        onDelete={(id) => {
          deleteShift(id);
          showToast('공수를 삭제했어요.');
        }}
      />

      <SettlementRequestSheet entry={settlementEntry} onClose={() => setSettlementEntry(null)} />

      {viewer ? (
        <PhotoViewer urls={viewer.urls} title={viewer.title} onClose={() => setViewer(null)} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.x4, paddingBottom: 130, gap: space.x3 },

  guestNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: color.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#FFD9C2',
    paddingHorizontal: space.x3,
    paddingVertical: 10,
  },
  guestNoticeIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: color.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestNoticeText: { flex: 1, fontSize: 11.5, lineHeight: 16, fontWeight: '700', color: color.ink },
  guestNoticeCta: { fontSize: 11.5, fontWeight: '800', color: color.accentDark },

  summaryCard: {
    backgroundColor: color.brand,
    borderRadius: radius.lg,
    padding: space.x4,
    gap: 10,
    marginTop: space.x1,
  },
  summaryTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  summaryLabel: { fontSize: 12, fontWeight: '700', color: '#FFE2CC' },
  summaryShiftRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4, marginTop: 2 },
  summaryShift: { fontSize: 34, fontWeight: '800', color: '#FFFFFF', letterSpacing: -1.2 },
  summaryShiftUnit: { fontSize: 15, fontWeight: '700', color: '#FFF1E5' },
  summaryRight: { alignItems: 'flex-end', gap: 3 },
  summaryRightLabel: { fontSize: 11, fontWeight: '700', color: '#FFE2CC' },
  summaryRightValue: { fontSize: 16, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.4 },
  dividerLight: { height: 1, backgroundColor: 'rgba(255,255,255,0.12)' },
  summaryStats: { flexDirection: 'row', alignItems: 'center' },
  summaryStat: { flex: 1, gap: 3 },
  statDivider: { width: 1, height: 26, backgroundColor: 'rgba(255,255,255,0.12)', marginHorizontal: 8 },
  statLabel: { fontSize: 10.5, fontWeight: '700', color: '#FFE2CC' },
  statValue: { fontSize: 13, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.3 },
  progressTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.16)',
    overflow: 'hidden',
  },
  progressFill: { height: 5, borderRadius: 3, backgroundColor: '#4ADE9E' },
  progressCaption: { fontSize: 10.5, fontWeight: '600', color: '#FFE2CC' },
  tradeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 2 },
  tradePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  tradePillText: { fontSize: 10, fontWeight: '800', color: '#FFF3E8' },
  tradeEmpty: { fontSize: 10, fontWeight: '600', color: '#FFE2CC' },

  reverseCard: {
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#BFEBDC',
    padding: space.x3,
    gap: 10,
  },
  reverseHeader: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  reverseIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: color.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reverseTitle: { fontSize: 13, fontWeight: '800', color: color.ink },
  reverseSub: { fontSize: 10, fontWeight: '600', color: color.muted },
  weekChips: { flexDirection: 'row', gap: 5 },
  weekChip: {
    flex: 1,
    alignItems: 'center',
    gap: 1,
    paddingVertical: 7,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: color.surfaceAlt,
  },
  weekChipOn: { backgroundColor: color.green, borderColor: color.green },
  weekChipDay: { fontSize: 9.5, fontWeight: '800', color: color.muted },
  weekChipNum: { fontSize: 13.5, fontWeight: '800', color: color.ink },
  weekDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: color.lineStrong, marginTop: 1 },
  weekDotOn: { backgroundColor: '#FFFFFF' },
  reverseHint: { fontSize: 10, lineHeight: 15, fontWeight: '600', color: color.inkSoft },

  photoDot: { position: 'absolute', top: 2, left: 4 },
  proofRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  proofThumb: { width: 34, height: 34, borderRadius: radius.xs, backgroundColor: color.surfaceSunken },
  proofBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: color.blueSoft,
    borderWidth: 1,
    borderColor: '#CFDCFF',
    borderRadius: radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  proofBadgeText: { fontSize: 9.5, fontWeight: '800', color: color.blue },

  calendarCard: {
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.line,
    padding: space.x3,
    ...shadow.card,
  },
  calendarHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  calendarTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  calendarTitle: { ...font.h3, color: color.ink },
  todayBtn: {
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  todayText: { fontSize: 10.5, fontWeight: '700', color: color.inkSoft },
  navBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: color.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekRow: { flexDirection: 'row', marginTop: 10, marginBottom: 4 },
  weekLabel: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: color.muted,
    paddingVertical: 4,
  },
  week: { flexDirection: 'row' },
  dayCell: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    paddingTop: 6,
    margin: 2,
    borderRadius: radius.sm,
  },
  dayCellSelected: { backgroundColor: color.brand },
  dayNum: { fontSize: 12.5, fontWeight: '700', color: color.ink },
  todayDot: {
    position: 'absolute',
    top: 3,
    right: 5,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: color.accent,
  },
  shiftPill: {
    marginTop: 3,
    minWidth: 22,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 5,
    alignItems: 'center',
  },
  shiftPillText: { fontSize: 9.5, fontWeight: '800' },
  shiftPillEmpty: { height: 15, marginTop: 3 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: color.line },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendDot: { width: 6, height: 6, borderRadius: 3 },
  legendText: { fontSize: 10.5, fontWeight: '700', color: color.inkSoft },
  legendHint: { flex: 1, textAlign: 'right', fontSize: 10, color: color.muted, fontWeight: '500' },

  selectedCard: {
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.line,
    padding: space.x4,
    gap: space.x3,
  },
  selectedHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  selectedDate: { ...font.h3, color: color.ink },
  selectedSub: { ...font.tiny, color: color.muted, fontWeight: '600', marginTop: 2 },
  emptyDay: { alignItems: 'center', gap: 6, paddingVertical: 18 },
  emptyDayText: { ...font.small, color: color.muted, fontWeight: '600' },

  entryCard: {
    backgroundColor: color.surfaceAlt,
    borderRadius: radius.md,
    padding: space.x3,
    gap: 7,
    borderWidth: 1,
    borderColor: color.line,
  },
  entryTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  entrySite: { fontSize: 14, fontWeight: '800', color: color.ink },
  entryMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  entryMeta: { fontSize: 11, color: color.muted, fontWeight: '600' },
  entryAmount: { fontSize: 14, fontWeight: '800', color: color.ink, letterSpacing: -0.3 },
  entryMemo: { fontSize: 11.5, color: color.inkSoft, fontWeight: '500', lineHeight: 17 },
  entryActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radius.xs,
  },
  statusDot: { width: 5, height: 5, borderRadius: 3 },
  statusText: { fontSize: 10.5, fontWeight: '800' },
  payToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: radius.xs,
    borderWidth: 1,
    borderColor: color.lineStrong,
    backgroundColor: color.surface,
  },
  payToggleOn: { borderColor: '#BFEBDC', backgroundColor: color.greenSoft },
  payToggleText: { fontSize: 10.5, fontWeight: '700', color: color.muted },
  iconBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
    alignItems: 'center',
    justifyContent: 'center',
  },

  tipCard: {
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.line,
    padding: space.x4,
    gap: 7,
  },
  tipRow: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  tipText: { flex: 1, fontSize: 11.5, lineHeight: 17, color: color.inkSoft, fontWeight: '600' },

  unpaidCard: {
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.line,
    padding: space.x3,
    gap: 9,
  },
  unpaidHeader: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  unpaidIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: color.amberSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unpaidTitle: { fontSize: 13, fontWeight: '800', color: color.ink },
  unpaidSub: { fontSize: 10.5, fontWeight: '700', color: color.amber },
  toggleTrack: {
    width: 40,
    height: 23,
    borderRadius: 12,
    backgroundColor: color.lineStrong,
    padding: 3,
    justifyContent: 'center',
  },
  toggleTrackOn: { backgroundColor: color.accent },
  toggleKnob: { width: 17, height: 17, borderRadius: 9, backgroundColor: '#FFFFFF' },
  toggleKnobOn: { alignSelf: 'flex-end' },
  unpaidEmpty: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6 },
  unpaidEmptyText: { fontSize: 11.5, fontWeight: '600', color: color.green },
  unpaidRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: color.surfaceAlt,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: color.line,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  unpaidSite: { fontSize: 12, fontWeight: '800', color: color.ink },
  unpaidMeta: { fontSize: 9.5, fontWeight: '600', color: color.muted },
  unpaidAmount: { fontSize: 12, fontWeight: '800', color: color.ink },
  unpaidHint: { fontSize: 10, lineHeight: 15, fontWeight: '600', color: color.muted },
  settleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: color.accentSoft,
    borderWidth: 1,
    borderColor: '#FFD9C7',
    borderRadius: radius.xs,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  settleBtnText: { fontSize: 9.5, fontWeight: '800', color: color.accentDark },
});
