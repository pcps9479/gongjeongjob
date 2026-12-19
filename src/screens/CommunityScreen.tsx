import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { OptionSheet } from '../components/OptionSheet';
import { Badge } from '../components/ui';
import { ContentModerationSheet, ModerateTarget } from '../components/ContentModerationSheet';
import { COMMUNITY_CATEGORIES, MARKET_STATUSES } from '../data/community';
import { getTrade, TRADES } from '../data/trades';
import { useApp } from '../store/AppStore';
import { color, font, radius, shadow, space } from '../theme';
import {
  CommunityCategory,
  CommunityPost,
  MarketCategory,
  MarketListing,
  MarketStatus,
  Region,
  TradeFilter,
} from '../types';
import { comma, relativeTimeKo } from '../utils/format';
import { CommunityComposeSheet } from './CommunityComposeSheet';
import { CommunityPostSheet } from './CommunityPostSheet';
import { MarketComposeSheet } from './MarketComposeSheet';
import { MarketDetailSheet } from './MarketDetailSheet';

const REGIONS: Region[] = ['서울', '경기', '인천', '부산', '대전', '대구', '광주', '울산', '세종', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'];

const CATEGORY_TONE = {
  '시공 질문': 'blue',
  '현장 팁': 'green',
  '체불·노쇼 주의': 'red',
} as const;

const MARKET_ICON: Record<MarketCategory, React.ComponentProps<typeof Ionicons>['name']> = {
  전동공구: 'construct',
  '타일·자재': 'grid',
  마감재: 'layers',
  기타: 'cube',
};

const STATUS_TONE: Record<MarketStatus, 'green' | 'amber' | 'gray'> = {
  판매중: 'green',
  예약중: 'amber',
  거래완료: 'gray',
};

type Segment = 'community' | 'market';
export type CommunityComposeKind = 'community' | 'market' | 'auto' | null;

function SegmentSwitch({ value, onChange, counts }: { value: Segment; onChange: (next: Segment) => void; counts: { community: number; market: number } }) {
  const items: { key: Segment; label: string; icon: React.ComponentProps<typeof Ionicons>['name']; count: number }[] = [
    { key: 'community', label: '커뮤니티', icon: 'chatbubbles', count: counts.community },
    { key: 'market', label: '공구·자재 장터', icon: 'pricetags', count: counts.market },
  ];
  return (
    <View style={styles.segment}>
      {items.map((item) => {
        const active = value === item.key;
        return (
          <Pressable
            key={item.key}
            onPress={() => onChange(item.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={item.label}
            style={({ pressed }) => [styles.segmentItem, active && styles.segmentItemActive, pressed && { opacity: 0.8 }]}
          >
            <Ionicons name={item.icon} size={14} color={active ? '#FFFFFF' : color.inkSoft} />
            <Text style={[styles.segmentLabel, active && styles.segmentLabelActive]}>{item.label}</Text>
            <View style={[styles.segmentCount, active && styles.segmentCountActive]}>
              <Text style={[styles.segmentCountText, active && { color: color.accentDark }]}>{item.count}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

function FilterPill({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={({ pressed }) => [styles.filterPill, active && styles.filterPillActive, pressed && { opacity: 0.7 }]}
    >
      <Text style={[styles.filterPillText, active && { color: '#FFFFFF' }]} numberOfLines={1}>
        {label}
      </Text>
      <Ionicons name="chevron-down" size={11} color={active ? '#FFFFFF' : color.muted} />
    </Pressable>
  );
}

function CommunityCard({ post, onPress, onModerate }: { post: CommunityPost; onPress: () => void; onModerate: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${post.category} ${post.title}`}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}
    >
      <View style={styles.cardTop}>
        <Badge label={post.trade} tone={getTrade(post.trade).tone} icon={getTrade(post.trade).icon} small />
        <Badge label={post.category} tone={CATEGORY_TONE[post.category]} small />
        {post.isMine ? <Badge label="내 글" tone="purple" small /> : null}
        <View style={{ flex: 1 }} />
        <Text style={styles.time}>{relativeTimeKo(post.createdAt)}</Text>
        <Pressable
          onPress={onModerate}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={`${post.title} 신고·차단`}
          testID={`post-moderate-${post.id}`}
          style={styles.menuBtn}
        >
          <Ionicons name="ellipsis-horizontal" size={14} color={color.muted} />
        </Pressable>
      </View>
      <Text style={styles.postTitle} numberOfLines={2}>
        {post.title}
      </Text>
      <Text style={styles.postBody} numberOfLines={2}>
        {post.body}
      </Text>
      <View style={styles.cardFooter}>
        <Text style={styles.author} numberOfLines={1}>
          {post.author} · {post.authorBadge}
        </Text>
        <View style={styles.footerStat}>
          <Ionicons name={post.liked ? 'heart' : 'heart-outline'} size={12} color={post.liked ? color.accent : color.muted} />
          <Text style={styles.footerStatText}>{post.likes}</Text>
        </View>
        <View style={styles.footerStat}>
          <Ionicons name="chatbubble-outline" size={11} color={color.muted} />
          <Text style={styles.footerStatText}>{post.comments.length}</Text>
        </View>
      </View>
    </Pressable>
  );
}

function MarketCard({ listing, onPress, onModerate }: { listing: MarketListing; onPress: () => void; onModerate: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${listing.title} ${comma(listing.price)}원`}
      style={({ pressed }) => [styles.marketCard, pressed && { opacity: 0.9 }]}
    >
      <View style={styles.marketThumb}>
        <Ionicons name={MARKET_ICON[listing.category]} size={22} color="rgba(255,255,255,0.92)" />
        {listing.status !== '판매중' ? (
          <View style={styles.marketStatusChip}>
            <Text style={styles.marketStatusChipText}>{listing.status}</Text>
          </View>
        ) : null}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.marketTitleRow}>
          <Text style={styles.marketTitle} numberOfLines={1}>
            {listing.title}
          </Text>
          {listing.isMine ? <Badge label="내 글" tone="purple" small /> : null}
        </View>
        <View style={styles.marketPriceRow}>
          <Text style={styles.marketPrice}>{comma(listing.price)}원</Text>
          {listing.negotiable ? <Text style={styles.negotiable}>협의</Text> : null}
          <View style={{ flex: 1 }} />
          <Badge label={listing.status} tone={STATUS_TONE[listing.status]} small />
        </View>
        <Text style={styles.marketMeta} numberOfLines={1}>
          {listing.category} · {listing.trade} · {listing.region} {listing.district}
        </Text>
        <View style={styles.marketFooter}>
          <Text style={styles.marketSeller} numberOfLines={1}>
            {listing.seller} · {relativeTimeKo(listing.createdAt)}
          </Text>
          <Pressable
            onPress={onModerate}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`${listing.title} 신고·차단`}
            style={styles.menuBtn}
          >
            <Ionicons name="ellipsis-horizontal" size={14} color={color.muted} />
          </Pressable>
          <Ionicons name="chevron-forward" size={13} color={color.lineStrong} />
        </View>
      </View>
    </Pressable>
  );
}

export function CommunityScreen({
  composeRequest,
  onComposeHandled,
}: {
  composeRequest?: CommunityComposeKind;
  onComposeHandled?: () => void;
}) {
  const { communityPosts, marketListings, showToast, requestLogin, guest } = useApp();
  const [segment, setSegment] = useState<Segment>('community');
  const [trade, setTrade] = useState<TradeFilter>('전체');
  const [category, setCategory] = useState<CommunityCategory | '전체'>('전체');
  const [marketTrade, setMarketTrade] = useState<TradeFilter>('전체');
  const [marketRegion, setMarketRegion] = useState<Region | '전체'>('전체');
  const [marketStatus, setMarketStatus] = useState<MarketStatus | '전체'>('전체');
  const [categorySheet, setCategorySheet] = useState(false);
  const [marketTradeSheet, setMarketTradeSheet] = useState(false);
  const [marketRegionSheet, setMarketRegionSheet] = useState(false);
  const [marketStatusSheet, setMarketStatusSheet] = useState(false);
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [selectedListingId, setSelectedListingId] = useState<string | null>(null);
  const [communityCompose, setCommunityCompose] = useState(false);
  const [marketCompose, setMarketCompose] = useState(false);
  const [moderateTarget, setModerateTarget] = useState<ModerateTarget | null>(null);

  useEffect(() => {
    if (!composeRequest) return;
    const kind = composeRequest === 'auto' ? segment : composeRequest;
    if (guest) {
      requestLogin(kind === 'community' ? '커뮤니티에 글을 쓰려면 로그인이 필요해요.' : '장터에 물건을 올리려면 로그인이 필요해요.');
      onComposeHandled?.();
      return;
    }
    if (kind === 'community') {
      setCommunityCompose(true);
    } else {
      setMarketCompose(true);
    }
    onComposeHandled?.();
    // composeRequest 가 다시 null 로 돌아갈 때는 아무 것도 열지 않는다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [composeRequest]);

  const openCompose = (kind: Segment) => {
    if (guest) {
      requestLogin(kind === 'community' ? '커뮤니티에 글을 쓰려면 로그인이 필요해요.' : '장터에 물건을 올리려면 로그인이 필요해요.');
      return;
    }
    if (kind === 'community') setCommunityCompose(true);
    else setMarketCompose(true);
  };

  const filteredPosts = useMemo(() => {
    const list = communityPosts.filter((post) => {
      if (trade !== '전체' && post.trade !== trade) return false;
      if (category !== '전체' && post.category !== category) return false;
      return true;
    });
    return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [communityPosts, trade, category]);

  const filteredListings = useMemo(() => {
    const list = marketListings.filter((listing) => {
      if (marketTrade !== '전체' && listing.trade !== marketTrade) return false;
      if (marketRegion !== '전체' && listing.region !== marketRegion) return false;
      if (marketStatus !== '전체' && listing.status !== marketStatus) return false;
      return true;
    });
    return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [marketListings, marketTrade, marketRegion, marketStatus]);

  const selectedPost = useMemo(
    () => communityPosts.find((post) => post.id === selectedPostId) ?? null,
    [communityPosts, selectedPostId],
  );
  const selectedListing = useMemo(
    () => marketListings.find((listing) => listing.id === selectedListingId) ?? null,
    [marketListings, selectedListingId],
  );

  const marketFilterCount =
    (marketTrade !== '전체' ? 1 : 0) + (marketRegion !== '전체' ? 1 : 0) + (marketStatus !== '전체' ? 1 : 0);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <SegmentSwitch
          value={segment}
          onChange={setSegment}
          counts={{ community: communityPosts.length, market: marketListings.length }}
        />

        {segment === 'community' ? (
          <>
            {/* 공정 태그 */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tagRow}>
              {(['전체', ...TRADES.map((item) => item.key)] as TradeFilter[]).map((item) => {
                const active = trade === item;
                return (
                  <Pressable
                    key={item}
                    onPress={() => setTrade(item)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={({ pressed }) => [styles.tag, active && styles.tagActive, pressed && { opacity: 0.75 }]}
                  >
                    {item !== '전체' ? (
                      <Ionicons name={getTrade(item).icon} size={11} color={active ? '#FFFFFF' : color.inkSoft} />
                    ) : null}
                    <Text style={[styles.tagText, active && { color: '#FFFFFF' }]}>{item}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={styles.listHeader}>
              <View style={styles.listHeaderLeft}>
                <Text style={styles.listCount}>
                  {trade === '전체' ? '전체' : trade} 글{' '}
                  <Text style={{ color: color.accent }}>{filteredPosts.length}</Text>건
                </Text>
              </View>
              <View style={styles.communityControls}>
                <Pressable
                  onPress={() => setCategorySheet(true)}
                  style={({ pressed }) => [styles.categoryPill, pressed && { opacity: 0.7 }]}
                >
                  <Text style={styles.categoryPillText}>{category === '전체' ? '전체 분류' : category}</Text>
                  <Ionicons name="chevron-down" size={10} color={color.muted} />
                </Pressable>
                <Pressable
                  onPress={() => openCompose('community')}
                  accessibilityRole="button"
                  accessibilityLabel="커뮤니티 글쓰기"
                  style={({ pressed }) => [styles.writeBtn, pressed && { opacity: 0.8 }]}
                >
                  <Ionicons name="create-outline" size={12} color="#FFFFFF" />
                  <Text style={styles.writeBtnText}>글쓰기</Text>
                </Pressable>
              </View>
            </View>

            {filteredPosts.length === 0 ? (
              <View style={styles.empty}>
                <Ionicons name="chatbubbles-outline" size={26} color={color.muted} />
                <Text style={styles.emptyTitle}>아직 이 공정에 글이 없어요</Text>
                <Text style={styles.emptyText}>첫 시공 질문이나 현장 팁을 올려보세요.</Text>
              </View>
            ) : (
              <View style={styles.list}>
                {filteredPosts.map((post) => (
                  <CommunityCard
                    key={post.id}
                    post={post}
                    onPress={() => setSelectedPostId(post.id)}
                    onModerate={() =>
                      setModerateTarget({
                        type: 'post',
                        id: post.id,
                        authorId: post.authorId,
                        name: post.author,
                        isMine: post.isMine,
                      })
                    }
                  />
                ))}
              </View>
            )}

            <Pressable
              onPress={() => {
                setCategory('체불·노쇼 주의');
                showToast('체불·노쇼 주의 글만 모아 봅니다.');
              }}
              style={styles.safetyBanner}
            >
              <View style={styles.safetyIcon}>
                <Ionicons name="shield-checkmark" size={16} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.safetyTitle}>체불·노쇼 주의 공유</Text>
                <Text style={styles.safetyText}>
                  현장에서 겪은 미입금·노쇼 사례를 남겨 다음 사람을 지켜주세요. 신고는 안전센터와 함께 처리됩니다.
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={15} color="#2E8A6B" />
            </Pressable>
          </>
        ) : (
          <>
            <View style={styles.marketFilterBar}>
              <FilterPill
                label={marketTrade === '전체' ? '전체 공정' : marketTrade}
                active={marketTrade !== '전체'}
                onPress={() => setMarketTradeSheet(true)}
              />
              <FilterPill
                label={marketRegion === '전체' ? '지역' : marketRegion}
                active={marketRegion !== '전체'}
                onPress={() => setMarketRegionSheet(true)}
              />
              <FilterPill
                label={marketStatus === '전체' ? '거래 상태' : marketStatus}
                active={marketStatus !== '전체'}
                onPress={() => setMarketStatusSheet(true)}
              />
              <View style={{ flex: 1 }} />
              <Pressable
                onPress={() => openCompose('market')}
                accessibilityRole="button"
                accessibilityLabel="장터에 물건 올리기"
                style={({ pressed }) => [styles.writeBtn, pressed && { opacity: 0.8 }]}
              >
                <Ionicons name="add" size={13} color="#FFFFFF" />
                <Text style={styles.writeBtnText}>내놓기</Text>
              </Pressable>
            </View>

            <View style={styles.listHeader}>
              <View style={styles.listHeaderLeft}>
                <Text style={styles.listCount}>
                  중고 공구·자재 <Text style={{ color: color.accent }}>{filteredListings.length}</Text>건
                </Text>
                <Text style={styles.listSub}>판매중 {marketListings.filter((item) => item.status === '판매중').length}건</Text>
              </View>
              {marketFilterCount > 0 ? (
                <Pressable
                  onPress={() => {
                    setMarketTrade('전체');
                    setMarketRegion('전체');
                    setMarketStatus('전체');
                  }}
                  style={({ pressed }) => [styles.resetBtn, pressed && { opacity: 0.6 }]}
                >
                  <Ionicons name="refresh" size={10} color={color.inkSoft} />
                  <Text style={styles.resetText}>초기화</Text>
                </Pressable>
              ) : null}
            </View>

            {filteredListings.length === 0 ? (
              <View style={styles.empty}>
                <Ionicons name="pricetags-outline" size={26} color={color.muted} />
                <Text style={styles.emptyTitle}>조건에 맞는 물건이 없어요</Text>
                <Text style={styles.emptyText}>공정이나 지역 필터를 넓혀보세요. 남은 자재도 바로 올릴 수 있습니다.</Text>
              </View>
            ) : (
              <View style={styles.list}>
                {filteredListings.map((listing) => (
                  <MarketCard
                    key={listing.id}
                    listing={listing}
                    onPress={() => setSelectedListingId(listing.id)}
                    onModerate={() =>
                      setModerateTarget({
                        type: 'listing',
                        id: listing.id,
                        authorId: listing.authorId,
                        name: listing.seller,
                        isMine: listing.isMine,
                      })
                    }
                  />
                ))}
              </View>
            )}

            <View style={styles.marketNotice}>
              <Ionicons name="information-circle" size={14} color={color.blue} />
              <Text style={styles.marketNoticeText}>
                직거래 전 물건 상태와 포함 구성품을 직접 확인하세요. 선입금 요구나 계좌 이체만 고집하는 거래는
                주의해 주세요.
              </Text>
            </View>
          </>
        )}
      </ScrollView>

      <OptionSheet
        visible={categorySheet}
        onClose={() => setCategorySheet(false)}
        title="글 분류"
        options={[
          {
            value: '전체' as CommunityCategory | '전체',
            label: '전체 분류',
            count: communityPosts.filter((post) => trade === '전체' || post.trade === trade).length,
          },
          ...COMMUNITY_CATEGORIES.map((item) => ({
            value: item as CommunityCategory | '전체',
            label: item,
            count: communityPosts.filter(
              (post) => post.category === item && (trade === '전체' || post.trade === trade),
            ).length,
          })),
        ]}
        value={category}
        onChange={setCategory}
      />

      <OptionSheet
        visible={marketTradeSheet}
        onClose={() => setMarketTradeSheet(false)}
        title="공정 선택"
        options={[
          { value: '전체' as TradeFilter, label: '전체 공정', count: marketListings.length, icon: 'apps-outline' },
          ...TRADES.map((item) => ({
            value: item.key as TradeFilter,
            label: item.key,
            caption: item.tagline,
            count: marketListings.filter((listing) => listing.trade === item.key).length,
            icon: item.icon,
          })),
        ]}
        value={marketTrade}
        onChange={setMarketTrade}
      />

      <OptionSheet
        visible={marketRegionSheet}
        onClose={() => setMarketRegionSheet(false)}
        title="지역 선택"
        options={[
          { value: '전체' as Region | '전체', label: '전체 지역', count: marketListings.length, icon: 'map-outline' },
          ...REGIONS.map((region) => ({
            value: region as Region | '전체',
            label: region,
            count: marketListings.filter((listing) => listing.region === region).length,
          })),
        ]}
        value={marketRegion}
        onChange={setMarketRegion}
      />

      <OptionSheet
        visible={marketStatusSheet}
        onClose={() => setMarketStatusSheet(false)}
        title="거래 상태"
        options={[
          { value: '전체' as MarketStatus | '전체', label: '전체 상태', count: marketListings.length },
          ...MARKET_STATUSES.map((item) => ({
            value: item as MarketStatus | '전체',
            label: item,
            count: marketListings.filter((listing) => listing.status === item).length,
          })),
        ]}
        value={marketStatus}
        onChange={setMarketStatus}
      />

      <CommunityPostSheet post={selectedPost} onClose={() => setSelectedPostId(null)} />
      <MarketDetailSheet listing={selectedListing} onClose={() => setSelectedListingId(null)} />
      <CommunityComposeSheet
        visible={communityCompose}
        onClose={() => setCommunityCompose(false)}
        initialTrade={trade === '전체' ? '타일' : trade}
      />
      <MarketComposeSheet
        visible={marketCompose}
        onClose={() => setMarketCompose(false)}
        initialTrade={marketTrade === '전체' ? '타일' : marketTrade}
      />
      <ContentModerationSheet
        visible={!!moderateTarget}
        onClose={() => setModerateTarget(null)}
        target={moderateTarget}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  menuBtn: { paddingHorizontal: 4, paddingVertical: 2, borderRadius: 6 },
  content: { paddingHorizontal: space.x4, paddingBottom: 130, gap: space.x3 },

  segment: {
    flexDirection: 'row',
    gap: 4,
    backgroundColor: color.surfaceSunken,
    borderRadius: radius.pill,
    padding: 4,
    marginTop: space.x1,
  },
  segmentItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 38,
    borderRadius: radius.pill,
  },
  segmentItemActive: { backgroundColor: color.brand, ...shadow.card },
  segmentLabel: { fontSize: 13, fontWeight: '800', color: color.inkSoft },
  segmentLabelActive: { color: '#FFFFFF' },
  segmentCount: {
    minWidth: 18,
    paddingHorizontal: 4,
    height: 16,
    borderRadius: 8,
    backgroundColor: 'rgba(16,24,40,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentCountActive: { backgroundColor: '#FFFFFF' },
  segmentCountText: { fontSize: 9.5, fontWeight: '800', color: color.inkSoft },

  tagRow: { gap: 6, paddingRight: space.x2 },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 30,
    paddingHorizontal: 11,
    borderRadius: radius.pill,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
  },
  tagActive: { backgroundColor: color.brand, borderColor: color.brand },
  tagText: { fontSize: 11.5, fontWeight: '700', color: color.inkSoft },

  listHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  listHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1 },
  listCount: { fontSize: 13, fontWeight: '700', color: color.inkSoft },
  listSub: { fontSize: 10, fontWeight: '600', color: color.muted },
  communityControls: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 5,
    backgroundColor: color.surface,
  },
  categoryPillText: { fontSize: 10.5, fontWeight: '700', color: color.inkSoft },
  writeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: color.accent,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    height: 30,
  },
  writeBtnText: { fontSize: 11, fontWeight: '800', color: '#FFFFFF' },

  list: { gap: space.x2 + 2 },
  card: {
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.line,
    padding: space.x4,
    gap: 6,
    ...shadow.card,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' },
  time: { ...font.tiny, color: color.muted, fontWeight: '600' },
  postTitle: { ...font.h3, fontSize: 15, color: color.ink, lineHeight: 21 },
  postBody: { fontSize: 11.5, lineHeight: 17, color: color.inkSoft, fontWeight: '500' },
  cardFooter: { flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: color.line, paddingTop: 7, marginTop: 1 },
  author: { flex: 1, fontSize: 10.5, fontWeight: '700', color: color.muted },
  footerStat: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  footerStatText: { fontSize: 10.5, fontWeight: '700', color: color.muted },

  safetyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: color.greenSoft,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#BFEBDC',
    paddingHorizontal: space.x3,
    paddingVertical: space.x3,
  },
  safetyIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: color.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  safetyTitle: { fontSize: 12, fontWeight: '800', color: '#08694A' },
  safetyText: { fontSize: 10, lineHeight: 15, fontWeight: '600', color: '#2E8A6B', marginTop: 1 },

  marketFilterBar: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    height: 30,
    flexShrink: 1,
  },
  filterPillActive: { backgroundColor: color.brand, borderColor: color.brand },
  filterPillText: { fontSize: 10.5, fontWeight: '700', color: color.inkSoft, flexShrink: 1 },

  marketCard: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.line,
    padding: space.x3,
    ...shadow.card,
  },
  marketThumb: {
    width: 58,
    height: 58,
    borderRadius: radius.md,
    backgroundColor: color.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  marketStatusChip: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    backgroundColor: 'rgba(13,22,38,0.75)',
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 1.5,
  },
  marketStatusChipText: { fontSize: 8, fontWeight: '800', color: '#FFFFFF' },
  marketTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  marketTitle: { flex: 1, fontSize: 13.5, fontWeight: '800', color: color.ink },
  marketPriceRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  marketPrice: { fontSize: 16, fontWeight: '800', color: color.ink, letterSpacing: -0.3 },
  negotiable: { fontSize: 9.5, fontWeight: '700', color: color.accentDark },
  marketMeta: { fontSize: 10, fontWeight: '600', color: color.muted },
  marketFooter: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  marketSeller: { flex: 1, fontSize: 9.5, fontWeight: '600', color: color.muted },

  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  resetText: { fontSize: 9.5, fontWeight: '700', color: color.inkSoft },

  empty: {
    alignItems: 'center',
    gap: 5,
    paddingVertical: 34,
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.line,
  },
  emptyTitle: { ...font.h3, color: color.ink },
  emptyText: { ...font.small, color: color.muted, textAlign: 'center', paddingHorizontal: 28 },

  marketNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: color.blueSoft,
    borderRadius: radius.md,
    padding: space.x3,
    borderWidth: 1,
    borderColor: '#D3E0FF',
  },
  marketNoticeText: { flex: 1, fontSize: 11, lineHeight: 16, color: '#2B4C9B', fontWeight: '600' },
});
