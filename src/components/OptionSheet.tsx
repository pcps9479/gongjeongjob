import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { color, font, radius, space } from '../theme';
import { Sheet } from './Sheet';
import type { IconName } from './ui';

export interface OptionSheetItem<T extends string> {
  value: T;
  label: string;
  caption?: string;
  count?: number;
  icon?: IconName;
}

/** 한 줄 컴팩트 필터에서 여는 선택 바텀시트 (공정·지역 등) */
export function OptionSheet<T extends string>({
  visible,
  onClose,
  title,
  subtitle,
  options,
  value,
  onChange,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  options: OptionSheetItem<T>[];
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <Sheet visible={visible} onClose={onClose} title={title} subtitle={subtitle} maxHeightRatio={0.8}>
      <View style={styles.list}>
        {options.map((option) => {
          const active = option.value === value;
          return (
            <Pressable
              key={option.value}
              onPress={() => {
                onChange(option.value);
                onClose();
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              testID={`option-${option.value}`}
              style={({ pressed }) => [styles.row, active && styles.rowActive, pressed && { opacity: 0.75 }]}
            >
              {option.icon ? (
                <View style={[styles.icon, active && styles.iconActive]}>
                  <Ionicons name={option.icon} size={14} color={active ? '#FFFFFF' : color.inkSoft} />
                </View>
              ) : null}
              <View style={{ flex: 1 }}>
                <Text style={[styles.label, active && styles.labelActive]}>{option.label}</Text>
                {option.caption ? <Text style={styles.caption}>{option.caption}</Text> : null}
              </View>
              {typeof option.count === 'number' ? (
                <Text style={[styles.count, active && { color: color.accentDark }]}>{option.count}</Text>
              ) : null}
              {active ? <Ionicons name="checkmark-circle" size={18} color={color.accent} /> : null}
            </Pressable>
          );
        })}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  list: { gap: 6 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: color.surfaceAlt,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: radius.md,
    paddingHorizontal: space.x3,
    paddingVertical: 11,
  },
  rowActive: { borderColor: '#FFC9B2', backgroundColor: color.accentSoft },
  icon: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: color.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconActive: { backgroundColor: color.accent },
  label: { ...font.small, fontSize: 13.5, fontWeight: '700', color: color.ink },
  labelActive: { color: color.accentDark, fontWeight: '800' },
  caption: { ...font.tiny, color: color.muted, fontWeight: '500', marginTop: 1 },
  count: { fontSize: 12, fontWeight: '800', color: color.muted },
});
