import { Tabs } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../components/ThemeProvider';
import ThemeToggle from '../../components/ThemeToggle';

const TABS: { name: string; title: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { name: 'index', title: 'Home', icon: 'home-outline' },
    { name: 'bikes', title: 'Bikes', icon: 'bicycle-outline' },
    { name: 'book', title: 'Book', icon: 'calendar-outline' },
    { name: 'faq', title: 'FAQ', icon: 'help-circle-outline' },
    { name: 'contact', title: 'Contact', icon: 'call-outline' },
];

export default function TabLayout() {
    const insets = useSafeAreaInsets();
    const { colors } = useTheme();

    return (
        <View style={styles.root}>
        <Tabs
            screenOptions={{
                headerShown: false,
                tabBarActiveTintColor: colors.accent,
                tabBarInactiveTintColor: colors.faint,
                tabBarStyle: {
                    backgroundColor: colors.tabBar,
                    borderTopWidth: 1,
                    borderTopColor: colors.border,
                    height: 60 + insets.bottom,
                    paddingBottom: insets.bottom + 8,
                    paddingTop: 10,
                },
                tabBarLabelStyle: {
                    fontSize: 10,
                    fontWeight: '600',
                    letterSpacing: 0.4,
                    textTransform: 'uppercase',
                },
            }}
        >
            {TABS.map((tab) => (
                <Tabs.Screen
                    key={tab.name}
                    name={tab.name}
                    options={{
                        title: tab.title,
                        tabBarIcon: ({ color, size }) => <Ionicons name={tab.icon} size={size} color={color} />,
                    }}
                />
            ))}
        </Tabs>
            {/* Light / dark switch, same place on every tab */}
            <View style={[styles.toggle, { top: insets.top + 16 }]} pointerEvents="box-none">
                <ThemeToggle />
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
    },
    toggle: {
        position: 'absolute',
        right: 24,
        zIndex: 10,
        elevation: 10,
    },
});
