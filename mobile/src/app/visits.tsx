import { useCallback, useState } from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Text, View, ActivityIndicator, Alert } from 'react-native';
import { FeatureScreen, Button, Field, ui } from '../components/feature-ui';
import { studentRequest } from '../services/student-api';
import { ownerRequest } from '../services/owner-api';

export default function Visits() {
    const { role } = useLocalSearchParams<{ role?: string }>();
    const owner = role === 'owner'; const router = useRouter();
    const [visits, setVisits] = useState<any[]>([]); const [error, setError] = useState('');
    const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false);
    const [reply, setReply] = useState('');
    const load = useCallback(async () => {
        setError(''); setLoading(true);
        try { setVisits(owner ? await ownerRequest<any[]>('visits/') : await studentRequest('student/visits/')); }
        catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not load visits.'); }
        finally { setLoading(false); }
    }, [owner]);
    useFocusEffect(useCallback(() => { void load(); }, [load]));
    async function update(id: number, status: string) {
        setBusy(true);
        try {
            const options = { method: 'PATCH', body: JSON.stringify({ status, ...(owner ? { owner_reply: reply } : {}) }) };
            if (owner) await ownerRequest(`visits/${id}/`, options); else await studentRequest(`student/visits/${id}/`, options);
            setReply(''); await load();
        } catch (caught) { Alert.alert('Visit update failed', caught instanceof Error ? caught.message : 'Try again.'); }
        finally { setBusy(false); }
    }
    return <FeatureScreen title={owner ? 'Student visit requests' : 'My visit requests'}>
        <Text style={ui.muted}>Times below use your phone’s local time. A visit request does not book or reserve a room.</Text>
        {loading && <ActivityIndicator />}{!!error && <><Text style={ui.error}>{error}</Text><Button title={owner ? 'Retry' : 'Student sign in'} onPress={() => owner ? void load() : router.push('/login')} /></>}
        {!loading && !error && visits.length === 0 && <Text style={ui.muted}>No visit requests yet.</Text>}
        {owner && <Field label="Reply to send with your next response (optional)" value={reply} onChangeText={setReply} maxLength={500} />}
        {visits.map(visit => <View key={visit.id} style={ui.card}>
            <Text style={ui.heading}>{visit.property_title}</Text><Text style={ui.muted}>{new Date(visit.scheduled_at).toLocaleString()}</Text>
            <Text style={ui.heading}>{visit.status.toUpperCase()}</Text>
            {owner && <Text style={ui.muted}>{visit.student_name} · {visit.student_email}{visit.student_phone ? ` · ${visit.student_phone}` : ''}</Text>}
            {!!visit.message && <Text style={ui.muted}>Student: {visit.message}</Text>}{!!visit.owner_reply && <Text style={ui.muted}>Owner: {visit.owner_reply}</Text>}
            {owner && visit.status === 'requested' && <><Button title="Accept visit" disabled={busy} onPress={() => void update(visit.id, 'accepted')} /><Button title="Reject visit" disabled={busy} onPress={() => void update(visit.id, 'rejected')} /></>}
            {!owner && ['requested', 'accepted'].includes(visit.status) && <Button title="Cancel request" disabled={busy} onPress={() => void update(visit.id, 'cancelled')} />}
        </View>)}
    </FeatureScreen>;
}
