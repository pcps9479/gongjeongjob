import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Sheet } from '../components/Sheet';
import { Badge, Button } from '../components/ui';
import { getTrade } from '../data/trades';
import { useApp } from '../store/AppStore';
import { color, font, radius, space } from '../theme';
import { ShiftEntry } from '../types';
import { copyText } from '../utils/clipboard';
import { fullDateKo } from '../utils/date';
import { comma, shiftAmount, shiftLabel } from '../utils/format';

/** 현장명·날짜·금액이 담긴 정중한 정산 요청 문자 */
export function settlementMessage(entry: ShiftEntry, senderName: string): string {
  return [
    `안녕하세요, ${entry.siteName} ${entry.trade} 출역 건으로 연락드립니다.`,
    `${fullDateKo(entry.date)} ${shiftLabel(entry.shift)} × ${comma(entry.dayRate)}원 = ${comma(shiftAmount(entry))}원 정산이 아직 확인되지 않아 문의드려요.`,
    '확인 후 입금 부탁드립니다. 감사합니다.',
    `- ${senderName}`,
  ].join('\n');
}

export function SettlementRequestSheet({ entry, onClose }: { entry: ShiftEntry | null; onClose: () => void }) {
  const { profile, account, showToast } = useApp();
  const [copied, setCopied] = useState(false);
  const senderName = account?.name || profile.name;
  const message = entry ? settlementMessage(entry, senderName) : '';

  const handleCopy = async () => {
    const ok = await copyText(message);
    setCopied(ok);
    showToast(ok ? '정산 요청 문구를 복사했어요. 문자·카톡에 붙여넣으세요.' : '복사가 막혔어요. 아래 문구를 길게 눌러 직접 복사해 주세요.');
  };

  return (
    <Sheet
      visible={!!entry}
      onClose={() => {
        setCopied(false);
        onClose();
      }}
      title="정산 요청 문구"
      subtitle="현장명·날짜·금액이 담긴 정중한 요청 문자를 만들어 드려요"
    >
      {entry ? (
        <>
          <View style={styles.summary}>
            <View style={styles.summaryIcon}>
              <Ionicons name={getTrade(entry.trade).icon} size={15} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={styles.summarySite} numberOfLines={1}>
                {entry.siteName}
              </Text>
              <View style={styles.summaryMetaRow}>
                <Badge label={entry.trade} tone={getTrade(entry.trade).tone} small />
                <Badge label={shiftLabel(entry.shift)} tone="navy" small />
                <Text style={styles.summaryMeta}>{fullDateKo(entry.date)}</Text>
              </View>
            </View>
            <Text style={styles.summaryAmount}>{comma(shiftAmount(entry))}원</Text>
          </View>

          <View style={styles.messageBox}>
            <Text selectable style={styles.messageText}>
              {message}
            </Text>
          </View>

          <Button
            label={copied ? '복사 완료 · 다시 복사' : '정산 요청 문구 복사'}
            icon={copied ? 'checkmark-circle' : 'copy'}
            size="lg"
            onPress={handleCopy}
          />
          <Text style={styles.footnote}>
            보내기 전 금액과 날짜를 한 번 더 확인하세요. 임금체불이 계속되면 내 정보 → 안전센터에서 신고할 수 있습니다.
          </Text>
        </>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: color.surfaceAlt,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.line,
    padding: space.x3,
  },
  summaryIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: color.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summarySite: { fontSize: 13, fontWeight: '800', color: color.ink },
  summaryMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  summaryMeta: { fontSize: 10, fontWeight: '600', color: color.muted },
  summaryAmount: { fontSize: 14, fontWeight: '800', color: color.ink },
  messageBox: {
    backgroundColor: '#FBFCFE',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.lineStrong,
    padding: space.x4,
  },
  messageText: { fontSize: 12.5, lineHeight: 20, color: color.ink, fontWeight: '500' },
  footnote: { ...font.tiny, color: color.muted, lineHeight: 16, fontWeight: '500', textAlign: 'center' },
});
