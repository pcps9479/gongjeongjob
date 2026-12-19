import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Sheet } from '../components/Sheet';
import { Badge, Button, Chip } from '../components/ui';
import { ContentModerationSheet } from '../components/ContentModerationSheet';
import { getTrade } from '../data/trades';
import { useApp } from '../store/AppStore';
import { color, font, radius, space } from '../theme';
import { MarketCategory, MarketListing, MarketStatus } from '../types';
import { comma, relativeTimeKo } from '../utils/format';

const STATUS_TONE: Record<MarketStatus, 'green' | 'amber' | 'gray'> = {
  판매중: 'green',
  예약중: 'amber',
  거래완료: 'gray',
};

const STATUSES: MarketStatus[] = ['판매중', '예약중', '거래완료'];

const MARKET_ICON: Record<MarketCategory, React.ComponentProps<typeof Ionicons>['name']> = {
  전동공구: 'construct',
  '타일·자재': 'grid',
  마감재: 'layers',
  기타: 'cube',
};

export function MarketDetailSheet({ listing, onClose }: { listing: MarketListing | null; onClose: () => void }) {
  const { guest, showToast, requestLogin, updateMarketStatus, account, profile } = useApp();
  const [panelOpen, setPanelOpen] = useState(false);
  const [requested, setRequested] = useState(false);
  const [message, setMessage] = useState('');
  const [moderateOpen, setModerateOpen] = useState(false);

  const buyerName = account?.role === 'contractor' ? account.businessName || account.name : profile.name;

  useEffect(() => {
    if (!listing) return;
    setPanelOpen(false);
    setRequested(false);
    setMessage(
      `안녕하세요, 게시하신 '${listing.title}' 보고 연락드립니다. 아직 ${listing.status}이면 거래 가능한 시간과 장소 알려주실 수 있을까요? 감사합니다. - ${buyerName}`,
    );
  }, [listing, buyerName]);

  const sendRequest = () => {
    if (!listing) return;
    if (guest) {
      requestLogin('판매자에게 연락을 요청하려면 로그인이 필요해요.');
      return;
    }
    if (listing.isMine) {
      showToast('내가 올린 물건이에요.');
      return;
    }
    setRequested(true);
    setPanelOpen(false);
    showToast(`${listing.seller}님에게 연락·채팅 요청을 보냈어요. 수락하면 연락처가 열립니다.`);
  };

  return (
    <Sheet
      visible={!!listing}
      onClose={onClose}
      title={listing ? '공구·자재 장터' : '장터'}
      subtitle={listing ? `${listing.seller} · ${listing.sellerBadge}` : undefined}
      maxHeightRatio={0.9}
    >
      {listing ? (
        <>
          <View style={styles.thumb}>
            {listing.imageUrls && listing.imageUrls.length ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photoRow}>
                {listing.imageUrls.map((uri) => (
                  <Image key={uri} source={{ uri }} style={styles.photo} />
                ))}
              </ScrollView>
            ) : (
              <Ionicons name={MARKET_ICON[listing.category]} size={34} color="rgba(255,255,255,0.9)" />
            )}
            <View style={styles.thumbBadges}>
              <Badge label={listing.category} tone="navy" small />
              <Badge label={listing.trade} tone={getTrade(listing.trade).tone} small />
            </View>
            <View style={styles.thumbStatus}>
              <Badge label={listing.status} tone={STATUS_TONE[listing.status]} small />
            </View>
          </View>

          <View style={styles.titleRow}>
            <Text style={styles.title}>{listing.title}</Text>
            {listing.isMine ? <Badge label="내 글" tone="purple" small /> : null}
          </View>

          <View style={styles.priceRow}>
            <Text style={styles.price}>{comma(listing.price)}원</Text>
            {listing.negotiable ? <Badge label="가격 협의" tone="accent" small /> : null}
            <View style={{ flex: 1 }} />
            <Text style={styles.meta}>
              {listing.region} {listing.district}
            </Text>
          </View>

          <View style={styles.infoRow}>
            <Ionicons name="time-outline" size={12} color={color.muted} />
            <Text style={styles.infoText}>
              {relativeTimeKo(listing.createdAt)} · 조회 {listing.views}
            </Text>
          </View>

          <Text style={styles.description}>{listing.description}</Text>

          {listing.isMine ? (
            <View style={styles.myBox}>
              <Text style={styles.myBoxTitle}>거래 상태 바꾸기</Text>
              <View style={styles.chipRow}>
                {STATUSES.map((status) => (
                  <Chip
                    key={status}
                    label={status}
                    active={listing.status === status}
                    onPress={() => {
                      updateMarketStatus(listing.id, status);
                      showToast(`거래 상태를 '${status}'로 바꿨어요.`);
                    }}
                  />
                ))}
              </View>
            </View>
          ) : requested ? (
            <View style={styles.requestedBox}>
              <Ionicons name="checkmark-circle" size={18} color={color.green} />
              <View style={{ flex: 1 }}>
                <Text style={styles.requestedTitle}>연락·채팅 요청을 보냈어요</Text>
                <Text style={styles.requestedText}>
                  판매자가 수락하면 서로의 연락처가 열립니다. 거래는 안전한 장소에서 직접 확인 후 진행하세요.
                </Text>
              </View>
            </View>
          ) : panelOpen ? (
            <View style={styles.panel}>
              <Text style={styles.panelTitle}>연락 · 채팅 요청</Text>
              <Text style={styles.panelSub}>판매자에게 보낼 메시지를 확인해 주세요. 연락처는 수락 후 공개됩니다.</Text>
              <TextInput
                value={message}
                onChangeText={setMessage}
                multiline
                textAlignVertical="top"
                style={styles.messageInput}
              />
              <View style={styles.panelActions}>
                <Button label="취소" variant="outline" size="sm" onPress={() => setPanelOpen(false)} style={{ flex: 1 }} />
                <Button label="요청 보내기" icon="send" size="sm" onPress={sendRequest} style={{ flex: 1.4 }} />
              </View>
            </View>
          ) : (
            <View style={{ gap: 6 }}>
              <Button
                label="연락 · 채팅 요청"
                icon="chatbubble-ellipses"
                size="lg"
                onPress={() => setPanelOpen(true)}
              />
              <Text style={styles.footnote}>
                판매자 수락 후 연락처가 열리고, 앱 안에서 대화를 이어갈 수 있어요. 선입금 요구는 주의하세요.
              </Text>
            </View>
          )}

          {!listing.isMine ? (
            <Pressable
              onPress={() => setModerateOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="이 장터 글 신고·차단"
              style={styles.moderateBtn}
            >
              <Ionicons name="alert-circle-outline" size={13} color={color.muted} />
              <Text style={styles.moderateText}>이 글 신고 · 작성자 차단</Text>
            </Pressable>
          ) : null}

          <ContentModerationSheet
            visible={moderateOpen}
            onClose={() => setModerateOpen(false)}
            target={{ type: 'listing', id: listing.id, authorId: listing.authorId, name: listing.seller, isMine: listing.isMine }}
          />
        </>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  thumb: {
    height: 110,
    borderRadius: radius.lg,
    backgroundColor: color.brand,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.x3,
  },
  thumbBadges: { position: 'absolute', top: 10, left: 10, flexDirection: 'row', gap: 4 },
  photoRow: { gap: 6, alignItems: 'center' },
  photo: { width: 190, height: 100, borderRadius: radius.md, backgroundColor: color.brandSoft },
  moderateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: color.line,
  },
  moderateText: { fontSize: 10.5, fontWeight: '700', color: color.muted },
  thumbStatus: { position: 'absolute', top: 10, right: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { flex: 1, ...font.h2, fontSize: 18, color: color.ink, lineHeight: 25 },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  price: { fontSize: 21, fontWeight: '800', color: color.ink, letterSpacing: -0.5 },
  meta: { fontSize: 11.5, fontWeight: '700', color: color.inkSoft },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  infoText: { fontSize: 10.5, fontWeight: '600', color: color.muted },
  description: { ...font.body, fontSize: 13, lineHeight: 20, color: color.inkSoft, fontWeight: '500' },
  myBox: { backgroundColor: color.surfaceAlt, borderRadius: radius.md, padding: space.x3, gap: 8 },
  myBoxTitle: { fontSize: 12, fontWeight: '800', color: color.ink },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  requestedBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: color.greenSoft,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#BFEBDC',
    padding: space.x3,
  },
  requestedTitle: { fontSize: 12.5, fontWeight: '800', color: '#08694A' },
  requestedText: { fontSize: 11, lineHeight: 16, fontWeight: '600', color: '#2E8A6B', marginTop: 2 },
  panel: { backgroundColor: color.surfaceAlt, borderRadius: radius.md, padding: space.x3, gap: 6 },
  panelTitle: { fontSize: 12.5, fontWeight: '800', color: color.ink },
  panelSub: { fontSize: 10.5, lineHeight: 15, fontWeight: '600', color: color.muted },
  messageInput: {
    minHeight: 92,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: radius.sm,
    paddingHorizontal: space.x3,
    paddingVertical: 9,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '600',
    color: color.ink,
  },
  panelActions: { flexDirection: 'row', gap: 6 },
  footnote: { fontSize: 10, lineHeight: 15, fontWeight: '600', color: color.muted, textAlign: 'center' },
});
