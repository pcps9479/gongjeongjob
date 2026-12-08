import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useApp } from '../store/AppStore';
import { color, radius, space } from '../theme';
import { Sheet } from './Sheet';
import { Button, FieldLabel } from './ui';

export type ModerateTarget = {
  type: 'post' | 'comment' | 'listing' | 'job' | 'worker' | 'contractor';
  id: string;
  authorId?: string;
  name: string;
  isMine?: boolean;
};

const REASONS = ['스팸·광고', '욕설·비방', '허위 정보', '사기·금전 피해', '기타'];

const TARGET_LABEL: Record<ModerateTarget['type'], string> = {
  post: '게시글',
  comment: '댓글',
  listing: '장터 글',
  job: '공고',
  worker: '기술자 자기소개',
  contractor: '발주처',
};

export function ContentModerationSheet({
  visible,
  onClose,
  target,
}: {
  visible: boolean;
  onClose: () => void;
  target: ModerateTarget | null;
}) {
  const { reportContent, blockUser, sessionUserId, showToast } = useApp();
  const [reason, setReason] = useState<string | null>(null);
  const [detail, setDetail] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setReason(null);
    setDetail('');
    setBusy(false);
  }, [visible, target?.id]);

  if (!target) return null;

  const canBlock = !!target.authorId && target.authorId !== sessionUserId;
  const canReport = target.authorId !== sessionUserId;

  const submit = async () => {
    if (!reason) {
      showToast('신고 사유를 골라주세요.');
      return;
    }
    setBusy(true);
    await reportContent({
      targetType: target.type,
      targetId: target.id,
      targetAuthorId: target.authorId,
      targetName: target.name,
      reason,
      detail,
    });
    setBusy(false);
    onClose();
  };

  const block = async () => {
    if (!target.authorId) return;
    setBusy(true);
    await blockUser(target.authorId, target.name);
    setBusy(false);
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={`${TARGET_LABEL[target.type]} 신고 · 차단`}
      subtitle={`${target.name} · 신고는 비공개로 처리되고, 차단하면 이 작성자의 글이 피드에서 숨겨집니다`}
      footer={
        canReport ? (
          <Button
            label={busy ? '접수 중…' : '신고 접수하기'}
            icon="shield-checkmark"
            size="lg"
            variant={reason ? 'primary' : 'outline'}
            disabled={!reason || busy}
            onPress={submit}
          />
        ) : (
          <Button label="닫기" variant="dark" size="lg" onPress={onClose} />
        )
      }
    >
      {!canReport ? (
        <View style={styles.notice}>
          <Ionicons name="information-circle" size={14} color={color.inkSoft} />
          <Text style={styles.noticeText}>내가 쓴 글은 신고·차단할 수 없어요.</Text>
        </View>
      ) : (
        <>
          <View style={styles.notice}>
            <Ionicons name="lock-closed" size={13} color={color.inkSoft} />
            <Text style={styles.noticeText}>
              신고자 정보는 상대방에게 공개되지 않아요. 허위 신고는 이용이 제한될 수 있습니다.
            </Text>
          </View>

          <View style={{ gap: 7 }}>
            <FieldLabel label="신고 사유" required />
            <View style={styles.chipWrap}>
              {REASONS.map((item) => {
                const active = reason === item;
                return (
                  <Pressable
                    key={item}
                    onPress={() => setReason(item)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active }}
                    accessibilityLabel={`신고 사유 ${item}`}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{item}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={{ gap: 7 }}>
            <FieldLabel label="상세 내용" hint="선택" />
            <TextInput
              value={detail}
              onChangeText={(text) => setDetail(text.slice(0, 500))}
              placeholder="어떤 점이 문제였는지 적어주시면 확인에 도움이 됩니다."
              placeholderTextColor={color.muted}
              multiline
              textAlignVertical="top"
              style={styles.textarea}
            />
          </View>

          {canBlock ? (
            <Pressable onPress={block} accessibilityRole="button" style={styles.blockRow}>
              <View style={styles.blockIcon}>
                <Ionicons name="person-remove" size={15} color={color.red} />
              </View>
              <View style={{ flex: 1, gap: 1 }}>
                <Text style={styles.blockTitle}>{target.name}님 차단하기</Text>
                <Text style={styles.blockCaption}>이 작성자의 글·댓글이 내 피드에서 즉시 숨겨져요</Text>
              </View>
              <Ionicons name="chevron-forward" size={14} color={color.muted} />
            </Pressable>
          ) : null}
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: color.surfaceAlt,
    borderRadius: radius.sm,
    paddingHorizontal: space.x3,
    paddingVertical: 9,
  },
  noticeText: { flex: 1, fontSize: 10.5, lineHeight: 15, fontWeight: '500', color: color.inkSoft },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: color.surface,
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: color.brand, borderColor: color.brand },
  chipText: { fontSize: 12, fontWeight: '700', color: color.inkSoft },
  chipTextActive: { color: '#FFFFFF' },
  textarea: {
    backgroundColor: color.surfaceAlt,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 78,
    fontSize: 12.5,
    fontWeight: '500',
    color: color.ink,
    lineHeight: 19,
  },
  blockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: radius.md,
    paddingHorizontal: space.x3,
    paddingVertical: 11,
  },
  blockIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: color.redSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  blockTitle: { fontSize: 13, fontWeight: '800', color: color.ink },
  blockCaption: { fontSize: 10, fontWeight: '500', color: color.muted },
});
