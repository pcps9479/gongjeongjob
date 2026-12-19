import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { areaText, getTrade } from '../data/trades';
import { color, font, radius, shadow, space } from '../theme';
import { JobPost } from '../types';
import { fullDateKo } from '../utils/date';
import { comma, contractTotal, dDayLabel, payLabel, rolesLabel } from '../utils/format';
import { Badge } from './ui';

/** 카드 4번째 줄: 출역일과 핵심 현장 조건 한 줄 */
function keyConditionLine(job: JobPost): string {
  const labels = getTrade(job.trade).conditionLabels;
  const parts: string[] = [];
  if (job.conditions.materials) parts.push(labels.materials.label);
  if (job.conditions.meal) parts.push(labels.meal.label);
  if (job.conditions.hoisting) parts.push(labels.hoisting.label);
  if (job.conditions.sameDayPay) parts.push(labels.sameDayPay.label);
  return parts.slice(0, 2).join(' · ') || labels.parking.label;
}

export function JobCard({
  job,
  applied,
  today,
  onPress,
}: {
  job: JobPost;
  applied: boolean;
  today: string;
  onPress: () => void;
}) {
  const dday = dDayLabel(job.date, today);
  const urgent = dday === '오늘' || dday === '내일';
  const trade = getTrade(job.trade);
  const area = areaText(job);
  const onTimeRate = job.onTimePayRate ?? 100;
  const unpaid = job.unpaidCount ?? 0;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${job.trade} 공고 ${job.title}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.topRow}>
        <View style={styles.badges}>
          {job.isMine ? <Badge label="내가 등록" tone="purple" icon="create-outline" small /> : null}
          {job.teamFirst ? <Badge label="팀 선공개" tone="amber" icon="star" small /> : null}
          <Badge label={job.trade} tone={trade.tone} icon={trade.icon} small />
          {job.workTypes.slice(0, 1).map((type) => (
            <Badge key={type} label={type} tone="navy" small />
          ))}
          {job.workTypes.length > 1 ? <Badge label={`+${job.workTypes.length - 1}`} tone="gray" small /> : null}
        </View>
        {applied ? (
          <Badge label="지원 완료" tone="green" icon="checkmark-circle" small />
        ) : urgent ? (
          <View style={styles.urgentPill}>
            <Text style={styles.urgentPillText}>급구</Text>
          </View>
        ) : (
          <Badge label={dday} tone="gray" small />
        )}
      </View>

      <Text style={styles.title} numberOfLines={2}>
        {job.title}
      </Text>

      {/* 1줄: 공정 · 지역 */}
      <View style={styles.line}>
        <Ionicons name="location-outline" size={12.5} color={color.muted} />
        <Text style={styles.lineText} numberOfLines={1}>
          <Text style={styles.lineStrong}>{job.trade}</Text>
          {' · '}
          {job.region} {job.district}
          {' · '}
          {rolesLabel(job.roles)}
        </Text>
      </View>

      {/* 2줄: 일당 / 도급 금액 */}
      <View style={styles.payRow}>
        <View style={[styles.payTypeTag, job.payType === '도급' && styles.payTypeTagPiece]}>
          <Text style={[styles.payTypeText, job.payType === '도급' && { color: color.purple }]}>
            {job.payType}
          </Text>
        </View>
        <Text style={styles.payValue}>{payLabel(job)}</Text>
        {job.payType === '일당' ? <Text style={styles.payUnit}>/일</Text> : null}
        {job.payType === '도급' && area ? (
          <Text style={styles.paySub} numberOfLines={1}>
            {area} · 총 {comma(contractTotal(job))}원
          </Text>
        ) : null}
      </View>

      {/* 3줄: 정시입금 · 체불 신뢰 배지 */}
      <View style={styles.trustRow}>
        <View style={styles.trustBadge}>
          <Ionicons name="shield-checkmark" size={12} color={color.green} />
          <Text style={styles.trustText}>
            정시입금 <Text style={styles.trustStrong}>{onTimeRate}%</Text> · 체불 {unpaid}건
          </Text>
        </View>
        <Text style={styles.contractor} numberOfLines={1}>
          {job.contractor}
        </Text>
        <View style={styles.ratingRow}>
          <Ionicons name="star" size={10} color="#F5A524" />
          <Text style={styles.rating}>{job.contractorRating.toFixed(1)}</Text>
        </View>
      </View>

      {/* 4줄: 출역일 · 핵심 조건 */}
      <View style={styles.line}>
        <Ionicons name="calendar-outline" size={12.5} color={urgent ? color.accent : color.inkSoft} />
        <Text style={[styles.lineText, urgent && { color: color.accentDark }]} numberOfLines={1}>
          <Text style={styles.lineStrong}>{urgent ? `${dday} · ` : ''}{fullDateKo(job.date)}</Text>
          {' '}
          {job.startTime}
          {' · '}
          {keyConditionLine(job)}
        </Text>
        <Ionicons name="chevron-forward" size={13} color={color.lineStrong} />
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
  pressed: { transform: [{ scale: 0.994 }], opacity: 0.94 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  badges: { flexDirection: 'row', gap: 4, flex: 1, flexWrap: 'wrap' },
  urgentPill: {
    backgroundColor: color.accent,
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
  },
  urgentPillText: { fontSize: 10.5, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.1 },
  title: { ...font.h3, fontSize: 16, fontWeight: '800', color: color.ink, lineHeight: 22, letterSpacing: -0.3 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  lineText: { flex: 1, fontSize: 11.5, color: color.inkSoft, fontWeight: '600' },
  lineStrong: { fontWeight: '800', color: color.ink },

  payRow: { flexDirection: 'row', alignItems: 'baseline', gap: 5, marginTop: 1 },
  payTypeTag: {
    backgroundColor: color.accentSoft,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
    alignSelf: 'center',
  },
  payTypeTagPiece: { backgroundColor: color.purpleSoft },
  payTypeText: { fontSize: 10, fontWeight: '800', color: color.accentDark },
  payValue: { fontSize: 19, fontWeight: '800', color: color.brandDeep, letterSpacing: -0.4 },
  payUnit: { fontSize: 11.5, color: color.muted, fontWeight: '600' },
  paySub: { flex: 1, fontSize: 10.5, color: color.muted, fontWeight: '600', textAlign: 'right' },

  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: color.greenSoft,
    borderRadius: radius.xs,
    paddingHorizontal: 7,
    paddingVertical: 5,
  },
  trustBadge: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  trustText: { fontSize: 10.5, fontWeight: '700', color: '#08694A' },
  trustStrong: { fontWeight: '900', color: color.green },
  contractor: { flex: 1, fontSize: 10.5, fontWeight: '700', color: '#2E8A6B', textAlign: 'right' },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 1.5 },
  rating: { fontSize: 10.5, fontWeight: '800', color: '#2E8A6B' },
});
