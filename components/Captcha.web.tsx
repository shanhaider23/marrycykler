import { createElement, useEffect } from 'react';
import { View } from 'react-native';
import { captchaUrl } from '../services/api';
import { useTheme } from './ThemeProvider';

type Props = {
    onToken: (token: string) => void;
};

/** Web preview: the same check page in an iframe. It sends the answer with postMessage. */
export default function Captcha({ onToken }: Props) {
    const { mode } = useTheme();
    const url = captchaUrl(mode);

    useEffect(() => {
        const origin = new URL(url).origin;
        function listen(event: MessageEvent) {
            if (event.origin !== origin || typeof event.data !== 'string') return;
            try {
                const message = JSON.parse(event.data) as { type?: string; token?: string };
                onToken(message.type === 'token' && typeof message.token === 'string' ? message.token : '');
            } catch {
                // not from the check page
            }
        }
        window.addEventListener('message', listen);
        return () => window.removeEventListener('message', listen);
    }, [url, onToken]);

    return (
        <View style={{ height: 72 }}>
            {createElement('iframe', {
                src: url,
                title: 'Security check',
                style: { border: 0, width: '100%', height: 72, background: 'transparent' },
            })}
        </View>
    );
}
