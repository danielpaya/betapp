// app/main/(tabs)/_layout.tsx
import React from 'react';
import { Tabs, Redirect } from 'expo-router';
import AntDesign from '@expo/vector-icons/AntDesign';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useAuth } from '../../../contexts/AuthContext';

export default function TabsLayout() {
  const { user, initializing } = useAuth();
  if (initializing) return null;
  if (!user) return <Redirect href='/(auth)/login' />;

  return (
    <Tabs initialRouteName="home" screenOptions={{ headerShown: false, tabBarShowLabel: true }}>
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => <AntDesign name="home" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="agenda"
        options={{
          title: 'Agenda',
          tabBarIcon: ({ color, size }) => <MaterialIcons name="event-note" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="perfil"
        options={{
          title: 'Perfil',
          tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name="face-man-profile" size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}
