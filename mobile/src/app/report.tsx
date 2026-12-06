import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Text, View, Pressable } from 'react-native';
import { FeatureScreen, Field, Button, ui } from '../components/feature-ui';
import { studentRequest } from '../services/student-api';

export default function Report() {
    const { property } = useLocalSearchParams<{ property: string }>(); const router = useRouter();
    const [reason, setReason] = useState('fraud'); const [details, setDetails] = useState(''); const [error, setError] = useState(''); const [sent, setSent] = useState(false); const [busy, setBusy] = useState(false);
    async function submit() {
        setBusy(true); setError('');
        try { await studentRequest('student/reports/', { method: 'POST', body: JSON.stringify({ property: Number(property), reason, details }) }); setSent(true); }
        catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not send report.'); }
        finally { setBusy(false); }
    }
    return <FeatureScreen title="Report this listing">{sent ? <Text style={ui.heading}>Report received. An administrator will review it.</Text> : <>
        <Text style={ui.muted}>Reports are reviewed by the admin. Your identity is not shown to the listing owner.</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{[['fraud', 'Suspected fraud'], ['photos', 'Wrong photos'], ['unavailable', 'Unavailable'], ['other', 'Other']].map(([value, label]) => <Pressable key={value} onPress={() => setReason(value)} style={[ui.card, reason === value && { borderColor: '#A35131', borderWidth: 2 }]}><Text>{label}</Text></Pressable>)}</View>
        <Field label="What happened?" value={details} onChangeText={setDetails} multiline maxLength={1000} />{!!error && <Text style={ui.error}>{error}</Text>}
        <Button title={busy ? 'Sending…' : 'Send report'} disabled={busy || !details.trim()} onPress={() => void submit()} /><Button title="Student sign in" onPress={() => router.push('/login')} />
    </>}</FeatureScreen>;
}
