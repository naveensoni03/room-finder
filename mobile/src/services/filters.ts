import AsyncStorage from '@react-native-async-storage/async-storage';
export type Filters = { location: string; min_price: string; max_price: string; college: string; max_college_distance: string; furnished: boolean; meals_included: boolean; sharing: string };
export const emptyFilters: Filters = { location: '', min_price: '', max_price: '', college: '', max_college_distance: '', furnished: false, meals_included: false, sharing: '' };
const key = 'roomfinder.search.filters';
export async function loadFilters(): Promise<Filters> {
    try { return { ...emptyFilters, ...JSON.parse(await AsyncStorage.getItem(key) || '{}') }; } catch { return { ...emptyFilters }; }
}
export const saveFilters = (filters: Filters) => AsyncStorage.setItem(key, JSON.stringify(filters));
export function filterQuery(filters: Filters) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
        if (key === 'location') continue;
        if (value === true) params.set(key, 'true'); else if (typeof value === 'string' && value.trim()) params.set(key, value.trim());
    }
    return params.toString();
}

export function matchesLocation(location: string | null | undefined, filter: string): boolean {
    const query = filter.trim().toLocaleLowerCase();
    return !query || (location ?? '').toLocaleLowerCase().includes(query);
}
