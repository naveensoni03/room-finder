import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet,
  Text, TextInput, View,
} from 'react-native';
import { RoomPhoto } from '../components/room-photo';
import {
  clearOwnerSession, deleteOwnerListing, ownerListings, ownerLogin, ownerLogout,
  ownerMe, ownerRegister, updateOwnerListing,
  type OwnerAccount, type OwnerListing,
} from '../services/owner-api';

export default function OwnerDashboard() {
  const router = useRouter();
  const [account, setAccount] = useState<OwnerAccount | null>(null);
  const [listings, setListings] = useState<OwnerListing[]>([]);
  const [checking, setChecking] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setChecking(true);
    try {
      const user = await ownerMe();
      const rooms = await ownerListings();
      setAccount(user);
      setListings(rooms);
      setError('');
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Could not load owner account.';
      if (message.includes('sign-in required') || message.includes('(401)') || message.includes('(403)')) {
        await clearOwnerSession();
        setAccount(null);
        setListings([]);
        setError('');
      } else {
        setError(message);
      }
    } finally {
      setChecking(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  async function submit() {
    if (!/^\d{10}$/.test(phone.replace(/\D/g, '')) && !/^91\d{10}$/.test(phone.replace(/\D/g, ''))) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }
    if (mode === 'register' && !name.trim()) {
      setError('Enter your name.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const user = mode === 'register'
        ? await ownerRegister(name.trim(), phone, password)
        : await ownerLogin(phone, password);
      setAccount(user);
      setListings(await ownerListings());
      setPassword('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Sign-in failed. Please retry.');
    } finally {
      setSubmitting(false);
    }
  }

  async function logout() {
    try {
      await ownerLogout();
    } catch {
      // Local session is cleared even when the server is temporarily unreachable.
    } finally {
      setAccount(null);
      setListings([]);
      setMode('login');
      setPassword('');
      setError('');
    }
  }

  async function toggleAvailability(room: OwnerListing) {
    try {
      const updated = await updateOwnerListing(room.id, { is_available: !room.is_available });
      setListings(current => current.map(item => item.id === room.id ? updated : item));
      setError('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not update availability.');
    }
  }

  async function confirmAvailability(room: OwnerListing) {
    try {
      const updated = await updateOwnerListing(room.id, { is_available: room.is_available });
      setListings(current => current.map(item => item.id === room.id ? updated : item));
      setError('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not confirm availability.');
    }
  }

  function confirmDelete(room: OwnerListing) {
    const remove = async () => {
      try {
        await deleteOwnerListing(room.id);
        setListings(current => current.filter(item => item.id !== room.id));
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : 'Could not delete listing.');
      }
    };
    if (Platform.OS === 'web') {
      if (window.confirm(`Delete ${room.title}? This cannot be undone.`)) remove();
    } else {
      Alert.alert('Delete listing?', `${room.title} will be removed.`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: remove },
      ]);
    }
  }

  const available = listings.filter(room => room.is_available).length;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.topRow}>
        <Pressable onPress={() => router.replace('/(tabs)')} style={styles.backButton} accessibilityLabel="Back to rooms">
          <Ionicons name="arrow-back" size={22} color="#1D2A2A" />
        </Pressable>
        <Text style={styles.brand}>ROOMFINDER HOST</Text>
        <View style={styles.backButton} />
      </View>

      {checking ? <View style={styles.loading}><ActivityIndicator color="#A35131" size="large" /><Text>Loading owner space...</Text></View>
        : account ? <>
          <View style={styles.hero}>
            <Text style={styles.eyebrow}>OWNER DASHBOARD</Text>
            <Text style={styles.heroTitle}>Hello, {account.name}</Text>
            <Text style={styles.heroSub}>{account.phone} · Mobile verification pending</Text>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.stat}><Text style={styles.statNumber}>{listings.length}</Text><Text style={styles.statLabel}>Your listings</Text></View>
            <View style={styles.stat}><Text style={styles.statNumber}>{available}</Text><Text style={styles.statLabel}>Available</Text></View>
            <View style={styles.stat}><Text style={styles.statNumber}>{listings.length - available}</Text><Text style={styles.statLabel}>Unavailable</Text></View>
          </View>

          <Pressable style={styles.primaryButton} onPress={() => router.push('/owner/listing')} accessibilityRole="button">
            <Ionicons name="add-circle-outline" size={21} color="#fff" />
            <Text style={styles.primaryText}>Add a room or PG</Text>
          </Pressable>

          <View style={styles.sectionRow}><Text style={styles.sectionTitle}>Your rooms</Text><Pressable onPress={refresh}><Text style={styles.link}>Refresh</Text></Pressable></View>
          <View style={styles.actions}>
            <Pressable onPress={() => router.push('/owner/commissions' as never)}><Text style={styles.link}>Commission terms & deals</Text></Pressable>
            <Pressable onPress={() => router.push({ pathname: '/visits', params: { role: 'owner' } })}><Text style={styles.link}>Visit requests</Text></Pressable>
            <Pressable onPress={() => router.push('/owner/verification')}><Text style={styles.link}>Owner verification</Text></Pressable>
          </View>
          {!!error && <Text style={styles.error}>{error}</Text>}
          {listings.length === 0 && <View style={styles.empty}>
            <Ionicons name="home-outline" size={38} color="#A35131" />
            <Text style={styles.emptyTitle}>No rooms added yet</Text>
            <Text style={styles.muted}>Add your first listing. Older demo rooms are not assigned to an owner account.</Text>
          </View>}
          {listings.map(room => <View style={styles.roomCard} key={room.id}>
            <RoomPhoto url={room.image_url} style={styles.roomPhoto} />
            <View style={styles.roomBody}>
              <View style={styles.roomHeading}><Text style={styles.roomTitle} numberOfLines={1}>{room.title}</Text><Text style={styles.price}>₹{Number(room.price).toLocaleString('en-IN')}/mo</Text></View>
              <Text style={styles.muted}>{room.location} · {room.category_name}</Text>
              <Text style={styles.muted}>Admin review: {room.moderation_status}</Text>
              <Text style={styles.muted}>Availability last confirmed: {room.availability_updated_at ? new Date(room.availability_updated_at).toLocaleDateString() : 'Not recorded'}</Text>
              {!!room.missing_details.length && <Text style={styles.muted}>Missing listing details: {room.missing_details.map(item => item.replaceAll('_', ' ')).join(', ')}</Text>}
              {!!room.moderation_note && <Text style={styles.muted}>{room.moderation_note}</Text>}
              <Text style={[styles.status, room.is_available ? styles.statusLive : styles.statusOff]}>{room.is_available ? 'Available' : 'Unavailable'}</Text>
              <View style={styles.actions}>
                <Pressable onPress={() => router.push({ pathname: '/owner/listing', params: { id: String(room.id) } })} style={styles.action}><Ionicons name="create-outline" size={18} color="#A35131" /><Text style={styles.actionText}>Edit</Text></Pressable>
                <Pressable onPress={() => toggleAvailability(room)} style={styles.action}><Ionicons name="swap-horizontal-outline" size={18} color="#A35131" /><Text style={styles.actionText}>{room.is_available ? 'Mark full' : 'Make available'}</Text></Pressable>
                <Pressable onPress={() => confirmAvailability(room)} style={styles.action}><Ionicons name="refresh-outline" size={18} color="#A35131" /><Text style={styles.actionText}>Confirm status</Text></Pressable>
                <Pressable onPress={() => confirmDelete(room)} style={styles.action}><Ionicons name="trash-outline" size={18} color="#A33E36" /><Text style={[styles.actionText, { color: '#A33E36' }]}>Delete</Text></Pressable>
              </View>
            </View>
          </View>)}
          <Pressable style={styles.logout} onPress={logout} accessibilityRole="button"><Ionicons name="log-out-outline" size={19} color="#A33E36" /><Text style={styles.logoutText}>Log out of owner account</Text></Pressable>
        </> : <>
          <View style={styles.hero}>
            <Text style={styles.eyebrow}>FOR ROOM OWNERS</Text>
            <Text style={styles.heroTitle}>Manage your rooms in one place</Text>
            <Text style={styles.heroSub}>Add listings, update rent and availability, and keep photos current.</Text>
          </View>
          <View style={styles.formCard}>
            <Text style={styles.sectionTitle}>{mode === 'register' ? 'Create owner account' : 'Owner sign in'}</Text>
            <Text style={styles.muted}>SMS verification is not available yet. Sign in with your password.</Text>
            {mode === 'register' && <><Text style={styles.label}>Your name</Text><TextInput style={styles.input} placeholder="Owner name" value={name} onChangeText={setName} autoCapitalize="words" /></>}
            <Text style={styles.label}>Mobile number</Text><TextInput style={styles.input} placeholder="10-digit mobile number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />
            <Text style={styles.label}>Password</Text><TextInput style={styles.input} placeholder="At least 8 characters" value={password} onChangeText={setPassword} secureTextEntry autoComplete={mode === 'register' ? 'new-password' : 'current-password'} />
            {!!error && <Text style={styles.error}>{error}</Text>}
            <Pressable style={[styles.primaryButton, submitting && styles.disabled]} onPress={submit} disabled={submitting} accessibilityRole="button">
              {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>{mode === 'register' ? 'Create account' : 'Sign in'}</Text>}
            </Pressable>
            <Pressable onPress={() => { setMode(mode === 'register' ? 'login' : 'register'); setError(''); }}><Text style={styles.switchText}>{mode === 'register' ? 'Already registered? Sign in' : 'New owner? Create an account'}</Text></Pressable>
          </View>
        </>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F7F7F4' },
  content: { paddingHorizontal: 18, paddingBottom: 72, maxWidth: 760, width: '100%', alignSelf: 'center' },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 24, paddingBottom: 20 },
  backButton: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  brand: { fontSize: 12, fontWeight: '900', letterSpacing: 2, color: '#A35131' },
  loading: { minHeight: 260, alignItems: 'center', justifyContent: 'center', gap: 12 },
  hero: { backgroundColor: '#E7E9DF', borderRadius: 24, padding: 24, marginBottom: 18 },
  eyebrow: { color: '#A35131', letterSpacing: 1.7, fontSize: 11, fontWeight: '900', marginBottom: 9 },
  heroTitle: { fontSize: 27, fontWeight: '900', color: '#1D2A2A', lineHeight: 34 },
  heroSub: { color: '#53605B', lineHeight: 21, marginTop: 8 },
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 18 },
  stat: { flex: 1, backgroundColor: '#fff', borderRadius: 18, padding: 15 },
  statNumber: { fontSize: 24, fontWeight: '900', color: '#1D2A2A' },
  statLabel: { fontSize: 11, color: '#6D7571', marginTop: 4 },
  primaryButton: { backgroundColor: '#A35131', borderRadius: 16, minHeight: 52, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 9, marginTop: 10 },
  primaryText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  disabled: { opacity: 0.6 },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 28, marginBottom: 12 },
  sectionTitle: { fontSize: 20, fontWeight: '900', color: '#1D2A2A' },
  link: { color: '#A35131', fontWeight: '800' },
  formCard: { backgroundColor: '#fff', borderRadius: 22, padding: 20, gap: 6 },
  label: { color: '#263532', fontWeight: '700', marginTop: 14, marginBottom: 3 },
  input: { backgroundColor: '#F7F7F4', borderRadius: 12, borderWidth: 1, borderColor: '#E0E3DC', paddingHorizontal: 14, minHeight: 49, color: '#1D2A2A' },
  muted: { color: '#6B7772', lineHeight: 20 },
  error: { backgroundColor: '#FFF0ED', color: '#A33E36', padding: 12, borderRadius: 10, marginTop: 10 },
  switchText: { color: '#A35131', fontWeight: '800', textAlign: 'center', marginTop: 18, marginBottom: 5 },
  empty: { alignItems: 'center', backgroundColor: '#fff', borderRadius: 20, padding: 26, gap: 8 },
  emptyTitle: { color: '#1D2A2A', fontWeight: '900', fontSize: 18 },
  roomCard: { backgroundColor: '#fff', borderRadius: 20, overflow: 'hidden', marginBottom: 15, borderWidth: 1, borderColor: '#EDEDE8' },
  roomPhoto: { width: '100%', height: 156 },
  roomBody: { padding: 16, gap: 7 },
  roomHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8 },
  roomTitle: { flex: 1, fontSize: 17, fontWeight: '900', color: '#1D2A2A' },
  price: { color: '#A35131', fontWeight: '900' },
  status: { alignSelf: 'flex-start', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 10, fontSize: 11, fontWeight: '800' },
  statusLive: { color: '#26744C', backgroundColor: '#E8F6ED' },
  statusOff: { color: '#97532D', backgroundColor: '#FFF1E8' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 8 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 5 },
  actionText: { color: '#A35131', fontSize: 12, fontWeight: '800' },
  logout: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 20, padding: 14 },
  logoutText: { color: '#A33E36', fontWeight: '800' },
});
