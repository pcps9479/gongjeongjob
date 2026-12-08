import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Sheet } from '../components/Sheet';
import { Button, Chip, FieldLabel } from '../components/ui';
import { MARKET_CATEGORIES } from '../data/community';
import { TRADE_KEYS } from '../data/trades';
import { useApp } from '../store/AppStore';
import { color, radius, space } from '../theme';
import { MarketCategory, Region, TradeKind } from '../types';
import { comma } from '../utils/format';

const REGIONS: Region[] = ['서울', '경기', '인천', '부산', '대전', '대구', '광주', '울산', '세종', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'];

const MAX_PHOTOS = 3;

export function MarketComposeSheet({
  visible,
  onClose,
  initialTrade = '타일',
}: {
  visible: boolean;
  onClose: () => void;
  initialTrade?: TradeKind;
}) {
  const { addMarketListing, guest, showToast, uploadPhoto } = useApp();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<MarketCategory>('전동공구');
  const [trade, setTrade] = useState<TradeKind>(initialTrade);
  const [region, setRegion] = useState<Region>('서울');
  const [district, setDistrict] = useState('');
  const [price, setPrice] = useState('');
  const [negotiable, setNegotiable] = useState(true);
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const pickPhotos = async () => {
    if (guest) {
      showToast('둘러보기 중에는 사진을 올릴 수 없어요. 로그인 후 이용해 주세요.');
      return;
    }
    if (Platform.OS !== 'web') {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        showToast('사진 접근 권한을 허용해야 사진을 올릴 수 있어요.');
        return;
      }
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: MAX_PHOTOS - photos.length,
      quality: 0.7,
    });
    if (result.canceled) return;
    const picked = result.assets.map((asset) => asset.uri).filter(Boolean);
    setPhotos((prev) => [...prev, ...picked].slice(0, MAX_PHOTOS));
  };

  const submit = async () => {
    if (guest) {
      showToast('둘러보기 중에는 장터에 글을 올릴 수 없어요. 로그인 후 이용해 주세요.');
      return;
    }
    if (title.trim().length < 2) {
      showToast('물건 이름을 2자 이상 입력해 주세요.');
      return;
    }
    const priceNumber = Number(price.replace(/[^0-9]/g, ''));
    if (!priceNumber) {
      showToast('가격을 입력해 주세요.');
      return;
    }
    if (description.trim().length < 5) {
      showToast('물건 상태와 거래 방법을 5자 이상 적어주세요.');
      return;
    }
    setSaving(true);
    let imageUrls: string[] = [];
    try {
      imageUrls = await Promise.all(photos.map((uri) => uploadPhoto(uri)));
    } catch (error) {
      showToast(`사진 업로드에 실패했어요: ${(error as Error).message}`);
      setSaving(false);
      return;
    }
    const saved = await addMarketListing({
      title,
      category,
      trade,
      region,
      district,
      price: priceNumber,
      negotiable,
      description,
      status: '판매중',
      imageUrls,
    });
    setSaving(false);
    if (!saved) return;
    setTitle('');
    setDistrict('');
    setPrice('');
    setDescription('');
    setPhotos([]);
    onClose();
    showToast('장터에 물건을 올렸어요. 목록 최상단에 노출됩니다.');
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="공구·자재 장터에 올리기"
      subtitle="중고 전동공구와 남은 자재를 공정·지역으로 연결해 직거래해요"
      footer={<Button label={saving ? '올리는 중…' : '장터에 올리기'} icon="pricetag" onPress={submit} />}
    >
      <View style={{ gap: 5 }}>
        <FieldLabel label="물건 이름" required />
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="예) 보쉬 4인치 그라인더 (사용 3개월)"
          placeholderTextColor={color.muted}
          style={styles.input}
          maxLength={60}
        />
      </View>

      <View style={{ gap: 5 }}>
        <FieldLabel label="분류" required />
        <View style={styles.wrapRow}>
          {MARKET_CATEGORIES.map((item) => (
            <Chip key={item} label={item} active={category === item} onPress={() => setCategory(item)} />
          ))}
        </View>
      </View>

      <View style={{ gap: 5 }}>
        <FieldLabel label="관련 공정" required />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollRow}>
          {TRADE_KEYS.map((item) => (
            <Chip key={item} label={item} active={trade === item} onPress={() => setTrade(item)} />
          ))}
        </ScrollView>
      </View>

      <View style={{ gap: 5 }}>
        <FieldLabel label="거래 지역" required />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollRow}>
          {REGIONS.map((item) => (
            <Chip key={item} label={item} active={region === item} onPress={() => setRegion(item)} />
          ))}
        </ScrollView>
        <TextInput
          value={district}
          onChangeText={setDistrict}
          placeholder="세부 지역 (예: 하남시 망월동)"
          placeholderTextColor={color.muted}
          style={styles.input}
        />
      </View>

      <View style={{ gap: 5 }}>
        <FieldLabel label="가격" required hint="원 단위" />
        <TextInput
          value={price ? comma(Number(price.replace(/[^0-9]/g, ''))) : ''}
          onChangeText={(text) => setPrice(text.replace(/[^0-9]/g, ''))}
          placeholder="45,000"
          placeholderTextColor={color.muted}
          keyboardType="number-pad"
          style={styles.input}
        />
        <View style={styles.wrapRow}>
          <Chip label="가격 협의 가능" active={negotiable} onPress={() => setNegotiable(!negotiable)} />
        </View>
      </View>

      <View style={{ gap: 5 }}>
        <FieldLabel label="물건 상태 · 거래 방법" required />
        <TextInput
          value={description}
          onChangeText={setDescription}
          placeholder="사용 기간, 상태, 포함 구성품, 직거래/택배 여부를 적어주세요."
          placeholderTextColor={color.muted}
          multiline
          textAlignVertical="top"
          style={[styles.input, styles.textarea]}
          maxLength={600}
        />
      </View>

      <View style={{ gap: 6 }}>
        <FieldLabel label="사진" hint={`${photos.length}/${MAX_PHOTOS} · 실제 사진이 상세에 표시됩니다`} />
        <View style={styles.wrapRow}>
          {photos.map((uri, index) => (
            <View key={`${uri}-${index}`} style={styles.thumbWrap}>
              <Image source={{ uri }} style={styles.thumb} />
              <Pressable
                onPress={() => setPhotos((prev) => prev.filter((_, i) => i !== index))}
                accessibilityRole="button"
                accessibilityLabel="사진 삭제"
                style={styles.thumbRemove}
              >
                <Ionicons name="close" size={11} color="#FFFFFF" />
              </Pressable>
            </View>
          ))}
          {photos.length < MAX_PHOTOS ? (
            <Pressable
              onPress={pickPhotos}
              accessibilityRole="button"
              accessibilityLabel="사진 선택"
              testID="market-pick-photo"
              style={styles.addPhoto}
            >
              <Ionicons name="camera-outline" size={18} color={color.inkSoft} />
              <Text style={styles.addPhotoText}>사진 추가</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  scrollRow: { gap: 6, paddingRight: space.x2 },
  input: {
    backgroundColor: color.surfaceAlt,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: 10,
    paddingHorizontal: space.x3,
    paddingVertical: 10,
    fontSize: 13,
    fontWeight: '600',
    color: color.ink,
  },
  textarea: { minHeight: 100, lineHeight: 20 },
  thumbWrap: { width: 72, height: 72 },
  thumb: { width: 72, height: 72, borderRadius: radius.sm, backgroundColor: color.surfaceSunken },
  thumbRemove: {
    position: 'absolute',
    top: -5,
    right: -5,
    width: 19,
    height: 19,
    borderRadius: 10,
    backgroundColor: 'rgba(13,22,38,0.82)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addPhoto: {
    width: 72,
    height: 72,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: color.lineStrong,
    backgroundColor: color.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  addPhotoText: { fontSize: 9.5, fontWeight: '700', color: color.inkSoft },
});
