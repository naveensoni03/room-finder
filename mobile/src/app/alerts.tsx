import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { ActivityIndicator, Alert, Pressable, Text, View } from 'react-native';
import { FeatureScreen, Button, ui } from '../components/feature-ui';
import { studentRequest } from '../services/student-api';

type SavedSearch = { id: number; name: string; filters: Record<string, string | boolean>; };
type AlertMatch = { search_id: number; search_name: string; room: { id: number; title: string; location: string; price: string; move_in_total: string; availability_freshness: string; }; };

export default function AlertsScreen() {
  const router = useRouter();
  const [searches, setSearches] = useState<SavedSearch[]>([]);
  const [matches, setMatches] = useState<AlertMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [saved, alerts] = await Promise.all([
        studentRequest<SavedSearch[]>('student/saved-searches/'),
        studentRequest<AlertMatch[]>('student/alerts/'),
      ]);
      setSearches(saved); setMatches(alerts);
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not load alerts.'); }
    finally { setLoading(false); }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function removeSearch(id: number) {
    setBusy(true);
    try { await studentRequest(`student/saved-searches/${id}/`, { method: 'DELETE' }); await load(); }
    catch (caught) { Alert.alert('Could not remove search', caught instanceof Error ? caught.message : 'Please try again.'); }
    finally { setBusy(false); }
  }

  return <FeatureScreen title="Saved search alerts">
    <Text style={ui.muted}>New approved listings that match your saved filters appear here. Alerts use RoomFinder listing data.</Text>
    {loading && <ActivityIndicator color="#A35131" />}
    {!!error && <><Text style={ui.error}>{error}</Text><Button title="Retry" onPress={() => void load()} /></>}
    {!loading && !error && searches.length === 0 && <View style={ui.card}><Text style={ui.heading}>No saved searches yet</Text><Text style={ui.muted}>Save a search from Explore to get matching new listings here.</Text><Button title="Explore rooms" onPress={() => router.replace('/(tabs)/search')} /></View>}

    {searches.length > 0 && <>
      <Text style={[ui.heading, { marginTop: 14 }]}>Your searches</Text>
      {searches.map(search => <View key={search.id} style={ui.card}>
        <Text style={ui.heading}>{search.name}</Text>
        <Text style={ui.muted}>{Object.entries(search.filters).map(([key, value]) => `${key.replaceAll('_', ' ')}: ${String(value)}`).join(' · ')}</Text>
        <Button title={busy ? 'Please wait…' : 'Remove search'} disabled={busy} onPress={() => void removeSearch(search.id)} />
      </View>)}
    </>}

    <Text style={[ui.heading, { marginTop: 16 }]}>New matching rooms</Text>
    {!loading && !error && matches.length === 0 && <Text style={ui.muted}>No new matches yet.</Text>}
    {matches.map((match, index) => <Pressable key={`${match.search_id}-${match.room.id}-${index}`} style={ui.card} onPress={() => router.push(`/room/${match.room.id}`)} accessibilityRole="button">
      <Text style={ui.muted}>Matched: {match.search_name}</Text>
      <Text style={ui.heading}>{match.room.title}</Text>
      <Text style={ui.muted}>{match.room.location}</Text>
      <Text style={ui.heading}>₹{Number(match.room.price).toLocaleString('en-IN')} / month</Text>
      <Text style={ui.muted}>Estimated move-in total ₹{Number(match.room.move_in_total).toLocaleString('en-IN')}</Text>
    </Pressable>)}
  </FeatureScreen>;
}
