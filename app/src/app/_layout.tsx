import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AlertHost } from '@/components/Alerts';
import { useTheme } from '@/theme/useTheme';

export default function RootLayout() {
  const t = useTheme();
  const sheet = { presentation: 'formSheet' as const, sheetGrabberVisible: true, sheetAllowedDetents: [0.62, 1], sheetInitialDetentIndex: 0, sheetCornerRadius: 24, contentStyle: { backgroundColor: t.background } };
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: t.background }}>
      <SafeAreaProvider>
        <StatusBar style={t.isDark ? 'light' : 'dark'} />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.background } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="watchlist" options={{ animation: 'slide_from_left' }} />
          <Stack.Screen name="grid" options={{ animation: 'fade' }} />
          <Stack.Screen name="search" options={sheet} />
          <Stack.Screen name="indicators" options={{ ...sheet, sheetAllowedDetents: [0.65, 1] }} />
          <Stack.Screen name="more" options={{ ...sheet, sheetAllowedDetents: [0.62] }} />
          <Stack.Screen name="alert" options={{ ...sheet, sheetAllowedDetents: [0.65, 1] }} />
        </Stack>
        <AlertHost />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
