import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { captchaUrl } from '../services/api';
import { useTheme } from './ThemeProvider';

type Props = {
    /** Gets the answer ('' when it expired or failed). Each answer works for one booking only. */
    onToken: (token: string) => void;
};

/**
 * The "I am human" check (Cloudflare Turnstile). It runs on a small page of the shop's
 * website, which hands the answer to the app. Change the `key` to get a fresh check.
 */
export default function Captcha({ onToken }: Props) {
    const { mode } = useTheme();
    const source = useMemo(() => ({ uri: captchaUrl(mode) }), [mode]);

    function onMessage(event: WebViewMessageEvent) {
        try {
            const message = JSON.parse(event.nativeEvent.data) as { type?: string; token?: string };
            onToken(message.type === 'token' && typeof message.token === 'string' ? message.token : '');
        } catch {
            onToken('');
        }
    }

    return (
        <View style={styles.box}>
            <WebView
                source={source}
                onMessage={onMessage}
                style={styles.web}
                originWhitelist={['https://*']}
                scrollEnabled={false}
                javaScriptEnabled
                setSupportMultipleWindows={false}
                accessibilityLabel="Security check"
            />
        </View>
    );
}

const styles = StyleSheet.create({
    box: {
        height: 72,
        overflow: 'hidden',
    },
    web: {
        flex: 1,
        backgroundColor: 'transparent',
    },
});
