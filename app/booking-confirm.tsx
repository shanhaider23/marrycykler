import { useLocalSearchParams, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, AppState, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import PageBackground from '../components/pageBackground';
import { Palette, useTheme } from '../components/ThemeProvider';
import { RADIUS, SPACING } from '../constants/theme';
import { useSettings } from '../hooks/useSettings';
import { api } from '../services/api';
import { BookingState } from '../types';
import { formatPrice } from '../utils/shop';

type Params = {
    id?: string;
    access?: string;
    status?: string;
    email?: string;
    total?: string;
    payUrl?: string;
    bike?: string;
    bikes?: string;
    quantity?: string;
    start?: string;
    end?: string;
    name?: string;
    notes?: string;
    whatsapp?: string;
};

export default function BookingConfirmScreen() {
    const { colors: C } = useTheme();
    const styles = useMemo(() => makeStyles(C), [C]);
    const router = useRouter();
    const p = useLocalSearchParams<Params>();
    const { settings } = useSettings();
    const currency = settings?.currency ?? '€';

    const [state, setState] = useState<BookingState | null>(null);
    const status = state?.status ?? p.status ?? 'new';
    const waitingForPayment = status === 'pending';
    // Paid in the shop: confirmed when the customer taps the link in the email (plugin 3.4+).
    const waitingForEmail = status === 'check_email';

    // Ask the website how the booking stands (needs the key from the booking answer).
    const refresh = useCallback(async () => {
        if (!p.id || !p.access) return;
        try {
            setState(await api.getBooking(p.id, p.access));
        } catch {
            // keep the last known state; the next check tries again
        }
    }, [p.id, p.access]);

    useEffect(() => {
        refresh();
    }, [refresh]);

    // While waiting for the payment or the email link: check every few seconds, and when the app comes back.
    useEffect(() => {
        if (!waitingForPayment && !waitingForEmail) return;
        const timer = setInterval(refresh, waitingForEmail ? 5000 : 3000);
        const sub = AppState.addEventListener('change', (next) => {
            if (next === 'active') refresh();
        });
        return () => {
            clearInterval(timer);
            sub.remove();
        };
    }, [waitingForPayment, waitingForEmail, refresh]);

    const paid = !!state?.paid;
    const expired = status === 'cancelled' && !!state?.expired;
    const shopBooking = state?.payment_choice === 'shop';
    const amount = formatPrice(paid ? state?.paid_amount : state?.total ?? p.total, currency);
    const payUrl = state?.pay_url || p.payUrl || '';

    let icon: keyof typeof Ionicons.glyphMap = 'checkmark';
    let eyebrow = 'Request sent';
    let title = 'Thank you, we got it.';
    let text = `Your booking request #${p.id} has been received. We will contact you shortly to confirm. A copy is on its way to your email.`;
    if (status === 'confirmed') {
        eyebrow = 'Booking confirmed';
        title = 'You are booked!';
        text = paid
            ? `Booking #${p.id} is confirmed and paid${amount ? ` (${amount})` : ''}. Your confirmation is on its way to your email.`
            : `Booking #${p.id} is confirmed. ${amount ? `Pay ${amount} in the shop when you pick up the bikes. ` : ''}A confirmation is on its way to your email.`;
    } else if (waitingForPayment) {
        icon = 'card-outline';
        eyebrow = 'Waiting for payment';
        title = 'Finish your payment';
        text = `Your bikes are held for 30 minutes. Pay in the window that opened${amount ? ` (${amount})` : ''}, and your booking is confirmed automatically.`;
    } else if (waitingForEmail) {
        icon = 'mail-outline';
        eyebrow = 'Almost done';
        title = 'Check your email';
        text = `We sent an email to ${p.email || 'you'}. Tap the link in it within 30 minutes to confirm booking #${p.id}. Until then the bikes are held for you. No email? Look in your spam folder.`;
    } else if (expired && shopBooking) {
        icon = 'time-outline';
        eyebrow = 'Reservation expired';
        title = 'Email not confirmed';
        text = 'The link in the email was not tapped within 30 minutes, so the bikes were released. You can simply book again.';
    } else if (expired) {
        icon = 'time-outline';
        eyebrow = 'Reservation expired';
        title = 'Payment not completed';
        text = 'The payment was not finished within 30 minutes, so the bikes were released. Nothing was charged. You can simply book again.';
    } else if (status === 'cancelled') {
        icon = 'close';
        eyebrow = 'Cancelled';
        title = 'Booking cancelled';
        text = `Booking #${p.id} was cancelled. Questions? WhatsApp or call us.`;
    }

    // "2 × City Bike, 1 × E-Cargo Bike" (older versions sent one bike + quantity).
    const bikes = p.bikes || (p.bike ? `${p.quantity ?? '1'} × ${p.bike}` : '');

    const whatsappText = [
        `Hello, about my booking #${p.id ?? ''} in your app.`,
        '',
        `Name: ${p.name ?? ''}`,
        `Bikes: ${bikes.replace(/ × /g, ' x ')}`,
        `From: ${p.start ?? ''}`,
        `To: ${p.end ?? ''}`,
        `Notes: ${p.notes || '-'}`,
    ].join('\n');

    return (
        <PageBackground noTopInset>
            <ScrollView contentContainerStyle={styles.content}>
                <View style={styles.card}>
                    <View style={[styles.icon, (expired || status === 'cancelled') && styles.iconMuted]}>
                        {waitingForPayment && !state ? (
                            <ActivityIndicator color={C.onAccent} />
                        ) : (
                            <Ionicons name={icon} size={30} color={expired || status === 'cancelled' ? C.white : C.onAccent} />
                        )}
                    </View>
                    <View style={styles.eyebrowRow}>
                        <View style={styles.eyebrowLine} />
                        <Text style={styles.eyebrow}>{eyebrow}</Text>
                    </View>
                    <Text style={styles.title}>{title}</Text>
                    <Text style={styles.text}>{text}</Text>

                    {!!bikes && (
                        <View style={styles.summary}>
                            <Row label="Booking" value={`#${p.id}`} styles={styles} />
                            <Row label="Bikes" value={bikes} styles={styles} />
                            <Row label="From" value={p.start ?? ''} styles={styles} />
                            <Row label="To" value={p.end ?? ''} styles={styles} />
                            {!!amount && <Row label={paid ? 'Paid' : 'Total'} value={amount} styles={styles} />}
                        </View>
                    )}

                    {waitingForEmail && (
                        <View style={styles.waiting}>
                            <ActivityIndicator color={C.accent} size="small" />
                            <Text style={styles.waitingText}>Waiting for you to tap the link…</Text>
                        </View>
                    )}

                    {waitingForPayment && (
                        <>
                            <View style={styles.waiting}>
                                <ActivityIndicator color={C.accent} size="small" />
                                <Text style={styles.waitingText}>Checking for your payment…</Text>
                            </View>
                            {!!payUrl && (
                                <Pressable style={[styles.btn, styles.btnPrimary]} onPress={() => WebBrowser.openBrowserAsync(payUrl).catch(() => {})}>
                                    <Text style={styles.btnPrimaryText}>Open payment again</Text>
                                </Pressable>
                            )}
                        </>
                    )}

                    {expired && (
                        <Pressable style={[styles.btn, styles.btnPrimary]} onPress={() => router.replace('/(tab)/book')}>
                            <Text style={styles.btnPrimaryText}>Book again</Text>
                        </Pressable>
                    )}

                    {!waitingForPayment && !expired && (
                        <Pressable
                            style={[styles.btn, styles.btnPrimary]}
                            onPress={() => Linking.openURL(`https://wa.me/${p.whatsapp ?? '4531131165'}?text=${encodeURIComponent(whatsappText)}`)}
                        >
                            <Text style={styles.btnPrimaryText}>Message us on WhatsApp</Text>
                        </Pressable>
                    )}
                    <Pressable style={[styles.btn, styles.btnGhost]} onPress={() => router.replace('/(tab)')}>
                        <Text style={styles.btnGhostText}>Back to home</Text>
                    </Pressable>
                </View>
            </ScrollView>
        </PageBackground>
    );
}

function Row({ label, value, styles }: { label: string; value: string; styles: ReturnType<typeof makeStyles> }) {
    return (
        <View style={styles.row}>
            <Text style={styles.rowLabel}>{label}</Text>
            <Text style={styles.rowValue}>{value}</Text>
        </View>
    );
}

const makeStyles = (C: Palette) =>
    StyleSheet.create({
        content: {
            flexGrow: 1,
            justifyContent: 'center',
            padding: SPACING.lg,
        },
        card: {
            backgroundColor: C.surface2,
            borderWidth: 1,
            borderColor: C.borderGlow,
            borderRadius: RADIUS.lg,
            padding: 24,
            gap: 14,
        },
        icon: {
            width: 56,
            height: 56,
            borderRadius: 28,
            backgroundColor: C.accentFill,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 4,
        },
        iconMuted: {
            backgroundColor: C.border,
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
            fontSize: 30,
            fontWeight: '900',
            lineHeight: 34,
            letterSpacing: -0.5,
        },
        text: {
            color: C.muted,
            fontSize: 15,
            lineHeight: 23,
        },
        summary: {
            borderTopWidth: 1,
            borderBottomWidth: 1,
            borderColor: C.borderGlow,
            paddingVertical: 12,
            gap: 8,
        },
        row: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            gap: 12,
        },
        rowLabel: {
            color: C.muted,
            fontSize: 14,
        },
        rowValue: {
            color: C.white,
            fontSize: 14,
            fontWeight: '600',
            flexShrink: 1,
            textAlign: 'right',
        },
        waiting: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
        },
        waitingText: {
            color: C.muted,
            fontSize: 14,
        },
        btn: {
            minHeight: 52,
            borderRadius: 100,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 1,
            borderColor: 'transparent',
        },
        btnPrimary: {
            backgroundColor: C.accentFill,
            marginTop: 6,
        },
        btnPrimaryText: {
            color: C.onAccent,
            fontSize: 15,
            fontWeight: '700',
        },
        btnGhost: {
            borderColor: C.borderGlow,
        },
        btnGhostText: {
            color: C.white,
            fontSize: 15,
            fontWeight: '700',
        },
    });
