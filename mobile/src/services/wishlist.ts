import AsyncStorage from '@react-native-async-storage/async-storage';
const key = 'roomfinder.wishlist';
let pending = Promise.resolve();
export async function getSavedIds(): Promise<string[]> {
    const value = await AsyncStorage.getItem(key);
    if (!value) return [];
    const ids = JSON.parse(value);
    return Array.isArray(ids) ? ids.map(String) : [];
}
export function setSaved(id: string, saved: boolean): Promise<void> {
    const operation = pending.then(async () => {
        const ids = new Set(await getSavedIds());
        if (saved) ids.add(id);
        else ids.delete(id);
        await AsyncStorage.setItem(key, JSON.stringify([...ids]));
    });
    pending = operation.catch(() => {});
    return operation;
}
