import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COMMON_COUNTRIES, COUNTRIES, Country, findCountry, flag } from '../constants/countries';
import { Palette, useTheme } from './ThemeProvider';

type Props = {
    country: string;
    onChangeCountry: (iso: string) => void;
    value: string;
    onChangeText: (text: string) => void;
};

/** Phone field with a country code picker (flag + code) in front of the number. */
export default function PhoneInput({ country, onChangeCountry, value, onChangeText }: Props) {
    const { colors: C } = useTheme();
    const styles = useMemo(() => makeStyles(C), [C]);
    const insets = useSafeAreaInsets();
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState('');
    const current = findCountry(country);

    const rows = useMemo(() => {
        const q = search.trim().toLowerCase().replace(/^\+/, '');
        if (q) {
            return COUNTRIES.filter((c) => c.name.toLowerCase().includes(q) || c.dial.startsWith(q) || c.iso.toLowerCase() === q).map((c) => ({ key: c.iso, c }));
        }
        return [
            ...COMMON_COUNTRIES.map((iso) => ({ key: 'top-' + iso, c: findCountry(iso) })),
            ...COUNTRIES.map((c) => ({ key: c.iso, c })),
        ];
    }, [search]);

    function choose(c: Country) {
        onChangeCountry(c.iso);
        setOpen(false);
        setSearch('');
    }

    return (
        <>
            <View style={styles.row}>
                <Pressable
                    style={styles.code}
                    onPress={() => setOpen(true)}
                    accessibilityRole="button"
                    accessibilityLabel={`Country code: ${current.name} +${current.dial}. Tap to change`}
                >
                    <Text style={styles.flag}>{flag(current.iso)}</Text>
                    <Text style={styles.codeText}>+{current.dial}</Text>
                    <Ionicons name="chevron-down" size={14} color={C.muted} />
                </Pressable>
                <TextInput
                    style={styles.input}
                    value={value}
                    onChangeText={onChangeText}
                    keyboardType="phone-pad"
                    autoComplete="tel"
                    textContentType="telephoneNumber"
                    placeholder="Mobile number"
                    placeholderTextColor={C.faint}
                    accessibilityLabel="Phone number"
                />
            </View>

            <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
                <View style={[styles.sheet, { paddingTop: insets.top + 12, paddingBottom: insets.bottom }]}>
                    <View style={styles.sheetHead}>
                        <Text style={styles.sheetTitle}>Country code</Text>
                        <Pressable onPress={() => setOpen(false)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close">
                            <Ionicons name="close" size={26} color={C.white} />
                        </Pressable>
                    </View>
                    <View style={styles.search}>
                        <Ionicons name="search" size={18} color={C.muted} />
                        <TextInput
                            style={styles.searchInput}
                            value={search}
                            onChangeText={setSearch}
                            placeholder="Search country or code"
                            placeholderTextColor={C.faint}
                            autoCorrect={false}
                        />
                    </View>
                    <FlatList
                        data={rows}
                        keyExtractor={(item) => item.key}
                        keyboardShouldPersistTaps="handled"
                        initialNumToRender={20}
                        renderItem={({ item, index }) => {
                            const selected = item.c.iso === current.iso;
                            const lastCommon = !search.trim() && index === COMMON_COUNTRIES.length - 1;
                            return (
                                <Pressable
                                    style={[styles.item, selected && styles.itemOn, lastCommon && styles.itemDivider]}
                                    onPress={() => choose(item.c)}
                                    accessibilityRole="button"
                                    accessibilityState={{ selected }}
                                >
                                    <Text style={styles.flag}>{flag(item.c.iso)}</Text>
                                    <Text style={styles.itemName} numberOfLines={1}>{item.c.name}</Text>
                                    <Text style={styles.itemDial}>+{item.c.dial}</Text>
                                </Pressable>
                            );
                        }}
                        ListEmptyComponent={<Text style={styles.empty}>No country found.</Text>}
                    />
                </View>
            </Modal>
        </>
    );
}

const makeStyles = (C: Palette) =>
    StyleSheet.create({
        row: {
            flexDirection: 'row',
            gap: 8,
            marginTop: -4,
        },
        code: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            minHeight: 50,
            paddingHorizontal: 12,
            backgroundColor: C.bg,
            borderWidth: 1,
            borderColor: C.borderGlow,
            borderRadius: 14,
        },
        flag: {
            fontSize: 20,
            color: C.white, // only visible if a phone cannot draw the flag emoji (then it shows the letters)
        },
        codeText: {
            color: C.white,
            fontSize: 16,
            fontWeight: '500',
        },
        input: {
            flex: 1,
            backgroundColor: C.bg,
            borderWidth: 1,
            borderColor: C.borderGlow,
            borderRadius: 14,
            color: C.white,
            fontSize: 16,
            minHeight: 50,
            paddingHorizontal: 14,
            paddingVertical: 12,
        },
        sheet: {
            flex: 1,
            backgroundColor: C.bg,
            paddingHorizontal: 20,
            gap: 12,
        },
        sheetHead: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
        },
        sheetTitle: {
            color: C.white,
            fontSize: 22,
            fontWeight: '800',
        },
        search: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            paddingHorizontal: 14,
            backgroundColor: C.surface,
            borderWidth: 1,
            borderColor: C.borderGlow,
            borderRadius: 14,
        },
        searchInput: {
            flex: 1,
            minHeight: 48,
            color: C.white,
            fontSize: 16,
        },
        item: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            paddingVertical: 13,
            paddingHorizontal: 10,
            borderRadius: 12,
        },
        itemOn: {
            backgroundColor: C.accentSoft,
        },
        itemDivider: {
            borderBottomWidth: 1,
            borderBottomColor: C.borderGlow,
            borderRadius: 0,
            marginBottom: 6,
        },
        itemName: {
            flex: 1,
            color: C.white,
            fontSize: 16,
        },
        itemDial: {
            color: C.muted,
            fontSize: 15,
        },
        empty: {
            color: C.muted,
            fontSize: 15,
            textAlign: 'center',
            marginTop: 24,
        },
    });
