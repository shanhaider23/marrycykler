import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet } from 'react-native';
import { useTheme } from './ThemeProvider';

/** Round sun / moon button that switches between the light and the dark theme. */
export default function ThemeToggle() {
    const { colors, mode, toggle } = useTheme();
    return (
        <Pressable
            onPress={toggle}
            style={[styles.button, { borderColor: colors.borderGlow, backgroundColor: colors.surface }]}
            accessibilityRole="button"
            accessibilityLabel={mode === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
            hitSlop={8}
        >
            <Ionicons name={mode === 'light' ? 'moon-outline' : 'sunny-outline'} size={18} color={colors.white} />
        </Pressable>
    );
}

const styles = StyleSheet.create({
    button: {
        width: 40,
        height: 40,
        borderRadius: 20,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
});
