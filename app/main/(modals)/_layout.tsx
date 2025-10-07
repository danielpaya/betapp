// app/main/(modals)/_layout.tsx
import React from 'react';
import { Stack } from 'expo-router';
import { useTheme } from '../../../contexts/ThemeContext';

export default function ModalsLayout() {
  const { theme } = useTheme();

  return (
    <Stack
      screenOptions={{
        presentation: 'modal',         // ← hace que estas rutas se muestren como modal
        headerShown: false,
        contentStyle: { backgroundColor: theme.background },
      }}
    />
  );
}
