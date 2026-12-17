import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ThemeProvider, useTheme } from '../components/ThemeProvider';

function AppFrame() {
    const { colors, mode } = useTheme();
    return (
        <>
            <StatusBar style={mode === 'light' ? 'dark' : 'light'} />
            <Stack
                screenOptions={{
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.white,
                    headerShadowVisible: false,
                    contentStyle: { backgroundColor: colors.bg },
                }}
            >
                <Stack.Screen name="(tab)" options={{ headerShown: false }} />
                <Stack.Screen name="booking-confirm" options={{ title: 'Your booking' }} />
            </Stack>
        </>
    );
}

export default function RootLayout() {
    return (
        <ThemeProvider>
            <AppFrame />
        </ThemeProvider>
    );
}
