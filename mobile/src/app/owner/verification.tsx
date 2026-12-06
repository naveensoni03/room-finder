import { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { FeatureScreen, Field, Button, ui } from '../../components/feature-ui';
import { ownerRequest } from '../../services/owner-api';

export default function Verification() {
    const [name, setName] = useState(''); const [address, setAddress] = useState(''); const [status, setStatus] = useState(''); const [note, setNote] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
    function apply(data: any) { setName(data.business_name); setAddress(data.business_address); setStatus(data.verification_status); setNote(data.verification_note); }
    useEffect(() => { ownerRequest('verification/').then(apply).catch(caught => setError(caught.message)); }, []);
    async function submit() {
        setBusy(true); setError('');
        try { apply(await ownerRequest('verification/', { method: 'POST', body: JSON.stringify({ business_name: name, business_address: address }) })); }
        catch (caught) { setError(caught instanceof Error ? caught.message : 'Submission failed.'); }
        finally { setBusy(false); }
    }
    return <FeatureScreen title="Owner verification"><Text style={ui.muted}>An admin will review these business/property details. Do not enter Aadhaar, bank details or other sensitive identity numbers here. This review does not verify your phone number.</Text>
        <Text style={ui.heading}>Status: {status || 'Loading…'}</Text>{!!note && <Text style={ui.muted}>{note}</Text>}
        <Field label="Owner / business name" value={name} onChangeText={setName} maxLength={160} />
        <Field label="Complete business / property address" value={address} onChangeText={setAddress} multiline maxLength={1000} />
        {!!error && <Text style={ui.error}>{error}</Text>}<Button title={busy ? 'Submitting…' : 'Submit for admin review'} disabled={busy} onPress={() => void submit()} />
    </FeatureScreen>;
}
