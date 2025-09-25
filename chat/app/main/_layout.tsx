// app/main/(tabs)/_layout.tsx
import React from 'react';
import { Tabs } from 'expo-router';
import AntDesign from '@expo/vector-icons/AntDesign';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

export default function TabsLayout() {
  return (
    <Tabs
      initialRouteName="home"   // ← home es la pestaña principal
      screenOptions={{ headerShown: false, tabBarShowLabel: true }}
    >
      <Tabs.Screen
        name="home"              // ← app/main/(tabs)/home.tsx
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => (
            <AntDesign name="home" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="agenda"            // ← app/main/(tabs)/agenda.tsx
        options={{
          title: 'Agenda',
          tabBarIcon: ({ color, size }) => (
            <MaterialIcons name="event-note" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="perfil"            // ← app/main/(tabs)/perfil.tsx
        options={{
          title: 'Perfil',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="face-man-profile" size={size} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
