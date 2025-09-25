// app/_layout.tsx
import { Stack } from "expo-router";
import { AuthProvider } from "../contexts/AuthContext";
import { ThemeProvider } from "../contexts/ThemeContext"; // 👈 importa el ThemeProvider

export default function RootLayout() {
  return (
    <AuthProvider>
      <ThemeProvider> {/* 👈 envuelve aquí */}
        <Stack screenOptions={{ headerShown: false }} />
      </ThemeProvider>
    </AuthProvider>
  );
}
