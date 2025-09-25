// app/(auth)/_layout.tsx
import React from 'react';
import { Stack, Redirect } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';

export default function AuthLayout() {
  const { user, initializing } = useAuth();

  if (initializing) return null;
  if (user) return <Redirect href="/main/home" />;

  return <Stack screenOptions={{ headerShown: false }} />;
}
