// app/main/(tabs)/_layout.tsx
import React from 'react';
import { View } from 'react-native';
import { Tabs } from 'expo-router';
import AntDesign from '@expo/vector-icons/AntDesign';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Ionicons from '@expo/vector-icons/Ionicons';
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';

import { useTheme } from '../../../contexts/ThemeContext';

export default function TabsLayout() {
  const { theme } = useTheme();

  return (
    // Fondo general según tema (evita flashes blancos en dark)
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <Tabs
        initialRouteName="home"
        screenOptions={{
          headerShown: false,
          tabBarShowLabel: true,
          // Colores según tema
          tabBarActiveTintColor: theme.primary,
          tabBarInactiveTintColor: theme.subtext,
          tabBarStyle: {
            backgroundColor: theme.card,
            borderTopColor: (theme as any).border ?? 'transparent',
          },
        }}
      >
        <Tabs.Screen
          name="home" // app/main/(tabs)/home.tsx
          options={{
            title: 'Home',
            tabBarIcon: ({ color, size }) => (
              <AntDesign name="home" size={size} color={color} />
            ),
          }}
        />

        <Tabs.Screen
          name="chat" // app/main/(tabs)/chat.tsx
          options={{
            title: 'chat',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="chatbox-ellipses" size={size} color={color} />
            ),
          }}
        />

        <Tabs.Screen
          name="games" // app/main/(tabs)/games.tsx (o la que corresponda)
          options={{
            title: 'games',
            tabBarIcon: ({ color, size }) => (
              <FontAwesome6 name="gamepad" size={size} color={color} />
            ),
          }}
        />

        <Tabs.Screen
          name="perfil" // app/main/(tabs)/perfil.tsx
          options={{
            title: 'Perfil',
            tabBarIcon: ({ color, size }) => (
              <MaterialCommunityIcons
                name="face-man-profile"
                size={size}
                color={color}
              />
            ),
          }}
        />
      </Tabs>
    </View>
  );
}
