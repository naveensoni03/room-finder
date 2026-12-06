import { useState } from 'react';
import { Image, StyleSheet, Text, View, type ImageStyle, type StyleProp } from 'react-native';
import { API_BASE_URL } from '../services/api';

export const roomFallback = require('../../assets/images/room-fallback.jpg');

export function RoomPhoto({ url, style, showSampleLabel = true }: { url?: string | null; style: StyleProp<ImageStyle>; showSampleLabel?: boolean }) {
    const [failedUrl, setFailedUrl] = useState<string>();
    const origin = API_BASE_URL.replace(/\/api\/?$/, '');
    const rawUrl = url?.trim() ?? '';
    const uri = rawUrl.startsWith('/') ? `${origin}${rawUrl}` : rawUrl.replace(
        /^http:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2):8000(?=\/|$)/,
        origin,
    );
    const showFallback = !/^https?:\/\//i.test(uri) || /^https?:\/\/drive\.google\.com\/file\//i.test(uri) || failedUrl === uri;

    return (
        <View>
            <Image source={showFallback ? roomFallback : { uri }} style={style} resizeMode="cover"
                onError={showFallback ? undefined : () => setFailedUrl(uri)} />
            {showFallback && showSampleLabel && <Text style={styles.label} numberOfLines={1}>Sample photo</Text>}
        </View>
    );
}

const styles = StyleSheet.create({
    label: { position: 'absolute', bottom: 8, left: 8, color: '#fff', backgroundColor: '#222', padding: 4, borderRadius: 4, fontSize: 11 },
});
