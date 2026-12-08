import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Sheet } from '../components/Sheet';
import { Button, Chip, FieldLabel, Stepper } from '../components/ui';
import { getTrade, TRADES } from '../data/trades';
import { newId, useApp } from '../store/AppStore';
import { color, font, radius } from '../theme';
import { ShiftEntry, ShiftStatus, TradeKind } from '../types';
import { fullDateKo } from '../utils/date';
import { comma } from '../utils/format';

const STATUSES: ShiftStatus[] = ['예정', '확정', '완료'];
const MAX_PROOF_PHOTOS = 3;

export function ShiftEntrySheet({
  visible,
  date,
  entry,
  onClose,
  onSave,
  onDelete,
}: {
  visible: boolean;
  date: string;
  entry: ShiftEntry | null;
  onClose: () => void;
  onSave: (entry: ShiftEntry) => void;
  onDelete: (id: string) => void;
}) {
  const [siteName, setSiteName] = useState('');
  const [trade, setTrade] = useState<TradeKind>('타일');
  const [shift, setShift] = useState(1);
  const [dayRate, setDayRate] = useState('330000');
  const [status, setStatus] = useState<ShiftStatus>('예정');
  const [paid, setPaid] = useState(false);
  const [memo, setMemo] = useState('');
  const [photos, setPhotos] = useState<{ uri: string; url?: string }[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const { uploadPhoto, showToast, sessionUserId } = useApp();

  useEffect(() => {
    if (!visible) return;
    setError('');
    if (entry) {
      setSiteName(entry.siteName);
      setTrade(entry.trade);
      setShift(entry.shift);
      setDayRate(String(entry.dayRate));
      setStatus(entry.status);
      setPaid(entry.paid);
      setMemo(entry.memo ?? '');
      setPhotos((entry.photoUrls ?? []).map((url) => ({ uri: url, url })));
    } else {
      setSiteName('');
      setTrade('타일');
      setShift(1);
      setDayRate('330000');
      setStatus('예정');
      setPaid(false);
      setMemo('');
      setPhotos([]);
    }
  }, [visible, entry]);

  /** 시공 사진 증빙 — 선택사항. 로그인 상태면 Storage 에 올리고 URL 로 보관한다. */
  const pickPhoto = async () => {
    if (photos.length >= MAX_PROOF_PHOTOS) {
      showToast(`시공 사진은 최대 ${MAX_PROOF_PHOTOS}장까지 올릴 수 있어요.`);
      return;
    }
    try {
      if (Platform.OS !== 'web') {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          showToast('사진 접근 권한을 허용해야 시공 사진을 올릴 수 있어요.');
          return;
        }
      }
      if (!sessionUserId) {
        showToast('로그인하면 시공 사진을 서버에 저장할 수 있어요. 둘러보기 중에는 사진 없이 기록됩니다.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: MAX_PROOF_PHOTOS - photos.length,
        quality: 0.6,
      });
      if (result.canceled) return;
      const picked = result.assets.map((asset) => asset.uri).filter(Boolean);
      const withLocal: { uri: string; url?: string }[] = [
        ...photos,
        ...picked.map((uri) => ({ uri })),
      ].slice(0, MAX_PROOF_PHOTOS);
      setPhotos(withLocal);
      setUploading(true);
      const uploaded = [...withLocal];
      for (let i = 0; i < uploaded.length; i += 1) {
        const item = uploaded[i]!;
        if (item.url) continue;
        try {
          const url = await uploadPhoto(item.uri);
          uploaded[i] = { uri: url, url };
        } catch {
          // 업로드 실패 시에도 기록은 유지한다 (선택 항목)
        }
      }
      setPhotos([...uploaded]);
    } catch (pickError) {
      showToast(`사진을 불러오지 못했어요: ${(pickError as Error).message}`);
    } finally {
      setUploading(false);
    }
  };


  const rate = Number(dayRate.replace(/[^0-9]/g, '') || '0');
  const amount = Math.round(shift * rate);

  const save = () => {
    if (siteName.trim().length < 1) {
      setError('현장명을 입력해 주세요.');
      return;
    }
    if (rate <= 0) {
      setError('일당을 입력해 주세요.');
      return;
    }
    onSave({
      id: entry?.id ?? newId('shift'),
      date,
      siteName: siteName.trim(),
      trade,
      shift,
      dayRate: rate,
      status,
      paid,
      memo: memo.trim() || undefined,
      photoUrls: photos.map((item) => item.url ?? item.uri).filter(Boolean),
    });
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={entry ? '공수 수정' : '공수 추가'}
      subtitle={`${fullDateKo(date)} · ${trade} ${shift}공수 = ${comma(amount)}원`}
      footer={
        <View style={{ gap: 8 }}>
          <Button label={entry ? '수정 저장' : '공수 추가'} icon="checkmark" size="lg" onPress={save} />
          {entry ? (
            <Button
              label="이 공수 삭제"
              variant="danger"
              size="sm"
              icon="trash-outline"
              onPress={() => {
                onDelete(entry.id);
                onClose();
              }}
            />
          ) : null}
        </View>
      }
    >
      <View style={{ gap: 6 }}>
        <FieldLabel label="공정" hint="출역한 공정 태그" />
        <View style={styles.chipRow}>
          {TRADES.map((item) => (
            <Chip
              key={item.key}
              label={item.key}
              icon={item.icon}
              active={trade === item.key}
              onPress={() => {
                setTrade(item.key);
                if (!entry) setDayRate(String(getTrade(item.key).defaultDayRate));
              }}
            />
          ))}
        </View>
      </View>

      <View style={{ gap: 6 }}>
        <FieldLabel label="현장명" required />
        <TextInput
          value={siteName}
          onChangeText={(text) => {
            setSiteName(text);
            setError('');
          }}
          placeholder="예) 송파 헬리오시티 화장실"
          placeholderTextColor={color.muted}
          style={[styles.input, error ? styles.inputError : null]}
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </View>

      <View style={styles.row}>
        <View style={{ flex: 1, gap: 6 }}>
          <FieldLabel label="공수" hint="반차는 0.5" />
          <Stepper
            value={shift}
            onChange={setShift}
            min={0.5}
            max={3}
            step={0.5}
            format={(v) => `${Number.isInteger(v) ? v : v.toFixed(1)}`}
          />
        </View>
        <View style={{ flex: 1.3, gap: 6 }}>
          <FieldLabel label="일당" required />
          <View style={styles.inputRow}>
            <TextInput
              value={dayRate ? comma(Number(dayRate)) : ''}
              onChangeText={(text) => setDayRate(text.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              style={styles.rateInput}
            />
            <Text style={styles.unit}>원</Text>
          </View>
        </View>
      </View>

      <View style={{ gap: 6 }}>
        <FieldLabel label="상태" />
        <View style={styles.chipRow}>
          {STATUSES.map((item) => (
            <Chip key={item} label={item} active={status === item} onPress={() => setStatus(item)} />
          ))}
        </View>
      </View>

      <Pressable onPress={() => setPaid((v) => !v)} style={styles.paidRow}>
        <View style={[styles.checkBox, paid && styles.checkBoxOn]}>
          {paid ? <Ionicons name="checkmark" size={12} color="#FFFFFF" /> : null}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.paidLabel}>임금 수령 완료</Text>
          <Text style={styles.paidHint}>{comma(amount)}원 입금 확인</Text>
        </View>
        <Ionicons name="wallet-outline" size={16} color={paid ? color.green : color.muted} />
      </Pressable>

      <View style={{ gap: 6 }}>
        <FieldLabel label="시공 사진 증빙 (선택)" hint={`최대 ${MAX_PROOF_PHOTOS}장`} />
        <Text style={styles.proofHint}>
          사진을 올리지 않아도 공수 등록은 그대로 됩니다. 올린 사진은 날짜·현장 기록과 함께 보관되고 기록에 📷
          증빙 배지가 붙습니다.
        </Text>
        <View style={styles.proofRow}>
          {photos.map((item, index) => (
            <View key={`${item.uri}-${index}`} style={styles.proofCell}>
              <Image source={{ uri: item.uri }} style={styles.proofImage} resizeMode="cover" />
              <Pressable
                onPress={() => setPhotos((prev) => prev.filter((_, i) => i !== index))}
                accessibilityRole="button"
                accessibilityLabel="시공 사진 삭제"
                hitSlop={6}
                style={styles.proofRemove}
              >
                <Ionicons name="close" size={11} color="#FFFFFF" />
              </Pressable>
            </View>
          ))}
          {photos.length < MAX_PROOF_PHOTOS ? (
            <Pressable
              testID="shift-photo-picker"
              onPress={() => void pickPhoto()}
              accessibilityRole="button"
              accessibilityLabel="시공 사진 증빙 올리기"
              style={({ pressed }) => [styles.proofAdd, pressed && { opacity: 0.7 }]}
            >
              <Ionicons name={uploading ? 'cloud-upload' : 'camera-outline'} size={18} color={color.blue} />
              <Text style={styles.proofAddText}>{uploading ? '올리는 중' : '사진 추가'}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={{ gap: 6 }}>
        <FieldLabel label="메모" />
        <TextInput
          value={memo}
          onChangeText={setMemo}
          placeholder="예) 08:00 집합, 흡착기 지참"
          placeholderTextColor={color.muted}
          style={[styles.input, styles.memoInput]}
          multiline
          textAlignVertical="top"
        />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  input: {
    backgroundColor: color.surfaceAlt,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14.5,
    fontWeight: '600',
    color: color.ink,
  },
  inputError: { borderColor: color.red },
  error: { fontSize: 11, color: color.red, fontWeight: '600' },
  memoInput: { minHeight: 74, lineHeight: 20 },
  row: { flexDirection: 'row', gap: 12 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: color.surfaceAlt,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
  },
  rateInput: { flex: 1, paddingVertical: 10, fontSize: 15, fontWeight: '800', color: color.ink },
  unit: { fontSize: 12, fontWeight: '700', color: color.muted },
  chipRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  paidRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: color.surfaceAlt,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  checkBox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: color.lineStrong,
    backgroundColor: color.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxOn: { backgroundColor: color.green, borderColor: color.green },
  proofHint: { fontSize: 10, lineHeight: 15, fontWeight: '600', color: color.muted },
  proofRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  proofCell: { width: 64, height: 64, borderRadius: radius.sm, overflow: 'hidden' },
  proofImage: { width: '100%', height: '100%', backgroundColor: color.surfaceSunken },
  proofRemove: {
    position: 'absolute',
    top: 3,
    right: 3,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: 'rgba(16,24,40,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  proofAdd: {
    width: 64,
    height: 64,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: '#CFDCFF',
    borderStyle: 'dashed',
    backgroundColor: color.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  proofAddText: { fontSize: 9, fontWeight: '700', color: color.blue },
  paidLabel: { fontSize: 13, fontWeight: '700', color: color.ink },
  paidHint: { ...font.tiny, color: color.muted, fontWeight: '600', marginTop: 1 },
});
