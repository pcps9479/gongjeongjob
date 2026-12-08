import { Ionicons } from '@expo/vector-icons';
import { GestureResponderEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import { color, radius, shadow, space } from '../theme';
import { WorkerIntro } from '../types';
import { addDays, monthDay, todayISO } from '../utils/date';
import { comma } from '../utils/format';
import { Badge } from './ui';

/** 출역 가능일 라벨: 오늘 / 이번 주 / 11/25부터 */
export function availabilityLabel(worker: WorkerIntro, today = todayISO()): string {
  const start = worker.availableFrom;
  if (!start || start <= today) return '오늘부터';
  if (start <= addDays(today, 7)) return '이번 주';
  return `${monthDay(start)}부터`;
}

export function rateLabel(worker: WorkerIntro): string {
  return worker.dayRate ? `${comma(worker.dayRate)}원/일` : '일당 협의';
}

export function WorkerCard({
  worker,
  requested,
  mine,
  onPress,
  onRequest,
}: {
  worker: WorkerIntro;
  requested: boolean;
  /** 지금 보고 있는 사람이 본인 자기소개인지 */
  mine?: boolean;
  onPress: () => void;
  onRequest: () => void;
}) {
  const today = todayISO();
  const photoCount = worker.photos.length;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`기술자 자기소개 ${worker.name} ${worker.grade}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.topRow}>
        <View style={[styles.avatar, { backgroundColor: color.brand }]}>
          <Text style={styles.avatarText}>{worker.name.slice(0, 1)}</Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {worker.name}
            </Text>
            {worker.masked ? <Ionicons name="lock-closed" size={10} color={color.muted} /> : null}
            <Badge label={worker.grade} tone="accent" small />
            {mine ? <Badge label="내 자기소개" tone="purple" small /> : null}
          </View>
          {/* 1줄: 공정 · 경력 · 지역 */}
          <Text style={styles.sub} numberOfLines={1}>
            <Text style={{ fontWeight: '800', color: color.ink }}>{worker.trades.join('·')}</Text>
            {' · 경력 '}
            {worker.years}년 · {worker.regions.slice(0, 3).join('·') || '지역 협의'}
          </Text>
        </View>
        {photoCount > 0 ? (
          <Badge label={`시공사진 ${photoCount}`} tone="blue" icon="images" small />
        ) : worker.verified ? (
          <Badge label="이력 인증" tone="green" icon="shield-checkmark" small />
        ) : null}
      </View>

      {/* 2줄: 희망 일당 */}
      <View style={styles.payRow}>
        <View style={styles.payTypeTag}>
          <Text style={styles.payTypeText}>희망 일당</Text>
        </View>
        <Text style={styles.payValue}>{rateLabel(worker)}</Text>
        <Text style={styles.headlineInline} numberOfLines={1}>
          {worker.headline}
        </Text>
      </View>

      {/* 3줄: 신뢰 배지 */}
      <View style={styles.trustRow}>
        <Ionicons name="shield-checkmark" size={12} color={color.green} />
        <Text style={styles.trustText}>
          {worker.verified ? '이력 인증' : '이력 확인 중'} · 노쇼 <Text style={styles.trustStrong}>0회</Text> · 체불{' '}
          <Text style={styles.trustStrong}>0건</Text>
        </Text>
        <View style={styles.ratingRow}>
          <Ionicons name="star" size={10} color="#F5A524" />
          <Text style={styles.rating}>{worker.rating.toFixed(1)}</Text>
          <Text style={styles.deals}>· {worker.deals}건</Text>
        </View>
      </View>

      {/* 4줄: 출역 가능일 · 핵심 조건 */}
      <View style={styles.footer}>
        <View style={styles.footerLine}>
          <Ionicons name="calendar-outline" size={12.5} color={color.green} />
          <Text style={styles.footerText} numberOfLines={1}>
            <Text style={{ fontWeight: '800', color: color.green }}>{availabilityLabel(worker, today)} 출역</Text>
            {' · '}
            {worker.skills.slice(0, 2).join('·')}
            {worker.tools.length ? ` · ${worker.tools[0]} 지참` : ''}
          </Text>
        </View>
        <Pressable
          onPress={(event: GestureResponderEvent) => {
            event.stopPropagation?.();
            onRequest();
          }}
          accessibilityRole="button"
          accessibilityLabel={`${worker.name} 섭외·연락 요청`}
          style={({ pressed }) => [styles.requestBtn, requested && styles.requestBtnDone, pressed && { opacity: 0.75 }]}
        >
          <Ionicons
            name={requested ? 'checkmark-circle' : 'send'}
            size={12}
            color={requested ? color.green : '#FFFFFF'}
          />
          <Text style={[styles.requestText, requested && { color: color.green }]}>
            {requested ? '요청함' : '섭외 요청'}
          </Text>
        </Pressable>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.line,
    paddingHorizontal: space.x4,
    paddingVertical: space.x3,
    gap: 7,
    ...shadow.card,
  },
  pressed: { transform: [{ scale: 0.994 }], opacity: 0.95 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' },
  name: { fontSize: 14.5, fontWeight: '800', color: color.ink, letterSpacing: -0.3 },
  sub: { fontSize: 10.5, fontWeight: '600', color: color.muted },

  payRow: { flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  payTypeTag: {
    backgroundColor: color.accentSoft,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
    alignSelf: 'center',
  },
  payTypeText: { fontSize: 9.5, fontWeight: '800', color: color.accentDark },
  payValue: { fontSize: 15.5, fontWeight: '800', color: color.ink, letterSpacing: -0.3 },
  headlineInline: { flex: 1, fontSize: 10.5, fontWeight: '600', color: color.muted },

  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: color.greenSoft,
    borderRadius: radius.xs,
    paddingHorizontal: 7,
    paddingVertical: 5,
  },
  trustText: { flex: 1, fontSize: 10.5, fontWeight: '700', color: '#08694A' },
  trustStrong: { fontWeight: '900', color: color.green },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 1.5 },
  rating: { fontSize: 10.5, fontWeight: '800', color: '#2E8A6B' },
  deals: { fontSize: 10, fontWeight: '600', color: '#2E8A6B' },

  footer: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 1 },
  footerLine: { flexDirection: 'row', alignItems: 'center', gap: 4, flex: 1 },
  footerText: { flex: 1, fontSize: 10.5, fontWeight: '600', color: color.inkSoft },
  requestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 30,
    paddingHorizontal: 11,
    borderRadius: radius.pill,
    backgroundColor: color.brand,
  },
  requestBtnDone: { backgroundColor: color.greenSoft, borderWidth: 1, borderColor: '#BFEBDC' },
  requestText: { fontSize: 11, fontWeight: '800', color: '#FFFFFF' },
});
