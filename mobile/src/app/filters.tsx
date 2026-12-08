import { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { Text, Switch, View, Pressable } from 'react-native';
import { FeatureScreen, Field, Button, ui } from '../components/feature-ui';
import { emptyFilters, loadFilters, saveFilters, type Filters } from '../services/filters';

export default function FilterScreen() {
    const router = useRouter(); const [values, setValues] = useState<Filters>({ ...emptyFilters }); const [error, setError] = useState('');
    useEffect(() => { loadFilters().then(setValues); }, []);
    const change = (key: keyof Filters, value: string | boolean) => setValues(current => ({ ...current, [key]: value }));
    async function apply() {
        for (const key of ['min_price', 'max_price', 'max_college_distance'] as const) {
            const value = values[key].trim();
            if (value && (!Number.isFinite(Number(value)) || Number(value) < 0)) { setError('Prices and distances must be non-negative numbers.'); return; }
        }
        if (values.min_price && values.max_price && Number(values.min_price) > Number(values.max_price)) { setError('Maximum rent must be at least the minimum rent.'); return; }
        try { await saveFilters(values); router.back(); } catch { setError('Could not save filters. Try again.'); }
    }
    return <FeatureScreen title="Find a better match"><Field label="City or area" placeholder="e.g. Jagatpura or Indore" value={values.location} onChangeText={value => change('location', value)} />
        <Text style={ui.muted}>Matches the city or area in the listing address.</Text><Field label="Minimum monthly rent (₹)" value={values.min_price} onChangeText={value => change('min_price', value)} keyboardType="decimal-pad" />
        <Field label="Maximum monthly rent (₹)" value={values.max_price} onChangeText={value => change('max_price', value)} keyboardType="decimal-pad" />
        <Field label="College name" value={values.college} onChangeText={value => change('college', value)} />
        <Field label="Maximum distance to college (km)" value={values.max_college_distance} onChangeText={value => change('max_college_distance', value)} keyboardType="decimal-pad" />
        <Text style={ui.muted}>College distance is supplied by the owner. Listings without this information are excluded when a distance filter is applied.</Text>
        <View style={ui.card}><Text style={ui.label}>Furnished only</Text><Switch accessibilityLabel="Furnished only" value={values.furnished} onValueChange={value => change('furnished', value)} /><Text style={ui.label}>Meals included</Text><Switch accessibilityLabel="Meals included filter" value={values.meals_included} onValueChange={value => change('meals_included', value)} /></View>
        <Text style={ui.label}>Sharing</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{['', 'single', 'double', 'triple', 'shared'].map(value => <Pressable key={value} onPress={() => change('sharing', value)} style={[ui.card, values.sharing === value && { borderWidth: 2, borderColor: '#A35131' }]}><Text>{value || 'Any'}</Text></Pressable>)}</View>
        {!!error && <Text style={ui.error}>{error}</Text>}<Button title="Apply filters" onPress={() => void apply()} /><Button title="Reset all filters" onPress={() => { setValues({ ...emptyFilters }); setError(''); }} />
    </FeatureScreen>;
}
