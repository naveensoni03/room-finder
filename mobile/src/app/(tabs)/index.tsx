import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Animated, FlatList, ImageBackground, Pressable, RefreshControl,
  ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions,
} from 'react-native';
import { RoomPhoto, roomFallback } from '../../components/room-photo';
import { fetchCategories, fetchProperties } from '../../services/api';

type Property = {
  id: number;
  title: string;
  location: string;
  price: number;
  image_url?: string | null;
  category: number;
  category_name?: string;
  is_available: boolean;
  availability_freshness?: string;
  availability_updated_at?: string | null;
  source_url?: string;
};

type Category = { id: number; name: string };

async function fetchHomeData() {
  const [rooms, types] = await Promise.all([fetchProperties(), fetchCategories()]);
  return {
    rooms: Array.isArray(rooms) ? rooms : rooms?.results ?? [],
    categories: Array.isArray(types) ? types : types?.results ?? [],
  };
}

function RoomCard({ room, index }: { room: Property; index: number }) {
  const router = useRouter();
  const [entrance] = useState(() => new Animated.Value(0));
  const [pressScale] = useState(() => new Animated.Value(1));

  useEffect(() => {
    Animated.timing(entrance, {
      toValue: 1,
      duration: 340,
      delay: Math.min(index * 55, 275),
      useNativeDriver: true,
    }).start();
  }, [entrance, index]);

  function animatePress(toValue: number) {
    Animated.spring(pressScale, {
      toValue,
      speed: 24,
      bounciness: 5,
      useNativeDriver: true,
    }).start();
  }

  return (
    <Animated.View style={[styles.card, {
      opacity: entrance,
      transform: [
        { translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [22, 0] }) },
        { scale: pressScale },
      ],
    }]}>
      <Pressable
        onPress={() => router.push({ pathname: '/room/[id]', params: { id: String(room.id) } })}
        onPressIn={() => animatePress(0.97)}
        onPressOut={() => animatePress(1)}
        style={styles.cardPress}
        accessibilityRole="button"
        accessibilityLabel={`View ${room.title}, ₹${Number(room.price).toLocaleString('en-IN')} per month`}
      >
        <View style={styles.cardImageWrap}>
          <RoomPhoto url={room.image_url} style={styles.roomImage} />
          <View style={[styles.availability, !room.is_available && styles.unavailable]}>
            <View style={[styles.availabilityDot, !room.is_available && styles.unavailableDot]} />
            <Text style={[styles.availabilityText, (!room.is_available || room.availability_freshness !== 'fresh') && styles.unavailableText]}>{!room.is_available ? 'Occupied' : room.availability_freshness === 'fresh' ? 'Recently confirmed' : 'Confirm availability'}</Text>
          </View>
        </View>
        <View style={styles.cardBody}>
          <Text style={styles.roomTitle} numberOfLines={2}>{room.title}</Text>
          <View style={styles.roomLocationRow}>
            <Ionicons name="location-outline" size={13} color="#806C61" />
            <Text style={styles.roomLocation} numberOfLines={1}>{room.location}</Text>
          </View>
          <View style={styles.cardDivider} />
          <View style={styles.cardFooter}>
            <Text style={styles.roomPrice}>₹{Number(room.price).toLocaleString('en-IN')}<Text style={styles.month}> /mo</Text></Text>
            <Ionicons name="arrow-forward-circle" size={24} color="#A35131" />
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const listRef = useRef<FlatList<Property>>(null);
  const { width } = useWindowDimensions();
  const columns = width >= 640 ? 3 : width >= 430 ? 2 : 1;
  const [properties, setProperties] = useState<Property[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<number | null>(null);
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sortByPrice, setSortByPrice] = useState(false);

  const load = useCallback(async () => {
    try {
      const { rooms, categories } = await fetchHomeData();
      setProperties(rooms);
      setCategories(categories);
      setLoadError('');
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Rooms could not load. Please retry.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    let active = true;
    fetchHomeData().then(({ rooms, categories }) => {
      if (active) {
        setProperties(rooms);
        setCategories(categories);
        setLoadError('');
      }
    }).catch(error => {
      if (active) setLoadError(error instanceof Error ? error.message : 'Rooms could not load. Please retry.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []));

  const visibleRooms = useMemo(() => {
    const query = search.trim().toLowerCase();
    const rooms = properties.filter(room =>
      (!query || `${room.title} ${room.location} ${room.category_name ?? ''}`.toLowerCase().includes(query)) &&
      (category === null || room.category === category) &&
      (!availableOnly || (room.is_available && room.availability_freshness === 'fresh')),
    );
    return sortByPrice ? rooms.sort((a, b) => Number(a.price) - Number(b.price)) : rooms;
  }, [properties, search, category, availableOnly, sortByPrice]);

  const nearbyLocation = 'Explore rooms across cities';

  const header = (
    <>
      <ImageBackground source={roomFallback} style={styles.photoHeader} imageStyle={styles.headerImage}>
        <View style={styles.headerShade} />
        <View style={styles.locationRow}>
          <Ionicons name="location" size={23} color="#fff" />
          <View style={styles.locationCopy}>
            <Text style={styles.locationTitle}>Find your place</Text>
            <Text style={styles.locationSubtitle} numberOfLines={1}>{nearbyLocation}</Text>
          </View>
          <Pressable style={({ pressed }) => [styles.avatar, pressed && styles.pressed]} onPress={() => router.push('/(tabs)/profile')} accessibilityLabel="Open profile">
            <Ionicons name="person" size={21} color="#6F3C2E" />
          </Pressable>
        </View>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={25} color="#1B2735" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search rooms, PGs or areas"
            placeholderTextColor="#76838F"
            value={search}
            onChangeText={setSearch}
            accessibilityLabel="Search rooms"
          />
          {!!search && <Pressable onPress={() => setSearch('')} accessibilityLabel="Clear search"><Ionicons name="close-circle" size={21} color="#657180" /></Pressable>}
        </View>
      </ImageBackground>

      <ImageBackground source={require('../../../assets/images/room-hero.jpg')} style={styles.hero} imageStyle={styles.heroImage}>
        <View style={styles.heroShade} />
        <View style={styles.heroCopy}>
          <Text style={styles.heroEyebrow}>ROOMFINDER</Text>
          <Text style={styles.heroTitle}>A room that feels like home</Text>
          <Text style={styles.heroSubtitle}>Find your next place near campus</Text>
          <Pressable style={({ pressed }) => [styles.heroButton, pressed && styles.pressed]} onPress={() => { setCategory(null); setSearch(''); setAvailableOnly(false); setSortByPrice(false); listRef.current?.scrollToOffset({ offset: 610, animated: true }); }}>
            <Text style={styles.heroButtonText}>Explore rooms</Text>
            <Ionicons name="arrow-forward" size={17} color="#fff" />
          </Pressable>
        </View>
      </ImageBackground>

      <ScrollView horizontal nestedScrollEnabled removeClippedSubviews={false} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryList}>
        <Pressable style={styles.categoryItem} onPress={() => setCategory(null)}>
          <View style={styles.categoryImage}><Ionicons name="apps" size={31} color="#A35131" />{category === null && <View pointerEvents="none" style={styles.selectedCategory} />}</View>
          <Text style={styles.categoryText}>All</Text>
        </Pressable>
        {categories.map(type => {
          const photo = properties.find(room => room.category === type.id)?.image_url;
          return (
            <Pressable key={type.id} style={styles.categoryItem} onPress={() => setCategory(type.id)} accessibilityRole="button" accessibilityState={{ selected: category === type.id }}>
              <View collapsable={false} style={styles.categoryImage}>
                <RoomPhoto url={photo} style={styles.categoryPhoto} showSampleLabel={false} />
                {category === type.id && <View pointerEvents="none" style={styles.selectedCategory} />}
              </View>
              <Text style={styles.categoryText} numberOfLines={1}>{type.name}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterList}>
        <Pressable style={[styles.filterChip, availableOnly && styles.filterActive]} onPress={() => setAvailableOnly(value => !value)}>
          <Ionicons name="options-outline" size={18} color="#1A2732" />
          <Text style={styles.filterText}>Available now</Text>
        </Pressable>
        <Pressable style={[styles.filterChip, sortByPrice && styles.filterActive]} onPress={() => setSortByPrice(value => !value)}>
          <Ionicons name="pricetag-outline" size={18} color="#1A2732" />
          <Text style={styles.filterText}>Lowest rent</Text>
        </Pressable>
        <Pressable style={styles.filterChip} onPress={() => router.push('/(tabs)/saved')}>
          <Ionicons name="heart-outline" size={18} color="#1A2732" />
          <Text style={styles.filterText}>Saved rooms</Text>
        </Pressable>
      </ScrollView>
      <Text style={styles.sectionTitle}>EXPLORE ROOMS ({visibleRooms.length})</Text>
    </>
  );

  return (
    <View style={styles.screen}>
      <FlatList
        ref={listRef}
        key={columns}
        data={visibleRooms}
        numColumns={columns}
        removeClippedSubviews={false}
        keyExtractor={room => String(room.id)}
        ListHeaderComponent={header}
        ListEmptyComponent={loading
          ? <View style={styles.loading}><ActivityIndicator size="large" color="#A35131" /><Text style={styles.loadingText}>Finding rooms near you...</Text></View>
          : loadError
            ? <View style={styles.loading}><Text style={styles.empty}>{loadError}</Text><Pressable accessibilityRole="button" onPress={() => { setLoadError(''); setLoading(true); void load(); }}><Text style={styles.filterText}>Retry loading rooms</Text></Pressable></View>
          : <Text style={styles.empty}>No rooms found. Try another search or filter.</Text>}
        columnWrapperStyle={columns > 1 ? styles.gridRow : undefined}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setLoadError(''); setRefreshing(true); void load(); }} />}
        renderItem={({ item, index }) => <RoomCard room={item} index={index} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fff' },
  content: { width: '100%', maxWidth: 960, alignSelf: 'center', paddingBottom: 110 },
  photoHeader: { paddingHorizontal: 20, paddingTop: 28, paddingBottom: 26 },
  headerImage: { resizeMode: 'cover' },
  headerShade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(51,31,23,0.73)' },
  locationRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 24, gap: 8 },
  locationCopy: { flex: 1 },
  locationTitle: { color: '#fff', fontSize: 24, fontWeight: '900' },
  locationSubtitle: { color: '#EAF5FF', fontSize: 13, fontWeight: '600', marginTop: 3 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  searchBox: { backgroundColor: '#fff', minHeight: 64, borderRadius: 20, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, gap: 12 },
  searchInput: { flex: 1, fontSize: 17, color: '#182331', outlineStyle: 'none' } as any,
  hero: { height: 270, justifyContent: 'flex-end' },
  heroImage: { resizeMode: 'cover' },
  heroShade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(8,39,59,0.47)' },
  heroCopy: { padding: 24 },
  heroEyebrow: { color: '#B9F1F0', fontWeight: '900', letterSpacing: 2, fontSize: 12 },
  heroTitle: { color: '#fff', fontSize: 30, fontWeight: '900', maxWidth: 310, marginTop: 4 },
  heroSubtitle: { color: '#fff', marginTop: 5, fontSize: 14 },
  heroButton: { flexDirection: 'row', alignItems: 'center', gap: 9, alignSelf: 'flex-start', backgroundColor: '#101A22', borderRadius: 20, paddingHorizontal: 17, paddingVertical: 11, marginTop: 17 },
  heroButtonText: { color: '#fff', fontWeight: '800' },
  categoryList: { paddingHorizontal: 18, paddingVertical: 24, gap: 19 },
  categoryItem: { width: 78, alignItems: 'center', gap: 7 },
  categoryImage: { width: 72, height: 72, borderRadius: 36, overflow: 'hidden', backgroundColor: '#F9ECE4', alignItems: 'center', justifyContent: 'center' },
  selectedCategory: { ...StyleSheet.absoluteFill, borderRadius: 36, borderColor: '#D76D43', borderWidth: 3 },
  categoryPhoto: { width: 72, height: 72 },
  categoryText: { fontSize: 12, fontWeight: '800', color: '#17222C', textAlign: 'center' },
  filterList: { paddingHorizontal: 18, paddingVertical: 11, gap: 10 },
  filterChip: { borderColor: '#E1E6EA', borderWidth: 1, borderRadius: 13, paddingHorizontal: 13, paddingVertical: 11, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: '#fff' },
  filterActive: { borderColor: '#D76D43', backgroundColor: '#FFF0E9' },
  filterText: { fontSize: 13, fontWeight: '700', color: '#1A2732' },
  sectionTitle: { color: '#1B252D', fontSize: 15, fontWeight: '900', letterSpacing: 2, marginHorizontal: 20, marginTop: 20, marginBottom: 15 },
  gridRow: { paddingHorizontal: 15, gap: 12, alignItems: 'stretch' },
  card: { flex: 1, minWidth: 0, minHeight: 286, marginBottom: 18, borderRadius: 20, backgroundColor: '#fff', overflow: 'hidden', borderWidth: 1, borderColor: '#F0E8E2', elevation: 3, shadowColor: '#42362E', shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.09, shadowRadius: 11 },
  cardPress: { flex: 1, minHeight: 286 },
  cardImageWrap: { position: 'relative' },
  roomImage: { width: '100%', height: 155 },
  availability: { position: 'absolute', top: 9, left: 9, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(255,255,255,0.95)', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 12 },
  unavailable: { backgroundColor: 'rgba(39,43,48,0.85)' },
  availabilityDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#229A62' },
  unavailableDot: { backgroundColor: '#F4B46B' },
  availabilityText: { color: '#26342D', fontSize: 10, fontWeight: '800' },
  unavailableText: { color: '#fff' },
  cardBody: { flex: 1, paddingHorizontal: 11, paddingTop: 10, paddingBottom: 11 },
  roomTitle: { color: '#22201E', fontSize: 15, fontWeight: '800', minHeight: 36 },
  roomLocationRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 5 },
  roomLocation: { color: '#806C61', fontSize: 11, flex: 1 },
  cardDivider: { height: 1, backgroundColor: '#F2EBE6', marginVertical: 10 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto' },
  roomPrice: { color: '#A35131', fontSize: 15, fontWeight: '900' },
  month: { color: '#88766A', fontSize: 10, fontWeight: '500' },
  loading: { minHeight: 180, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { color: '#806C61', fontSize: 13 },
  empty: { textAlign: 'center', color: '#687683', padding: 25 },
  pressed: { opacity: 0.72, transform: [{ scale: 0.98 }] },
});
