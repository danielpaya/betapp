// components/ui/ListItem.tsx
import React from 'react';
import { Pressable, View, Text, Platform } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';

type Props = {
  icon?: React.ReactNode;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  right?: React.ReactNode; // ej: chevron
  disabled?: boolean;
  testID?: string;
};

export default function ListItem({
  icon,
  title,
  subtitle,
  onPress,
  right,
  disabled,
  testID,
}: Props) {
  const { theme } = useTheme();

  return (
    <Pressable
      testID={testID}
      android_ripple={
        Platform.OS === 'android'
          ? { color: theme.primarySoft }
          : undefined
      }
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 14,
        paddingVertical: 14,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.divider,
        backgroundColor: theme.card,
        opacity: disabled ? 0.5 : pressed ? 0.96 : 1,
      })}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      {!!icon && <View style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}>{icon}</View>}

      <View style={{ flex: 1 }}>
        <Text style={{ color: theme.text, fontWeight: '800' }}>{title}</Text>
        {!!subtitle && <Text style={{ color: theme.subtext, marginTop: 2 }}>{subtitle}</Text>}
      </View>

      {!!right && <View style={{ marginLeft: 8 }}>{right}</View>}
    </Pressable>
  );
}
