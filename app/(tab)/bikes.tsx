import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import PageBackground from '../../components/pageBackground';
import { Palette, useTheme } from '../../components/ThemeProvider';
import ThemeToggle from '../../components/ThemeToggle';
import { RADIUS, SPACING } from '../../constants/theme';
import { useBikes } from '../../hooks/useBikes';
import { useSettings } from '../../hooks/useSettings';
import { api } from '../../services/api';
import { formatPrice, toIsoDate } from '../../utils/shop';

type Sort = 'low' | 'high' | 'name';
const SORTS: { key: Sort; label: string }[] = [
    { key: 'low', label: 'Lowest price' },
    { key: 'high', label: 'Highest price' },
    { key: 'name', label: 'A–Z' },
];

/** All bikes with their day price: sort by price or name, search, and book. */
export default function BikesScreen() {
    const { colors: C } = useTheme();
    const styles = useMemo(() => makeStyles(C), [C]);
    const router = useRouter();
    const { bikes, loading } = useBikes();
    const { settings } = useSettings();
    const currency = settings?.currency ?? '€';

    const [sort, setSort] = useState<Sort>('low');
    const [query, setQuery] = useState('');
    const [available, setAvailable] = useState<Record<string, number | null>>({});

    // How many of each bike are free today.
    useEffect(() => {
        const today = toIsoDate(new Date());
        let cancelled = false;
        api.getAvailability(today, today)
            .then((list) => {
                if (cancelled) return;
                const map: Record<string, number | null> = {};
                list.forEach((item) => {
                    map[item.name] = item.available;
                });
                setAvailable(map);
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, []);

    const price = (value: string) => {
        const n = parseFloat(value);
        return Number.isFinite(n) ? n : null;
    };

    const cheapestId = useMemo(() => {
        let best: { id: number; p: number } | null = null;
        bikes.forEach((bike) => {
            const p = price(bike.price_per_day);
            if (p !== null && (!best || p < best.p)) best = { id: bike.id, p };
        });
        return bikes.length > 1 ? (best as { id: number; p: number } | null)?.id : undefined;
    }, [bikes]);

    const list = useMemo(() => {
        const q = query.trim().toLowerCase();
        const filtered = bikes.filter((bike) => !q || `${bike.name} ${bike.description}`.toLowerCase().includes(q));
        return filtered.sort((a, b) => {
            if (sort === 'name') return a.name.localeCompare(b.name);
            const pa = price(a.price_per_day);
            const pb = price(b.price_per_day);
            if (pa === null) return 1;
            if (pb === null) return -1;
            return sort === 'low' ? pa - pb : pb - pa;
        });
    }, [bikes, sort, query]);

    return (
        <PageBackground>
            <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <View style={styles.hero}>
                    <View style={styles.topRow}>
                        <View style={styles.eyebrowRow}>
                            <View style={styles.eyebrowLine} />
                            <Text style={styles.eyebrow}>Bike rental prices</Text>
                        </View>
                        <ThemeToggle />
                    </View>
                    <Text style={styles.title}>{'Bikes & prices'}</Text>
                    <Text style={styles.subtitle}>Price per bike per day. Lock and lights included, no deposit.</Text>
                </View>

                <View style={styles.tools}>
                    <View style={styles.search}>
                        <Ionicons name="search" size={18} color={C.faint} />
                        <TextInput
                            style={styles.searchInput}
                            value={query}
                            onChangeText={setQuery}
                            placeholder="Search bikes"
                            placeholderTextColor={C.faint}
                            returnKeyType="search"
                            autoCorrect={false}
                        />
                        {!!query && (
                            <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityLabel="Clear search">
                                <Ionicons name="close-circle" size={18} color={C.faint} />
                            </Pressable>
                        )}
                    </View>
                    <View style={styles.seg}>
                        {SORTS.map((s) => (
                            <Pressable
                                key={s.key}
                                style={[styles.segBtn, sort === s.key && styles.segBtnActive]}
                                onPress={() => setSort(s.key)}
                                accessibilityRole="button"
                                accessibilityState={{ selected: sort === s.key }}
                            >
                                <Text style={[styles.segText, sort === s.key && styles.segTextActive]}>{s.label}</Text>
                            </Pressable>
                        ))}
                    </View>
                    {!loading && <Text style={styles.count}>{`${list.length} ${list.length === 1 ? 'bike' : 'bikes'}`}</Text>}
                </View>

                {loading ? (
                    <ActivityIndicator color={C.accent} style={{ marginTop: 24 }} />
                ) : list.length === 0 ? (
                    <View style={styles.card}>
                        <Text style={styles.muted}>{query ? 'No bikes match your search.' : 'Message us on WhatsApp for current prices.'}</Text>
                    </View>
                ) : (
                    list.map((bike) => {
                        const p = price(bike.price_per_day);
                        const left = available[bike.name];
                        const imageUri = typeof bike.image === 'string' && bike.image ? bike.image : null;
                        return (
                            <View key={bike.id} style={styles.card}>
                                <View style={styles.row}>
                                    <View style={styles.thumb}>
                                        {imageUri ? (
                                            <Image source={{ uri: imageUri }} style={styles.thumbImage} resizeMode="cover" />
                                        ) : (
                                            <Ionicons name="bicycle" size={30} color={C.accent} />
                                        )}
                                    </View>
                                    <View style={styles.info}>
                                        <View style={styles.nameRow}>
                                            <Text style={styles.name} numberOfLines={1}>
                                                {bike.name}
                                            </Text>
                                            {bike.id === cheapestId && <Text style={styles.best}>Best price</Text>}
                                        </View>
                                        {!!bike.description && (
                                            <Text style={styles.desc} numberOfLines={2}>
                                                {bike.description}
                                            </Text>
                                        )}
                                        {typeof left === 'number' && (
                                            <Text style={[styles.free, left === 0 && styles.freeOut]}>{left === 0 ? 'Fully booked today' : `${left} free today`}</Text>
                                        )}
                                    </View>
                                </View>
                                <View style={styles.foot}>
                                    <Text style={styles.priceLine}>
                                        <Text style={styles.price}>{p !== null ? formatPrice(p, currency) : 'Ask'}</Text>
                                        {p !== null && <Text style={styles.perDay}>  / day</Text>}
                                    </Text>
                                    <Pressable
                                        style={styles.bookBtn}
                                        onPress={() => router.push({ pathname: '/(tab)/book', params: { bike: bike.name } })}
                                        accessibilityLabel={`Book ${bike.name}`}
                                    >
                                        <Text style={styles.bookText}>Book</Text>
                                    </Pressable>
                                </View>
                            </View>
                        );
                    })
                )}
            </ScrollView>
        </PageBackground>
    );
}

const makeStyles = (C: Palette) =>
    StyleSheet.create({
        content: {
            paddingBottom: SPACING.xl,
            gap: SPACING.md,
        },
        hero: {
            paddingHorizontal: SPACING.lg,
            paddingTop: 32,
            gap: 14,
        },
        topRow: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
        },
        eyebrowRow: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
        },
        eyebrowLine: {
            width: 24,
            height: 1,
            backgroundColor: C.accent,
        },
        eyebrow: {
            color: C.accent,
            fontSize: 10,
            fontWeight: '600',
            letterSpacing: 3,
            textTransform: 'uppercase',
        },
        title: {
            color: C.white,
            fontSize: 40,
            fontWeight: '900',
            lineHeight: 44,
            letterSpacing: -1,
        },
        subtitle: {
            color: C.muted,
            fontSize: 15,
            lineHeight: 22,
        },
        tools: {
            paddingHorizontal: SPACING.lg,
            gap: 10,
        },
        search: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            minHeight: 48,
            paddingHorizontal: 16,
            backgroundColor: C.surface,
            borderWidth: 1,
            borderColor: C.border,
            borderRadius: 100,
        },
        searchInput: {
            flex: 1,
            color: C.white,
            fontSize: 15,
            paddingVertical: 10,
        },
        seg: {
            flexDirection: 'row',
            padding: 4,
            backgroundColor: C.surface,
            borderWidth: 1,
            borderColor: C.border,
            borderRadius: 100,
        },
        segBtn: {
            flex: 1,
            minHeight: 38,
            borderRadius: 100,
            alignItems: 'center',
            justifyContent: 'center',
        },
        segBtnActive: {
            backgroundColor: C.accentFill,
        },
        segText: {
            color: C.muted,
            fontSize: 13,
            fontWeight: '600',
        },
        segTextActive: {
            color: C.onAccent,
        },
        count: {
            color: C.faint,
            fontSize: 13,
        },
        card: {
            backgroundColor: C.surface,
            borderWidth: 1,
            borderColor: C.border,
            borderRadius: RADIUS.lg,
            marginHorizontal: SPACING.lg,
            padding: 16,
            gap: 14,
        },
        row: {
            flexDirection: 'row',
            gap: 14,
        },
        thumb: {
            width: 76,
            height: 76,
            borderRadius: 16,
            backgroundColor: C.surface2,
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
        },
        thumbImage: {
            width: '100%',
            height: '100%',
        },
        info: {
            flex: 1,
            gap: 4,
        },
        nameRow: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
        },
        name: {
            flexShrink: 1,
            color: C.white,
            fontSize: 17,
            fontWeight: '800',
        },
        best: {
            color: C.onAccent,
            backgroundColor: C.accentFill,
            fontSize: 11,
            fontWeight: '700',
            paddingVertical: 3,
            paddingHorizontal: 8,
            borderRadius: 100,
            overflow: 'hidden',
        },
        desc: {
            color: C.muted,
            fontSize: 14,
            lineHeight: 20,
        },
        free: {
            color: C.accent,
            fontSize: 12,
            fontWeight: '700',
        },
        freeOut: {
            color: C.red,
        },
        foot: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTopWidth: 1,
            borderTopColor: C.border,
            paddingTop: 12,
        },
        priceLine: {
            color: C.white,
        },
        price: {
            color: C.accent,
            fontSize: 26,
            fontWeight: '800',
        },
        perDay: {
            color: C.faint,
            fontSize: 14,
        },
        bookBtn: {
            minHeight: 44,
            paddingHorizontal: 26,
            borderRadius: 100,
            backgroundColor: C.accentFill,
            alignItems: 'center',
            justifyContent: 'center',
        },
        bookText: {
            color: C.onAccent,
            fontSize: 15,
            fontWeight: '700',
        },
        muted: {
            color: C.muted,
            fontSize: 14,
        },
    });
