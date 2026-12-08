import { Ionicons } from '@expo/vector-icons';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { font, radius, space } from '../theme';

/**
 * 시공 사진 증빙 크게 보기 — 공수 기록에 붙은 사진을 전체 화면으로 확인한다.
 */
export function PhotoViewer({
  urls,
  index = 0,
  title,
  onClose,
}: {
  urls: string[];
  index?: number;
  title?: string;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const current = urls[index];
  if (!current) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root}>
        <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title} numberOfLines={1}>
              {title ?? '시공 사진 증빙'}
            </Text>
            <Text style={styles.counter}>
              {index + 1} / {urls.length}
            </Text>
          </View>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="사진 닫기" hitSlop={10} style={styles.close}>
            <Ionicons name="close" size={22} color="#FFFFFF" />
          </Pressable>
        </View>
        <View style={styles.body}>
          <Image source={{ uri: current }} style={styles.image} resizeMode="contain" accessibilityLabel="시공 사진" />
        </View>
        <View style={[styles.footer, { paddingBottom: insets.bottom + 14 }]}>
          <Ionicons name="camera" size={13} color="#C9D6E8" />
          <Text style={styles.footerText}>공수 기록에 저장된 시공 사진 증빙입니다.</Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: 'rgba(6,12,22,0.97)' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: space.x4,
    paddingBottom: space.x3,
  },
  title: { ...font.h3, color: '#FFFFFF' },
  counter: { ...font.tiny, color: '#9FB0C7', marginTop: 2 },
  close: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.x3 },
  image: { width: '100%', height: '100%', borderRadius: radius.md },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingTop: space.x3,
    paddingHorizontal: space.x4,
  },
  footerText: { ...font.tiny, color: '#9FB0C7', fontWeight: '600' },
});
