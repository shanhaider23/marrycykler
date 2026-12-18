import { StyleSheet, useWindowDimensions, View, ViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { useTheme } from './ThemeProvider';

/** Soft round glow, like the radial gradients on the website. */
function Glow({ id, size, strength, color, style }: { id: string; size: number; strength: number; color: string; style: object }) {
    return (
        <Svg width={size} height={size} style={[styles.glow, style]} pointerEvents="none">
            <Defs>
                <RadialGradient id={id} cx="50%" cy="50%" r="50%">
                    <Stop offset="0" stopColor={color} stopOpacity={strength} />
                    <Stop offset="0.45" stopColor={color} stopOpacity={strength * 0.35} />
                    <Stop offset="1" stopColor={color} stopOpacity={0} />
                </RadialGradient>
            </Defs>
            <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
        </Svg>
    );
}

/**
 * Page background with a glow top right and a fainter one bottom left, in the theme's colours.
 * Wrap every screen in it:  <PageBackground><ScrollView>…</ScrollView></PageBackground>
 */
export default function PageBackground({ children, style, noTopInset }: ViewProps & { noTopInset?: boolean }) {
    const insets = useSafeAreaInsets();
    const { width } = useWindowDimensions();
    const { colors } = useTheme();
    const color = `rgb(${colors.glow})`;
    const top = Math.round(width * 1.5);
    const bottom = Math.round(width * 1.2);
    const strength = colors.mode === 'light' ? 0.22 : 0.2;

    return (
        <View style={[styles.root, { backgroundColor: colors.bg, paddingTop: noTopInset ? 0 : insets.top }, style]}>
            <Glow id="glowTop" size={top} strength={strength} color={color} style={{ top: -top * 0.45, right: -top * 0.4 }} />
            <Glow id="glowBottom" size={bottom} strength={strength / 2} color={color} style={{ bottom: -bottom * 0.5, left: -bottom * 0.5 }} />
            {children}
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
        overflow: 'hidden',
    },
    glow: {
        position: 'absolute',
    },
});
