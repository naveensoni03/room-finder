import { studentRequest, studentToken } from './student-api';
let pending = Promise.resolve();
export async function getSavedIds(): Promise<string[]> {
    if (!await studentToken()) return [];
    const saved = await studentRequest<any[]>('saved-properties/');
    return saved.map(item => String(item.property.id));
}
export function setSaved(id: string, saved: boolean): Promise<void> {
    const operation = pending.then(async () => {
        if (saved) await studentRequest('saved-properties/', { method: 'POST', body: JSON.stringify({ property_id: Number(id) }) });
        else {
            const records = await studentRequest<any[]>('saved-properties/');
            const record = records.find(item => String(item.property.id) === id);
            if (record) await studentRequest(`saved-properties/${record.id}/`, { method: 'DELETE' });
        }
    });
    pending = operation.catch(() => {});
    return operation;
}
