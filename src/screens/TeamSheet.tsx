import { Ionicons } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Sheet } from '../components/Sheet';
import { availableDateLabels } from '../components/WorkerCard';
import { Badge, Button } from '../components/ui';
import { useApp } from '../store/AppStore';
import { color, font, radius, space } from '../theme';
import { comma } from '../utils/format';

/**
 * 내 팀 — 손발 맞은 기술자를 모아 보고 관리하는 시트.
 * 여기서 담은 팀원에게 새 공고를 먼저 공개(팀 선공개)할 수 있다.
 */
export function TeamSheet({
  visible,
  onClose,
  onOpenWorker,
}: {
  visible: boolean;
  onClose: () => void;
  onOpenWorker?: (workerId: string) => void;
}) {
  const { teamMembers, isWorkerRequested, requestWorkerContact, toggleTeamMember, showToast } = useApp();

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={`내 팀 ${teamMembers.length}명`}
      subtitle="손발 맞은 기술자를 담아두고 새 공고를 먼저 공개하세요"
    >
      {teamMembers.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Ionicons name="star-outline" size={24} color={color.amber} />
          </View>
          <Text style={styles.emptyTitle}>아직 담은 팀원이 없어요</Text>
          <Text style={styles.emptyText}>
            구인구직 → 기술자 찾기에서 카드나 상세의 ⭐ 를 누르면 내 팀에 담깁니다. 담은 팀원은 새 공고를
            가장 먼저 받아볼 수 있어요.
          </Text>
        </View>
      ) : (
        <ScrollView style={{ maxHeight: 430 }} contentContainerStyle={{ gap: 8 }} showsVerticalScrollIndicator={false}>
          {teamMembers.map((member) => {
            const worker = member.worker;
            const dates = worker ? availableDateLabels(worker, 3) : [];
            const requested = worker ? isWorkerRequested(worker.id) : false;
            return (
              <View key={member.id} style={styles.row}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{member.name.slice(0, 1)}</Text>
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={styles.nameRow}>
                    <Text style={styles.name} numberOfLines={1}>
                      {member.name}
                    </Text>
                    {worker ? <Badge label={worker.grade} tone="accent" small /> : null}
                    {worker ? <Badge label={worker.trades[0] ?? '타일'} tone="navy" small /> : null}
                    {worker?.dayRate ? (
                      <Text style={styles.rate}>{comma(worker.dayRate)}원/일</Text>
                    ) : null}
                  </View>
                  <Text style={styles.meta} numberOfLines={1}>
                    {dates.length
                      ? `빈 날짜 ${dates.join(' · ')}`
                      : worker
                        ? `${worker.regions.slice(0, 2).join('·') || '지역 협의'} · ${worker.years}년`
                        : '자기소개가 내려갔어요. 목록에서 다시 확인해 주세요.'}
                  </Text>
                </View>
                {worker ? (
                  <Pressable
                    onPress={() => {
                      if (requested) {
                        showToast(`${member.name}님에게 이미 섭외 요청을 보냈어요.`);
                        return;
                      }
                      requestWorkerContact(worker);
                      showToast(`${member.name}님에게 섭외 요청을 보냈어요.`);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`${member.name} 섭외 요청`}
                    style={({ pressed }) => [styles.requestBtn, requested && styles.requestBtnDone, pressed && { opacity: 0.75 }]}
                  >
                    <Ionicons
                      name={requested ? 'checkmark-circle' : 'send'}
                      size={11}
                      color={requested ? color.green : '#FFFFFF'}
                    />
                    <Text style={[styles.requestText, requested && { color: color.green }]}>
                      {requested ? '요청함' : '섭외'}
                    </Text>
                  </Pressable>
                ) : null}
                <Pressable
                  onPress={() => {
                    if (worker) {
                      toggleTeamMember(worker);
                      return;
                    }
                    showToast('목록에 있는 기술자 카드에서 ⭐ 를 눌러 해제해 주세요.');
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`${member.name} 내 팀 해제`}
                  hitSlop={6}
                  style={({ pressed }) => [styles.removeBtn, pressed && { opacity: 0.6 }]}
                >
                  <Ionicons name="star" size={15} color={color.amber} />
                </Pressable>
              </View>
            );
          })}
        </ScrollView>
      )}

      <View style={styles.tip}>
        <Ionicons name="people" size={13} color={color.blue} />
        <Text style={styles.tipText}>
          공고 등록에서 ‘내 팀에게 먼저 공개’를 켜면 팀원에게 먼저 매칭 알림이 가고, 팀원이 지원하면 공고 카드에
          팀 선공개 배지가 표시됩니다.
        </Text>
      </View>

      {teamMembers.length && onOpenWorker ? (
        <Button
          label="기술자 찾기에서 보기"
          variant="outline"
          icon="people-outline"
          onPress={() => {
            const first = teamMembers.find((member) => member.worker);
            if (!first) return;
            onClose();
            onOpenWorker(first.id);
          }}
        />
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: color.surfaceAlt,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.line,
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: color.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' },
  name: { fontSize: 13, fontWeight: '800', color: color.ink, maxWidth: 90 },
  rate: { fontSize: 9.5, fontWeight: '700', color: color.muted },
  meta: { fontSize: 10, fontWeight: '600', color: color.muted },
  requestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    height: 26,
    paddingHorizontal: 8,
    borderRadius: radius.pill,
    backgroundColor: color.brand,
  },
  requestBtnDone: { backgroundColor: color.greenSoft, borderWidth: 1, borderColor: '#BFEBDC' },
  requestText: { fontSize: 10, fontWeight: '800', color: '#FFFFFF' },
  removeBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: color.amberSoft,
    borderWidth: 1,
    borderColor: '#F8E0B6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: 26,
    backgroundColor: color.surfaceAlt,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.line,
    borderStyle: 'dashed',
  },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: color.amberSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { ...font.h3, fontSize: 15, color: color.ink },
  emptyText: {
    fontSize: 11.5,
    lineHeight: 17,
    fontWeight: '600',
    color: color.muted,
    textAlign: 'center',
    paddingHorizontal: 18,
  },
  tip: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: color.blueSoft,
    borderRadius: radius.md,
    padding: space.x3,
    borderWidth: 1,
    borderColor: '#D3E0FF',
  },
  tipText: { flex: 1, fontSize: 11, lineHeight: 16, fontWeight: '600', color: '#2B4C9B' },
});
