import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, Alert, Pressable, Text, View } from 'react-native';
import { FeatureScreen, Button, Field, ui } from '../components/feature-ui';
import { studentRequest } from '../services/student-api';
import { ownerListings, ownerRequest, type OwnerListing } from '../services/owner-api';
import { syncVisitReminders } from '../services/visit-reminders';

type Visit = { id: number; property: number; property_title: string; scheduled_at: string; status: string; owner_reply: string; student_name: string; student_email: string; student_phone: string; message: string; };
type Slot = { id: number; property: number; property_title: string; scheduled_at: string; is_available: boolean; };

export default function Visits() {
  const { role } = useLocalSearchParams<{ role?: string }>();
  const owner = role === 'owner'; const router = useRouter();
  const [visits, setVisits] = useState<Visit[]>([]);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [properties, setProperties] = useState<OwnerListing[]>([]);
  const [selectedProperty, setSelectedProperty] = useState<number | null>(null);
  const [slotDate, setSlotDate] = useState('');
  const [slotTime, setSlotTime] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState('');

  const load = useCallback(async () => {
    setError(''); setLoading(true);
    try {
      if (owner) {
        const [visitData, propertyData, slotData] = await Promise.all([
          ownerRequest<Visit[]>('visits/'), ownerListings(), ownerRequest<Slot[]>('visit-slots/'),
        ]);
        setVisits(visitData); setProperties(propertyData); setSlots(slotData);
        setSelectedProperty(current => current ?? propertyData.find(room => room.moderation_status === 'approved' && room.is_available)?.id ?? null);
      } else {
        const visitData = await studentRequest<Visit[]>('student/visits/');
        setVisits(visitData);
        await syncVisitReminders(visitData).catch(() => {});
      }
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not load visits.'); }
    finally { setLoading(false); }
  }, [owner]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const nextVisit = useMemo(() => visits.filter(item => ['requested', 'accepted'].includes(item.status) && new Date(item.scheduled_at) > new Date()).sort((a, b) => +new Date(a.scheduled_at) - +new Date(b.scheduled_at))[0], [visits]);

  async function update(id: number, status: string) {
    setBusy(true);
    try {
      const options = { method: 'PATCH', body: JSON.stringify({ status, ...(owner ? { owner_reply: reply } : {}) }) };
      if (owner) await ownerRequest(`visits/${id}/`, options); else await studentRequest(`student/visits/${id}/`, options);
      setReply(''); await load();
    } catch (caught) { Alert.alert('Visit update failed', caught instanceof Error ? caught.message : 'Try again.'); }
    finally { setBusy(false); }
  }

  async function addSlot() {
    const dateOk = /^\d{4}-\d{2}-\d{2}$/.test(slotDate);
    const timeOk = /^([01]\d|2[0-3]):[0-5]\d$/.test(slotTime);
    const at = new Date(`${slotDate}T${slotTime}:00`);
    const actualDate = !isNaN(at.getTime()) ? `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}` : '';
    if (!selectedProperty || !dateOk || !timeOk || isNaN(at.getTime()) || actualDate !== slotDate || at <= new Date()) {
      setError('Choose one of your approved rooms and a valid future date and time.'); return;
    }
    setBusy(true); setError('');
    try {
      await ownerRequest('visit-slots/', { method: 'POST', body: JSON.stringify({ property: selectedProperty, scheduled_at: at.toISOString() }) });
      setSlotDate(''); setSlotTime(''); await load();
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not add visit time.'); }
    finally { setBusy(false); }
  }

  async function removeSlot(id: number) {
    setBusy(true);
    try { await ownerRequest(`visit-slots/${id}/`, { method: 'DELETE' }); await load(); }
    catch (caught) { Alert.alert('Could not remove time', caught instanceof Error ? caught.message : 'Try again.'); }
    finally { setBusy(false); }
  }

  return <FeatureScreen title={owner ? 'Visit planner' : 'My visit requests'}>
    <Text style={ui.muted}>{owner ? 'Publish times students can request. A request holds that time until you accept or reject it.' : 'Your visit time is requested from the owner’s available slots. Wait for acceptance before travelling.'}</Text>
    {loading && <ActivityIndicator />}
    {!!error && <><Text style={ui.error}>{error}</Text><Button title={owner ? 'Retry' : 'Student sign in'} onPress={() => owner ? void load() : router.push('/login')} /></>}

    {!!nextVisit && <View style={[ui.card, { borderWidth: 1, borderColor: '#E6C9BC' }]}>
      <Text style={ui.heading}>Upcoming visit reminder</Text>
      <Text style={ui.muted}>{nextVisit.property_title} · {new Date(nextVisit.scheduled_at).toLocaleString()}</Text>
      <Text style={ui.muted}>{nextVisit.status === 'accepted' ? 'Confirmed by the owner.' : 'Waiting for owner confirmation.'}</Text>
    </View>}

    {owner && <View style={ui.card}>
      <Text style={ui.heading}>Publish a visit time</Text>
      {properties.filter(room => room.moderation_status === 'approved' && room.is_available).map(room => <Pressable key={room.id} onPress={() => setSelectedProperty(room.id)} style={{ paddingVertical: 10, borderBottomWidth: 1, borderColor: '#EEF0EC' }} accessibilityRole="button" accessibilityState={{ selected: selectedProperty === room.id }}>
        <Text style={{ color: selectedProperty === room.id ? '#A35131' : '#263532', fontWeight: '700' }}>{selectedProperty === room.id ? '● ' : '○ '}{room.title}</Text>
      </Pressable>)}
      {!properties.some(room => room.moderation_status === 'approved' && room.is_available) && <Text style={ui.muted}>Add an approved, available room before publishing visit times.</Text>}
      <Field label="Date (YYYY-MM-DD, local time)" placeholder="2027-01-15" value={slotDate} onChangeText={setSlotDate} maxLength={10} />
      <Field label="Time (24-hour local time)" placeholder="15:30" value={slotTime} onChangeText={setSlotTime} maxLength={5} />
      <Button title={busy ? 'Saving…' : 'Publish visit time'} disabled={busy || !selectedProperty} onPress={() => void addSlot()} />
      <Text style={[ui.heading, { marginTop: 18 }]}>Your open times</Text>
      {!slots.length && <Text style={ui.muted}>No open visit times.</Text>}
      {slots.filter(slot => slot.is_available).map(slot => <View key={slot.id} style={{ marginTop: 10 }}>
        <Text style={ui.muted}>{slot.property_title} · {new Date(slot.scheduled_at).toLocaleString()}</Text>
        <Button title="Remove time" disabled={busy} onPress={() => void removeSlot(slot.id)} />
      </View>)}
    </View>}

    {owner && <Field label="Reply to send with your next response (optional)" value={reply} onChangeText={setReply} maxLength={500} />}
    {!loading && !error && visits.length === 0 && <Text style={ui.muted}>No visit requests yet.</Text>}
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
