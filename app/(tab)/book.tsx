import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    Linking,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as WebBrowser from 'expo-web-browser';
import Captcha from '../../components/Captcha';
import PageBackground from '../../components/pageBackground';
import PhoneInput from '../../components/PhoneInput';
import { fullPhone } from '../../constants/countries';
import { RADIUS, SPACING } from '../../constants/theme';
import { useBikes } from '../../hooks/useBikes';
import { useSettings } from '../../hooks/useSettings';
import { api } from '../../services/api';
import { formatPrice, toIsoDate } from '../../utils/shop';
import { Palette, useTheme } from '../../components/ThemeProvider';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function startOfToday() {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function daysBetween(start: Date, end: Date) {
    const a = new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime();
    const b = new Date(end.getFullYear(), end.getMonth(), end.getDate()).getTime();
    return Math.round((b - a) / 86400000) + 1;
}

function fmt(date: Date) {
    return date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

export default function BookScreen() {
    const { colors: C } = useTheme();
    const styles = useMemo(() => makeStyles(C), [C]);
    const router = useRouter();
    const params = useLocalSearchParams<{ bike?: string; days?: string; t?: string }>();
    const { settings } = useSettings();
    const { bikes, loading: bikesLoading } = useBikes();
    const currency = settings?.currency ?? '€';

    // How many of each bike: { 'City Bike': 2, 'E-Cargo Bike': 1 }. Several types can be booked together.
    const [counts, setCounts] = useState<Record<string, number>>({});
    const [startDate, setStartDate] = useState(startOfToday);
    const [endDate, setEndDate] = useState(startOfToday);
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');
    const [phoneCountry, setPhoneCountry] = useState('DK');
    const [notes, setNotes] = useState('');
    const [picker, setPicker] = useState<'start' | 'end' | null>(null);
    const [available, setAvailable] = useState<Record<string, number | null>>({});
    const [error, setError] = useState('');
    const [sending, setSending] = useState(false);
    const [payChoice, setPayChoice] = useState<'online' | 'shop'>('online');
    // "I am human" check: the answer works once, so a new check (new key) is loaded after every try.
    const [captchaToken, setCaptchaToken] = useState('');
    const [captchaKey, setCaptchaKey] = useState(0);

    // How booking works on the shop's website (plugin 3.0+): book now, and pay now when online payment is on.
    const instant = !!settings?.instant_booking;
    const payOnline = instant && !!settings?.payments_online;
    const canChooseShop = payOnline && !!settings?.allow_shop_payment;
    const paysNow = payOnline && !(canChooseShop && payChoice === 'shop');
    // Bookings that are not paid now (pay in the shop) have a bike limit (plugin 3.4+).
    const shopMax = settings?.shop_max_bikes ?? 0;
    const needsCaptcha = !!settings?.captcha;

    // From the Prices tab: rental length in days.
    useEffect(() => {
        const days = parseInt(params.days ?? '', 10);
        if (days > 0) {
            const end = new Date(startDate);
            end.setDate(end.getDate() + days - 1);
            setEndDate(end);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [params.days]);

    // "Book" on the Bikes tab adds that bike (at least 1) and keeps the bikes already chosen.
    useEffect(() => {
        const wanted = params.bike;
        if (wanted && bikes.some((bike) => bike.name === wanted)) {
            setCounts((c) => ({ ...c, [wanted]: Math.max(1, c[wanted] ?? 0) }));
        }
    }, [params.bike, params.t, bikes]);

    // Bikes left for the chosen dates (needs website plugin 2.0 or newer).
    const startIso = toIsoDate(startDate);
    const endIso = toIsoDate(endDate);
    useEffect(() => {
        let cancelled = false;
        api.getAvailability(startIso, endIso)
            .then((list) => {
                if (cancelled) return;
                const map: Record<string, number | null> = {};
                list.forEach((item) => {
                    map[item.name] = item.available;
                });
                setAvailable(map);
            })
            .catch(() => {
                if (!cancelled) setAvailable({}); // the server checks again when sending
            });
        return () => {
            cancelled = true;
        };
    }, [startIso, endIso]);

    const days = daysBetween(startDate, endDate);
    const items = useMemo(
        () =>
            bikes
                .filter((bike) => (counts[bike.name] ?? 0) > 0)
                .map((bike) => {
                    const price = parseFloat(bike.price_per_day);
                    const quantity = counts[bike.name];
                    return { bike_type: bike.name, quantity, amount: Number.isFinite(price) ? price * quantity * days : NaN };
                }),
        [bikes, counts, days]
    );
    const bikeCount = items.reduce((sum, item) => sum + item.quantity, 0);
    const priced = items.length > 0 && items.every((item) => Number.isFinite(item.amount));
    const total = priced ? formatPrice(items.reduce((sum, item) => sum + item.amount, 0), currency) : '';
    const bikesLabel = items.map((item) => `${item.quantity} × ${item.bike_type}`).join(', ');

    function step(bikeName: string, delta: number) {
        setError('');
        setCounts((c) => {
            const next = Math.min(50, Math.max(0, (c[bikeName] ?? 0) + delta));
            return { ...c, [bikeName]: next };
        });
    }

    function changeStart(date: Date) {
        const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
        setStartDate(day);
        if (endDate < day) setEndDate(day);
    }

    async function submit() {
        setError('');
        const payload = {
            name: name.trim(),
            email: email.trim(),
            phone: fullPhone(phoneCountry, phone),
            items: items.map(({ bike_type, quantity }) => ({ bike_type, quantity })),
            // Older website plugins read only these two.
            bike_type: items[0]?.bike_type ?? '',
            quantity: items[0]?.quantity ?? 0,
            start_date: startIso,
            end_date: endIso,
            notes: notes.trim(),
            source: 'app' as const,
            payment_choice: canChooseShop && payChoice === 'shop' ? ('shop' as const) : ('online' as const),
            captcha_token: needsCaptcha ? captchaToken : undefined,
        };

        if (!items.length) return setError('Please choose at least one bike: tap + next to the bike you want.');
        if (bikeCount > 50) return setError('For more than 50 bikes please message us on WhatsApp.');
        if (!payload.name) return setError('Please add your full name.');
        if (!EMAIL.test(payload.email)) return setError('Please add a valid email address so we can confirm your booking.');
        const phoneDigits = payload.phone.replace(/\D/g, '').replace(/^00/, '');
        if (payload.phone && (phoneDigits.length < 8 || phoneDigits.length > 15)) return setError('Please check your phone number, or leave it empty.');
        if (shopMax > 0 && bikeCount > shopMax && !paysNow) {
            return setError(
                payOnline
                    ? `To pay in the shop you can book up to ${shopMax} bikes. For more bikes choose "Pay now online", or message us on WhatsApp.`
                    : `Online you can book up to ${shopMax} bikes at a time. For more bikes please message us on WhatsApp.`
            );
        }
        for (const item of items) {
            const left = available[item.bike_type];
            if (typeof left === 'number' && item.quantity > left) {
                return setError(
                    left > 0
                        ? `Only ${left} × ${item.bike_type} left for these dates.`
                        : `${item.bike_type} is fully booked for these dates. Try other dates or message us on WhatsApp.`
                );
            }
        }

        if (needsCaptcha && !captchaToken) return setError('Please wait a moment for the security check above the button to finish, then try again.');

        try {
            setSending(true);
            const result = await api.createBooking(payload);
            // Pay now: open Stripe's secure page. The confirmation screen then waits for the payment.
            if (result.checkout_url && /^https:\/\/([a-z0-9-]+\.)*stripe\.com\//i.test(result.checkout_url)) {
                WebBrowser.openBrowserAsync(result.checkout_url).catch(() => {});
            }
            router.push({
                pathname: '/booking-confirm',
                params: {
                    id: String(result.booking_id),
                    access: result.access ?? '',
                    status: result.status ?? 'new',
                    email: result.email ?? payload.email,
                    total: result.total ?? '',
                    payUrl: result.pay_url ?? '',
                    bikes: bikesLabel,
                    quantity: String(bikeCount),
                    start: startIso,
                    end: endIso,
                    name: payload.name,
                    notes: payload.notes,
                    whatsapp: settings?.whatsapp ?? '4531131165',
                },
            });
            setNotes('');
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Could not send the booking. Please try again or message us on WhatsApp.');
        } finally {
            setSending(false);
            if (needsCaptcha) {
                setCaptchaToken('');
                setCaptchaKey((k) => k + 1);
            }
        }
    }

    return (
        <PageBackground>
            <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

                {/* ── Hero ── */}
                <View style={styles.hero}>
                    <View style={styles.eyebrowRow}>
                        <View style={styles.eyebrowLine} />
                        <Text style={styles.eyebrow}>Online booking</Text>
                    </View>
                    <Text style={styles.title}>Reserve your ride</Text>
                    <Text style={styles.subtitle}>
                        {payOnline
                            ? 'Book in under a minute. Pay securely and your bikes are reserved straight away.'
                            : instant
                              ? 'Book in under a minute. Your booking is confirmed straight away.'
                              : 'Send a request in under a minute. We confirm by email or phone.'}
                    </Text>
                </View>

                {/* ── 1. Bikes ── */}
                <View style={styles.panel}>
                    <Text style={styles.panelTitle}>1. Bikes</Text>
                    {bikesLoading ? (
                        <ActivityIndicator color={C.accent} />
                    ) : bikes.length === 0 ? (
                        <Text style={styles.muted}>No bikes loaded. Message us on WhatsApp for availability.</Text>
                    ) : (
                        <>
                            <Text style={styles.hint}>Choose how many of each bike you need. You can mix types in one booking.</Text>
                            <View style={styles.options}>
                                {bikes.map((bike) => {
                                    const count = counts[bike.name] ?? 0;
                                    const bikeLeft = available[bike.name];
                                    const priceText = formatPrice(bike.price_per_day, currency);
                                    const full = count >= 50 || (typeof bikeLeft === 'number' && count >= bikeLeft);
                                    return (
                                        <View key={bike.id} style={[styles.option, styles.bikeRow, count > 0 && styles.optionActive]}>
                                            <View style={styles.bikeInfo}>
                                                <Text style={styles.optionName}>{bike.name}</Text>
                                                {!!priceText && <Text style={styles.optionPrice}>{priceText} / day</Text>}
                                                {typeof bikeLeft === 'number' && (
                                                    <Text style={[styles.optionLeft, bikeLeft === 0 && styles.optionOut]}>
                                                        {bikeLeft > 0 ? `${bikeLeft} available for your dates` : 'Fully booked for your dates'}
                                                    </Text>
                                                )}
                                            </View>
                                            <View style={styles.stepper}>
                                                <Pressable
                                                    style={[styles.stepBtn, count === 0 && styles.stepBtnOff]}
                                                    onPress={() => step(bike.name, -1)}
                                                    disabled={count === 0}
                                                    accessibilityLabel={`One fewer ${bike.name}`}
                                                    hitSlop={4}
                                                >
                                                    <Text style={styles.stepBtnText}>−</Text>
                                                </Pressable>
                                                <Text style={styles.stepValue} accessibilityLabel={`${count} ${bike.name}`}>{count}</Text>
                                                <Pressable
                                                    style={[styles.stepBtn, full && styles.stepBtnOff]}
                                                    onPress={() => step(bike.name, 1)}
                                                    disabled={full}
                                                    accessibilityLabel={`One more ${bike.name}`}
                                                    hitSlop={4}
                                                >
                                                    <Text style={styles.stepBtnText}>+</Text>
                                                </Pressable>
                                            </View>
                                        </View>
                                    );
                                })}
                            </View>
                        </>
                    )}
                </View>

                {/* ── 2. Dates ── */}
                <View style={styles.panel}>
                    <Text style={styles.panelTitle}>2. Dates</Text>
                    <Pressable style={styles.field} onPress={() => setPicker('start')}>
                        <Text style={styles.fieldLabel}>Pick-up day</Text>
                        <Text style={styles.fieldValue}>{fmt(startDate)}</Text>
                    </Pressable>
                    <Pressable style={styles.field} onPress={() => setPicker('end')}>
                        <Text style={styles.fieldLabel}>Return day</Text>
                        <Text style={styles.fieldValue}>{fmt(endDate)}</Text>
                    </Pressable>
                    {picker && (
                        <DateTimePicker
                            value={picker === 'start' ? startDate : endDate}
                            mode="date"
                            minimumDate={picker === 'start' ? startOfToday() : startDate}
                            onDismiss={() => setPicker(null)}
                            onValueChange={(_, date) => {
                                const which = picker;
                                setPicker(null);
                                if (!date) return;
                                if (which === 'start') changeStart(date);
                                else setEndDate(new Date(date.getFullYear(), date.getMonth(), date.getDate()));
                            }}
                        />
                    )}
                </View>

                {/* ── 3. Your details ── */}
                <View style={styles.panel}>
                    <Text style={styles.panelTitle}>3. Your details</Text>
                    <Text style={styles.fieldLabel}>Full name</Text>
                    <TextInput style={styles.input} value={name} onChangeText={setName} autoComplete="name" textContentType="name" placeholderTextColor={C.faint} />
                    <Text style={styles.fieldLabel}>Email</Text>
                    <TextInput style={styles.input} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" />
                    <Text style={styles.fieldLabel}>Phone {settings?.sms_enabled ? '(for SMS confirmation)' : '(optional)'}</Text>
                    <PhoneInput country={phoneCountry} onChangeCountry={setPhoneCountry} value={phone} onChangeText={setPhone} />
                    <Text style={styles.fieldLabel}>Notes (optional)</Text>
                    <TextInput
                        style={[styles.input, styles.textArea]}
                        value={notes}
                        onChangeText={setNotes}
                        multiline
                        placeholder="Pick-up time, child seat, cargo preference…"
                        placeholderTextColor={C.faint}
                    />
                </View>

                {/* ── Summary ── */}
                <View style={styles.summary}>
                    <View style={styles.eyebrowRow}>
                        <View style={styles.eyebrowLine} />
                        <Text style={styles.eyebrow}>Booking summary</Text>
                    </View>
                    {items.length === 0 ? (
                        <Text style={styles.summaryKey}>No bikes chosen yet</Text>
                    ) : (
                        <View style={styles.itemList}>
                            {items.map((item) => (
                                <View key={item.bike_type} style={styles.summaryRow}>
                                    <Text style={[styles.summaryValue, styles.itemName]}>
                                        {item.quantity} × {item.bike_type}
                                    </Text>
                                    {Number.isFinite(item.amount) && <Text style={styles.summaryKey}>{formatPrice(item.amount, currency)}</Text>}
                                </View>
                            ))}
                        </View>
                    )}
                    <View style={styles.summaryRow}>
                        <Text style={styles.summaryKey}>Bikes</Text>
                        <Text style={styles.summaryValue}>{bikeCount}</Text>
                    </View>
                    <View style={styles.summaryRow}>
                        <Text style={styles.summaryKey}>Duration</Text>
                        <Text style={styles.summaryValue}>{days} {days === 1 ? 'day' : 'days'}</Text>
                    </View>
                    <View style={styles.totalRow}>
                        <Text style={styles.totalKey}>Estimated total</Text>
                        <Text style={styles.totalValue}>{total || '—'}</Text>
                    </View>
                    <Text style={styles.small}>
                        Need more than 10 bikes?{' '}
                        <Text style={styles.link} onPress={() => Linking.openURL(`https://wa.me/${settings?.whatsapp ?? '4531131165'}`)}>
                            Message us
                        </Text>{' '}
                        for group pricing.
                    </Text>
                </View>

                {/* ── 4. Payment (only when the shop lets customers choose) ── */}
                {canChooseShop && (
                    <View style={styles.panel}>
                        <Text style={styles.panelTitle}>4. Payment</Text>
                        <View style={styles.options}>
                            {([
                                ['online', 'Pay now online', 'Card, MobilePay, Apple Pay or Google Pay'],
                                ['shop', 'Pay in the shop', `Cash, card or MobilePay at pick-up${shopMax > 0 ? ` · up to ${shopMax} bikes` : ''}`],
                            ] as const).map(([value, label, hint]) => (
                                <Pressable
                                    key={value}
                                    style={[styles.option, payChoice === value && styles.optionActive]}
                                    onPress={() => setPayChoice(value)}
                                    accessibilityRole="radio"
                                    accessibilityState={{ selected: payChoice === value }}
                                >
                                    <Text style={styles.optionName}>{label}</Text>
                                    <Text style={styles.optionLeft}>{hint}</Text>
                                </Pressable>
                            ))}
                        </View>
                    </View>
                )}

                {needsCaptcha && (
                    <View style={styles.captcha}>
                        <Captcha key={captchaKey} onToken={setCaptchaToken} />
                    </View>
                )}

                {!!error && (
                    <View style={styles.error} accessibilityRole="alert">
                        <Text style={styles.errorText}>{error}</Text>
                    </View>
                )}

                <View style={styles.submitWrap}>
                    <Pressable style={[styles.submit, sending && styles.submitDisabled]} onPress={submit} disabled={sending}>
                        {sending ? (
                            <ActivityIndicator color={C.onAccent} />
                        ) : (
                            <Text style={styles.submitText}>
                                {paysNow ? `Continue to payment${total ? ` · ${total}` : ''}` : instant ? 'Book now' : 'Send booking request'}
                            </Text>
                        )}
                    </Pressable>
                    <Text style={styles.small}>
                        By booking you accept our{' '}
                        <Text style={styles.link} onPress={() => Linking.openURL('https://www.rentbike.nu/privacy-policy/')}>
                            privacy policy
                        </Text>
                        .{' '}
                        {paysNow
                            ? 'Secure payment by Stripe. Your booking is confirmed as soon as the payment goes through.'
                            : instant || !settings?.payments_online
                              ? 'You pay in the shop at pick-up.'
                              : 'After we confirm, you get a link to pay online with card or MobilePay.'}
                    </Text>
                </View>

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

    // ── Hero
    hero: {
        paddingHorizontal: SPACING.lg,
        paddingTop: 32,
        paddingBottom: SPACING.sm,
        gap: 14,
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
        fontWeight: '500',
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
        fontWeight: '300',
        lineHeight: 22,
    },

    // ── Panels
    panel: {
        backgroundColor: C.surface,
        borderWidth: 1,
        borderColor: C.border,
        borderRadius: RADIUS.lg,
        marginHorizontal: SPACING.lg,
        padding: 20,
        gap: 12,
    },
    panelTitle: {
        color: C.white,
        fontSize: 20,
        fontWeight: '800',
        marginBottom: 4,
    },
    muted: {
        color: C.muted,
        fontSize: 14,
    },

    // ── Bike options
    options: {
        gap: 10,
    },
    option: {
        backgroundColor: C.bg,
        borderWidth: 1,
        borderColor: C.borderGlow,
        borderRadius: 16,
        padding: 16,
        gap: 2,
    },
    optionActive: {
        borderColor: C.accent,
        backgroundColor: C.accentSoft,
    },
    optionName: {
        color: C.white,
        fontSize: 16,
        fontWeight: '700',
    },
    optionPrice: {
        color: C.accent,
        fontSize: 14,
    },
    optionLeft: {
        color: C.faint,
        fontSize: 12,
    },
    optionOut: {
        color: C.red,
    },
    hint: {
        color: C.muted,
        fontSize: 13,
        lineHeight: 19,
        marginTop: -4,
    },
    bikeRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        paddingVertical: 12,
        paddingRight: 12,
    },
    bikeInfo: {
        flex: 1,
        gap: 2,
    },
    stepBtnOff: {
        opacity: 0.35,
    },
    itemList: {
        gap: 8,
        paddingBottom: 10,
        borderBottomWidth: 1,
        borderBottomColor: C.borderGlow,
    },
    itemName: {
        flexShrink: 1,
    },

    // ── Stepper
    stepper: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    stepBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: C.bg,
        borderWidth: 1,
        borderColor: C.borderGlow,
        alignItems: 'center',
        justifyContent: 'center',
    },
    stepBtnText: {
        color: C.white,
        fontSize: 22,
        lineHeight: 24,
    },
    stepValue: {
        color: C.white,
        fontSize: 22,
        fontWeight: '800',
        minWidth: 28,
        textAlign: 'center',
    },

    // ── Fields
    field: {
        backgroundColor: C.bg,
        borderWidth: 1,
        borderColor: C.borderGlow,
        borderRadius: 14,
        paddingVertical: 12,
        paddingHorizontal: 14,
        gap: 3,
    },
    fieldLabel: {
        color: C.muted,
        fontSize: 13,
        fontWeight: '500',
    },
    fieldValue: {
        color: C.white,
        fontSize: 16,
        fontWeight: '500',
    },
    input: {
        backgroundColor: C.bg,
        borderWidth: 1,
        borderColor: C.borderGlow,
        borderRadius: 14,
        color: C.white,
        fontSize: 16,
        minHeight: 50,
        paddingHorizontal: 14,
        paddingVertical: 12,
        marginTop: -4,
    },
    textArea: {
        minHeight: 96,
        textAlignVertical: 'top',
    },

    // ── Summary
    summary: {
        backgroundColor: C.surface2,
        borderWidth: 1,
        borderColor: C.borderGlow,
        borderRadius: RADIUS.lg,
        marginHorizontal: SPACING.lg,
        padding: 20,
        gap: 10,
    },
    summaryRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: 12,
    },
    summaryKey: {
        color: C.muted,
        fontSize: 15,
    },
    summaryValue: {
        color: C.white,
        fontSize: 15,
        fontWeight: '600',
    },
    totalRow: {
        flexDirection: 'row',
        alignItems: 'baseline',
        justifyContent: 'space-between',
        borderTopWidth: 1,
        borderTopColor: C.borderGlow,
        paddingTop: 12,
        marginTop: 4,
    },
    totalKey: {
        color: C.white,
        fontSize: 15,
        fontWeight: '700',
    },
    totalValue: {
        color: C.accent,
        fontSize: 30,
        fontWeight: '800',
    },
    small: {
        color: C.muted,
        fontSize: 12,
        lineHeight: 18,
    },
    link: {
        color: C.accent,
    },

    // ── Error
    error: {
        marginHorizontal: SPACING.lg,
        padding: 14,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: C.red,
        backgroundColor: C.redSoft,
    },
    errorText: {
        color: C.red,
        fontSize: 14,
        lineHeight: 20,
    },

    // ── Submit
    captcha: {
        marginHorizontal: SPACING.lg,
    },
    submitWrap: {
        paddingHorizontal: SPACING.lg,
        gap: 12,
    },
    submit: {
        backgroundColor: C.accentFill,
        borderRadius: 100,
        minHeight: 54,
        alignItems: 'center',
        justifyContent: 'center',
    },
    submitDisabled: {
        opacity: 0.6,
    },
    submitText: {
        color: C.onAccent,
        fontSize: 15,
        fontWeight: '700',
    },
});
