/**
 * App colours for the dark and the light theme. Same values as the website.
 * `white` is the main text colour (light text on dark, dark text on light).
 */
export type Palette = {
    mode: 'dark' | 'light';
    bg: string;
    surface: string;
    surface2: string;
    border: string;
    borderGlow: string;
    /** Text, lines and small marks in the brand colour. */
    accent: string;
    /** Background of the main buttons. */
    accentFill: string;
    /** Text on top of accentFill. */
    onAccent: string;
    /** Selected card / soft brand tint. */
    accentSoft: string;
    white: string;
    muted: string;
    faint: string;
    red: string;
    redSoft: string;
    /** Floating cards over the illustration. */
    float: string;
    /** "r, g, b" of the glow colour, for rgba(). */
    glow: string;
    wheel: string;
    spokes: string;
    tabBar: string;
};

export const DARK: Palette = {
    mode: 'dark',
    bg: '#0C0F0A',
    surface: '#111408',
    surface2: '#0E1A08',
    border: '#1E2218',
    borderGlow: '#2A3A1A',
    accent: '#8DBF5B',
    accentFill: '#8DBF5B',
    onAccent: '#0C0F0A',
    accentSoft: 'rgba(141, 191, 91, 0.08)',
    white: '#F0EDE6',
    muted: '#9A9A8E',
    faint: '#8A8A7E',
    red: '#F08A7A',
    redSoft: 'rgba(240, 138, 122, 0.08)',
    float: 'rgba(17, 20, 8, 0.92)',
    glow: '141, 191, 91',
    wheel: '#F0EDE6',
    spokes: 'rgba(240, 237, 230, 0.28)',
    tabBar: '#111408',
};

export const LIGHT: Palette = {
    mode: 'light',
    bg: '#FFFBF0',
    surface: '#FFFFFF',
    surface2: '#FFF5D6',
    border: '#F0E6CC',
    borderGlow: '#EBCF7E',
    accent: '#946200',
    accentFill: '#FFCD54',
    onAccent: '#1F1A0E',
    accentSoft: 'rgba(255, 205, 84, 0.18)',
    white: '#1F1A0E',
    muted: '#625A47',
    faint: '#6F6853',
    red: '#B42318',
    redSoft: 'rgba(180, 35, 24, 0.07)',
    float: 'rgba(255, 255, 255, 0.96)',
    glow: '240, 176, 0',
    wheel: '#1F1A0E',
    spokes: 'rgba(31, 26, 14, 0.25)',
    tabBar: '#FFFFFF',
};
