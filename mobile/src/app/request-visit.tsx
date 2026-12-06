import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Text } from 'react-native';
import { FeatureScreen, Field, Button, ui } from '../components/feature-ui';
import { studentRequest } from '../services/student-api';

export default function RequestVisit() {
    const { property } = useLocalSearchParams<{ property: string }>(); const router = useRouter();
    const [date, setDate] = useState(''); const [time, setTime] = useState(''); const [message, setMessage] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
    async function submit() {
        setError('');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) { setError('Use YYYY-MM-DD and 24-hour HH:MM.'); return; }
        const scheduled = new Date(`${date}T${time}:00`);
        const actualDate = `${scheduled.getFullYear()}-${String(scheduled.getMonth() + 1).padStart(2, '0')}-${String(scheduled.getDate()).padStart(2, '0')}`;
        if (isNaN(scheduled.getTime()) || actualDate !== date || scheduled <= new Date()) { setError('Choose a valid future date and time.'); return; }
        setBusy(true);
        try { await studentRequest('student/visits/', { method: 'POST', body: JSON.stringify({ property: Number(property), scheduled_at: scheduled.toISOString(), message }) }); router.replace('/visits'); }
        catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not send request. Sign in and try again.'); }
        finally { setBusy(false); }
    }
    return <FeatureScreen title="Request a room visit"><Text style={ui.muted}>Your name, email and profile phone number will be shared with this room’s owner. Wait for their acceptance before travelling.</Text>
        <Field label="Visit date (YYYY-MM-DD)" placeholder="2026-12-10" value={date} onChangeText={setDate} maxLength={10} />
        <Field label="Local time (HH:MM, 24-hour)" placeholder="15:30" value={time} onChangeText={setTime} maxLength={5} />
        <Field label="Message (optional)" value={message} onChangeText={setMessage} multiline maxLength={500} />
        {!!error && <Text style={ui.error}>{error}</Text>}<Button title={busy ? 'Sending…' : 'Send visit request'} disabled={busy} onPress={() => void submit()} /><Button title="Student sign in" onPress={() => router.push('/login')} />
    </FeatureScreen>;
}
