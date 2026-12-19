import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Sheet } from '../components/Sheet';
import { Badge, Button } from '../components/ui';
import { ContentModerationSheet } from '../components/ContentModerationSheet';
import { getTrade } from '../data/trades';
import { useApp } from '../store/AppStore';
import { color, font, radius, space } from '../theme';
import { CommunityPost } from '../types';
import { relativeTimeKo } from '../utils/format';

const CATEGORY_TONE = {
  '시공 질문': 'blue',
  '현장 팁': 'green',
  '체불·노쇼 주의': 'red',
} as const;

export function CommunityPostSheet({ post, onClose }: { post: CommunityPost | null; onClose: () => void }) {
  const { togglePostLike, addPostComment, guest, requestLogin, showToast } = useApp();
  const [comment, setComment] = useState('');
  const [moderateOpen, setModerateOpen] = useState(false);

  const submitComment = () => {
    if (!post) return;
    if (guest) {
      requestLogin('댓글을 쓰려면 로그인이 필요해요.');
      return;
    }
    if (comment.trim().length < 2) {
      showToast('댓글을 2자 이상 입력해 주세요.');
      return;
    }
    addPostComment(post.id, comment);
    setComment('');
    showToast('댓글을 남겼어요.');
  };

  return (
    <Sheet
      visible={!!post}
      onClose={onClose}
      title={post ? post.category : '커뮤니티'}
      subtitle={post ? `${post.author} · ${post.authorBadge}` : undefined}
      maxHeightRatio={0.9}
    >
      {post ? (
        <>
          <View style={styles.headRow}>
            <Badge label={post.trade} tone={getTrade(post.trade).tone} icon={getTrade(post.trade).icon} small />
            <Badge label={post.category} tone={CATEGORY_TONE[post.category]} small />
            {post.isMine ? <Badge label="내 글" tone="purple" small /> : null}
            <View style={{ flex: 1 }} />
            <Text style={styles.time}>{relativeTimeKo(post.createdAt)}</Text>
            {!post.isMine ? (
              <Pressable
                onPress={() => setModerateOpen(true)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="이 글 신고·차단"
                style={styles.menuBtn}
              >
                <Ionicons name="ellipsis-horizontal" size={14} color={color.muted} />
              </Pressable>
            ) : null}
          </View>

          <Text style={styles.title}>{post.title}</Text>
          <Text style={styles.body}>{post.body}</Text>

          <View style={styles.actionRow}>
            <Pressable
              onPress={() => {
                if (guest) {
                  requestLogin('좋아요를 누르려면 로그인이 필요해요.');
                  return;
                }
                togglePostLike(post.id);
              }}
              accessibilityRole="button"
              accessibilityLabel="좋아요"
              style={({ pressed }) => [styles.likeBtn, post.liked && styles.likeBtnOn, pressed && { opacity: 0.7 }]}
            >
              <Ionicons
                name={post.liked ? 'heart' : 'heart-outline'}
                size={15}
                color={post.liked ? color.accent : color.inkSoft}
              />
              <Text style={[styles.likeText, post.liked && { color: color.accentDark }]}>좋아요 {post.likes}</Text>
            </Pressable>
            <View style={styles.commentCount}>
              <Ionicons name="chatbubble-outline" size={13} color={color.muted} />
              <Text style={styles.commentCountText}>댓글 {post.comments.length}</Text>
            </View>
          </View>

          <View style={styles.divider} />

          <Text style={styles.sectionTitle}>댓글 {post.comments.length}</Text>
          {post.comments.length === 0 ? (
            <View style={styles.emptyComments}>
              <Ionicons name="chatbubble-ellipses-outline" size={20} color={color.muted} />
              <Text style={styles.emptyText}>첫 댓글을 남겨보세요. 현장 경험이 가장 좋은 답입니다.</Text>
            </View>
          ) : (
            <View style={{ gap: 8 }}>
              {post.comments.map((item) => (
                <View key={item.id} style={styles.commentCard}>
                  <View style={styles.commentHead}>
                    <Text style={styles.commentAuthor}>{item.author}</Text>
                    {item.authorBadge ? <Text style={styles.commentBadge}>{item.authorBadge}</Text> : null}
                    <View style={{ flex: 1 }} />
                    <Text style={styles.commentTime}>{relativeTimeKo(item.createdAt)}</Text>
                  </View>
                  <Text style={styles.commentBody}>{item.body}</Text>
                </View>
              ))}
            </View>
          )}

          <View style={styles.commentInputRow}>
            <TextInput
              value={comment}
              onChangeText={setComment}
              placeholder="현장 경험을 댓글로 남겨주세요"
              placeholderTextColor={color.muted}
              style={styles.commentInput}
              onSubmitEditing={submitComment}
              returnKeyType="send"
            />
            <Button label="등록" size="sm" onPress={submitComment} />
          </View>

          <ContentModerationSheet
            visible={moderateOpen}
            onClose={() => setModerateOpen(false)}
            target={{ type: 'post', id: post.id, authorId: post.authorId, name: post.author, isMine: post.isMine }}
          />
        </>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  menuBtn: { padding: 3 },
  time: { ...font.tiny, color: color.muted, fontWeight: '600' },
  title: { ...font.h2, fontSize: 18, color: color.ink, lineHeight: 25 },
  body: { ...font.body, fontSize: 13.5, lineHeight: 21, color: color.inkSoft, fontWeight: '500' },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  likeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: radius.pill,
    paddingHorizontal: 11,
    paddingVertical: 6,
    backgroundColor: color.surface,
  },
  likeBtnOn: { borderColor: '#FFD9C7', backgroundColor: color.accentSoft },
  likeText: { fontSize: 11.5, fontWeight: '800', color: color.inkSoft },
  commentCount: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  commentCountText: { fontSize: 11, fontWeight: '700', color: color.muted },
  divider: { height: 1, backgroundColor: color.line },
  sectionTitle: { fontSize: 12.5, fontWeight: '800', color: color.ink },
  emptyComments: {
    alignItems: 'center',
    gap: 5,
    paddingVertical: 16,
    backgroundColor: color.surfaceAlt,
    borderRadius: radius.md,
  },
  emptyText: { fontSize: 11, fontWeight: '600', color: color.muted },
  commentCard: { backgroundColor: color.surfaceAlt, borderRadius: radius.md, padding: space.x3, gap: 4 },
  commentHead: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  commentAuthor: { fontSize: 11.5, fontWeight: '800', color: color.ink },
  commentBadge: { fontSize: 9.5, fontWeight: '600', color: color.muted },
  commentTime: { fontSize: 9.5, fontWeight: '600', color: color.muted },
  commentBody: { fontSize: 12, lineHeight: 18, color: color.inkSoft, fontWeight: '500' },
  commentInputRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 2 },
  commentInput: {
    flex: 1,
    height: 40,
    backgroundColor: color.surfaceAlt,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: radius.sm,
    paddingHorizontal: space.x3,
    fontSize: 12.5,
    fontWeight: '600',
    color: color.ink,
  },
});
