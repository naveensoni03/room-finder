import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, Text,
  TextInput, View,
} from 'react-native';
import { RoomPhoto } from '../../components/room-photo';
import { API_BASE_URL } from '../../services/api';
import { createOwnerListing, ownerListing, updateOwnerListing, type ListingInput } from '../../services/owner-api';

type Choice = { id: number; name: string };

export default function OwnerListingForm() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const listingId = id ? Number(id) : null;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [categories, setCategories] = useState<Choice[]>([]);
  const [amenities, setAmenities] = useState<Choice[]>([]);
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [price, setPrice] = useState('');
  const [deposit, setDeposit] = useState('0');
  const [category, setCategory] = useState<number | null>(null);
  const [imageUrl, setImageUrl] = useState('');
  const [photoUrls, setPhotoUrls] = useState('');
  const [description, setDescription] = useState('');
  const [rules, setRules] = useState('');
  const [selectedAmenities, setSelectedAmenities] = useState<number[]>([]);
  const [available, setAvailable] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [categoryResponse, amenityResponse, room] = await Promise.all([
          fetch(`${API_BASE_URL}/categories/`),
          fetch(`${API_BASE_URL}/amenities/`),
          listingId ? ownerListing(listingId) : Promise.resolve(null),
        ]);
        if (!categoryResponse.ok || !amenityResponse.ok) throw new Error('Could not load listing options.');
        const [categoryData, amenityData] = await Promise.all([categoryResponse.json(), amenityResponse.json()]);
        if (!active) return;
        const categoryList = Array.isArray(categoryData) ? categoryData : categoryData.results ?? [];
        setCategories(categoryList);
        setAmenities(Array.isArray(amenityData) ? amenityData : amenityData.results ?? []);
        if (room) {
          setTitle(room.title);
          setLocation(room.location);
          setPrice(String(room.price));
          setDeposit(String(room.deposit));
          setCategory(room.category);
          setImageUrl(room.image_url || '');
          setPhotoUrls(room.photos.map(photo => photo.image_url).join('\n'));
          setDescription(room.description);
          setRules(room.rules || '');
          setSelectedAmenities(room.amenities.map(item => item.id));
          setAvailable(room.is_available);
        } else {
          setCategory(categoryList[0]?.id ?? null);
        }
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : 'Could not load listing.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [listingId]);

  function toggleAmenity(id: number) {
    setSelectedAmenities(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
  }

  async function save() {
    const photos = photoUrls.split(/[\n,]+/).map(url => url.trim()).filter(Boolean);
    if (!title.trim() || !location.trim() || !description.trim() || !category) {
      setError('Add a title, location, room type and description.');
      return;
    }
    if (!Number.isFinite(Number(price)) || Number(price) <= 0 || !Number.isFinite(Number(deposit)) || Number(deposit) < 0) {
      setError('Enter a valid monthly rent and deposit.');
      return;
    }
    if (photos.length > 5 || [imageUrl.trim(), ...photos].filter(Boolean).some(url => !/^https?:\/\/\S+$/i.test(url))) {
      setError('Use valid image links starting with https:// (up to 5 additional photos).');
      return;
    }
    const input: ListingInput = {
      title: title.trim(), location: location.trim(), price: price.trim(),
      deposit: deposit.trim(), category, image_url: imageUrl.trim(),
      photo_urls: photos, description: description.trim(), rules: rules.trim(),
      is_available: available, amenity_ids: selectedAmenities,
    };
    setSaving(true);
    setError('');
    try {
      if (listingId) await updateOwnerListing(listingId, input);
      else await createOwnerListing(input);
      router.replace('/owner');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save listing.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Pressable style={styles.back} onPress={() => router.replace('/owner')} accessibilityLabel="Back to owner dashboard"><Ionicons name="arrow-back" size={23} color="#263532" /><Text style={styles.backText}>Owner dashboard</Text></Pressable>
      <Text style={styles.title}>{listingId ? 'Edit your listing' : 'Add your room'}</Text>
      <Text style={styles.subtitle}>Keep the details clear so students know what to expect.</Text>
      {loading ? <View style={styles.loading}><ActivityIndicator color="#A35131" size="large" /></View> : <>
        {!!error && <Text style={styles.error}>{error}</Text>}
        <View style={styles.card}>
          <Text style={styles.section}>Basics</Text>
          <Text style={styles.label}>Listing title *</Text><TextInput style={styles.input} placeholder="e.g. Sunny boys PG near campus" value={title} onChangeText={setTitle} />
          <Text style={styles.label}>Location *</Text><TextInput style={styles.input} placeholder="Area, city" value={location} onChangeText={setLocation} />
          <Text style={styles.label}>Room type *</Text>
          <View style={styles.chips}>{categories.map(item => <Pressable key={item.id} style={[styles.chip, category === item.id && styles.chipActive]} onPress={() => setCategory(item.id)}><Text style={[styles.chipText, category === item.id && styles.chipTextActive]}>{item.name}</Text></Pressable>)}</View>
          <View style={styles.twoColumns}>
            <View style={styles.half}><Text style={styles.label}>Monthly rent (₹) *</Text><TextInput style={styles.input} value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholder="5000" /></View>
            <View style={styles.half}><Text style={styles.label}>Deposit (₹)</Text><TextInput style={styles.input} value={deposit} onChangeText={setDeposit} keyboardType="decimal-pad" placeholder="0" /></View>
          </View>
          <Text style={styles.label}>Description *</Text><TextInput style={[styles.input, styles.multiline]} multiline textAlignVertical="top" value={description} onChangeText={setDescription} placeholder="Room size, nearby college, food and other details" />
          <Text style={styles.label}>House rules</Text><TextInput style={[styles.input, styles.multiline]} multiline textAlignVertical="top" value={rules} onChangeText={setRules} placeholder="Check-in time, guests, smoking policy..." />
        </View>

        <View style={styles.card}>
          <Text style={styles.section}>Photos and facilities</Text>
          <Text style={styles.hint}>Paste direct public image links. Device photo upload is not set up yet.</Text>
          <Text style={styles.label}>Cover photo link</Text><TextInput style={styles.input} value={imageUrl} onChangeText={setImageUrl} placeholder="https://example.com/room.jpg" autoCapitalize="none" />
          {!!imageUrl.trim() && <RoomPhoto url={imageUrl.trim()} style={styles.preview} />}
          <Text style={styles.label}>More photo links (one per line, up to 5)</Text><TextInput style={[styles.input, styles.multiline]} multiline textAlignVertical="top" value={photoUrls} onChangeText={setPhotoUrls} placeholder="https://example.com/kitchen.jpg" autoCapitalize="none" />
          <Text style={styles.label}>Facilities</Text><View style={styles.chips}>{amenities.map(item => <Pressable key={item.id} style={[styles.chip, selectedAmenities.includes(item.id) && styles.chipActive]} onPress={() => toggleAmenity(item.id)}><Text style={[styles.chipText, selectedAmenities.includes(item.id) && styles.chipTextActive]}>{item.name}</Text></Pressable>)}</View>
        </View>

        <View style={styles.card}>
          <View style={styles.availability}><View><Text style={styles.section}>Available for students</Text><Text style={styles.hint}>Turn off when the room is full.</Text></View><Switch value={available} onValueChange={setAvailable} trackColor={{ true: '#A35131' }} /></View>
        </View>
        <Pressable style={[styles.saveButton, saving && styles.disabled]} onPress={save} disabled={saving} accessibilityRole="button">{saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>{listingId ? 'Save changes' : 'Publish listing'}</Text>}</Pressable>
      </>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F7F7F4' },
  content: { maxWidth: 760, width: '100%', alignSelf: 'center', paddingHorizontal: 18, paddingBottom: 65 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 24 },
  backText: { color: '#263532', fontWeight: '700' },
  title: { fontSize: 29, fontWeight: '900', color: '#1D2A2A' },
  subtitle: { color: '#6B7772', marginTop: 5, marginBottom: 16 },
  loading: { minHeight: 240, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: '#fff', borderRadius: 20, padding: 18, marginBottom: 14 },
  section: { fontSize: 18, fontWeight: '900', color: '#1D2A2A' },
  label: { fontWeight: '700', color: '#354440', marginTop: 18, marginBottom: 7 },
  hint: { color: '#78817C', marginTop: 5, lineHeight: 19 },
  input: { borderWidth: 1, borderColor: '#E0E3DC', backgroundColor: '#FAFAF7', minHeight: 48, borderRadius: 12, paddingHorizontal: 12, color: '#1D2A2A' },
  multiline: { minHeight: 90, paddingTop: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 5 },
  chip: { borderRadius: 16, paddingHorizontal: 12, paddingVertical: 9, borderWidth: 1, borderColor: '#D8DDD4' },
  chipActive: { backgroundColor: '#A35131', borderColor: '#A35131' },
  chipText: { fontSize: 12, fontWeight: '800', color: '#53605B' },
  chipTextActive: { color: '#fff' },
  twoColumns: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  preview: { width: '100%', height: 170, borderRadius: 12, marginTop: 10 },
  availability: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  saveButton: { backgroundColor: '#A35131', minHeight: 54, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  saveText: { color: '#fff', fontWeight: '900', fontSize: 15 },
  disabled: { opacity: 0.6 },
  error: { color: '#A33E36', backgroundColor: '#FFF0ED', padding: 12, borderRadius: 12, marginBottom: 12 },
});
