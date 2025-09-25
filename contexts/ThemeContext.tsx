// contexts/ThemeContext.tsx
import React, { createContext, useContext, useMemo, PropsWithChildren } from "react";
import { lightTheme, darkTheme } from "../app/styles/theme"; // <- ruta desde /contexts
import { useAuth } from "./AuthContext";

type ThemeType = typeof lightTheme; // ambos comparten las mismas claves

type ThemeContextValue = {
  theme: ThemeType;
};

const ThemeContext = createContext<ThemeContextValue>({ theme: lightTheme });

export function ThemeProvider({ children }: PropsWithChildren) {
  const { profile } = useAuth();

  // decide el tema solo leyendo profile.dark_mode (persistido en BD)
  const theme = useMemo(
    () => (profile?.dark_mode ? darkTheme : lightTheme),
    [profile?.dark_mode]
  );

  return (
    <ThemeContext.Provider value={{ theme }}>
      {children}
    </ThemeContext.Provider>
  );
}

// Hook de conveniencia
export function useTheme() {
  return useContext(ThemeContext);
}
