import { useCallback, useState } from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { FeatureScreen, Button, ui } from '../components/feature-ui';
import { API_BASE_URL } from '../services/api';
import { studentRequest } from '../services/student-api';

type Slot = { id: number; property: number; scheduled_at: string; };

export default function RequestVisit() {
  const { property } = useLocalSearchParams<{ property: string }>();
  const router = useRouter();
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await fetch(`${API_BASE_URL}/properties/${encodeURIComponent(property)}/visit-slots/`);
      const data = await response.json().catch(() => []);
      if (!response.ok) throw new Error(data.error || 'Visit times could not load.');
      setSlots(Array.isArray(data) ? data : []);
      setSelected(null);
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Visit times could not load.'); }
    finally { setLoading(false); }
  }, [property]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function submit() {
    if (!selected) { setError('Choose an available visit time first.'); return; }
    setBusy(true); setError('');
    try {
      await studentRequest('student/visits/', { method: 'POST', body: JSON.stringify({ property: Number(property), slot_id: selected, message }) });
      router.replace('/visits');
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not send request. Sign in and try again.'); }
    finally { setBusy(false); }
  }

  return <FeatureScreen title="Plan a room visit">
    <Text style={ui.muted}>Choose a time published by the owner. The request is not confirmed until the owner accepts it.</Text>
    {loading && <ActivityIndicator color="#A35131" />}
    {!!error && <Text style={ui.error}>{error}</Text>}
    {!loading && !error && slots.length === 0 && <View style={ui.card}><Text style={ui.heading}>No visit times posted</Text><Text style={ui.muted}>The owner has not added an available visit slot yet. Check back later.</Text></View>}
    {slots.map(slot => <Pressable key={slot.id} onPress={() => setSelected(slot.id)} style={[ui.card, selected === slot.id && { borderColor: '#A35131', borderWidth: 2 }]} accessibilityRole="button" accessibilityState={{ selected: selected === slot.id }}>
      <Text style={ui.heading}>{new Date(slot.scheduled_at).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</Text>
      <Text style={ui.muted}>{new Date(slot.scheduled_at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</Text>
    </Pressable>)}
    {!!slots.length && <>
      <Text style={ui.label}>Message for the owner (optional)</Text>
      <TextInput accessibilityLabel="Message for the owner" style={[ui.input, { minHeight: 90, textAlignVertical: 'top' }]} multiline value={message} onChangeText={setMessage} maxLength={500} placeholder="Tell the owner what you want to check during the visit" />
      <Button title={busy ? 'Sending request…' : 'Request this visit time'} disabled={busy} onPress={() => void submit()} />
    </>}
    {!loading && !!error && <Button title="Try again" onPress={() => void load()} />}
  </FeatureScreen>;
}
