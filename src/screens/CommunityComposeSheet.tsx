import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Sheet } from '../components/Sheet';
import { Button, Chip, FieldLabel } from '../components/ui';
import { COMMUNITY_CATEGORIES } from '../data/community';
import { TRADE_KEYS } from '../data/trades';
import { useApp } from '../store/AppStore';
import { color, font, space } from '../theme';
import { CommunityCategory, TradeKind } from '../types';

export function CommunityComposeSheet({
  visible,
  onClose,
  initialTrade = '타일',
}: {
  visible: boolean;
  onClose: () => void;
  initialTrade?: TradeKind;
}) {
  const { addCommunityPost, guest, requestLogin, showToast } = useApp();
  const [trade, setTrade] = useState<TradeKind>(initialTrade);
  const [category, setCategory] = useState<CommunityCategory>('시공 질문');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  const submit = () => {
    if (guest) {
      requestLogin('커뮤니티에 글을 쓰려면 로그인이 필요해요.');
      return;
    }
    if (title.trim().length < 2) {
      showToast('제목을 2자 이상 입력해 주세요.');
      return;
    }
    if (body.trim().length < 10) {
      showToast('내용을 10자 이상 입력해 주세요.');
      return;
    }
    addCommunityPost({ category, trade, title, body });
    setTitle('');
    setBody('');
    setCategory('시공 질문');
    onClose();
    showToast('커뮤니티에 글을 올렸어요.');
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="커뮤니티 글쓰기"
      subtitle="시공 질문 · 현장 팁 · 체불/노쇼 주의를 공정별로 나눠 공유해요"
      footer={<Button label="커뮤니티에 올리기" icon="send" onPress={submit} />}
    >
      <View style={{ gap: 5 }}>
        <FieldLabel label="공정 태그" required />
        <View style={styles.wrapRow}>
          {TRADE_KEYS.map((item) => (
            <Chip key={item} label={item} active={trade === item} onPress={() => setTrade(item)} />
          ))}
        </View>
      </View>

      <View style={{ gap: 5 }}>
        <FieldLabel label="글 분류" required />
        <View style={styles.wrapRow}>
          {COMMUNITY_CATEGORIES.map((item) => (
            <Chip key={item} label={item} active={category === item} onPress={() => setCategory(item)} />
          ))}
        </View>
      </View>

      <View style={{ gap: 5 }}>
        <FieldLabel label="제목" required />
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="예) 600×1200 포세린 벽체 혼자 붙이는 팁 있을까요?"
          placeholderTextColor={color.muted}
          style={styles.input}
          maxLength={60}
        />
      </View>

      <View style={{ gap: 5 }}>
        <FieldLabel label="내용" required hint="현장 상황·자재·공정을 구체적으로 적으면 답이 빨라요" />
        <TextInput
          value={body}
          onChangeText={setBody}
          placeholder="현장 상황과 궁금한 점을 적어주세요. 업체 실명은 이니셜로 표기해 주세요."
          placeholderTextColor={color.muted}
          multiline
          textAlignVertical="top"
          style={[styles.input, styles.textarea]}
          maxLength={800}
        />
        <Text style={styles.counter}>{body.length}/800</Text>
      </View>

      <View style={styles.notice}>
        <Text style={styles.noticeText}>
          체불·노쇼 공유는 사실에 근거해 주세요. 확인되지 않은 내용이나 실명·상호 전체 공개는 게시가 제한될 수
          있습니다.
        </Text>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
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
  textarea: { minHeight: 130, lineHeight: 20 },
  counter: { ...font.tiny, color: color.muted, textAlign: 'right', fontWeight: '600' },
  notice: { backgroundColor: color.amberSoft, borderRadius: 10, padding: space.x3 },
  noticeText: { fontSize: 10.5, lineHeight: 16, fontWeight: '600', color: '#8A5A0B' },
});
