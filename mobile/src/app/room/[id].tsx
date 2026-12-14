import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import RazorpayCheckout from 'react-native-razorpay';
import { FeatureScreen, Button, ui } from '../../components/feature-ui';
import { acceptOwnerCommissionTerms, confirmOwnerCommissionDeal, createOwnerCommissionOrder, ownerCommissionAgreement, ownerCommissionDeals, verifyOwnerCommissionPayment, type OwnerCommissionDeal } from '../../services/owner-api';

export default function OwnerCommissionsScreen() {
  const [accepted, setAccepted] = useState(false);
  const [deals, setDeals] = useState<OwnerCommissionDeal[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [agreement, items] = await Promise.all([ownerCommissionAgreement(), ownerCommissionDeals()]);
      setAccepted(agreement.accepted); setDeals(items); setError('');
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not load commission details.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { const timer = setTimeout(() => { void refresh(); }, 0); return () => clearTimeout(timer); }, [refresh]);
  async function acceptTerms() {
    setBusy(true); setError('');
    try { await acceptOwnerCommissionTerms(); setAccepted(true); }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not save agreement.'); }
    finally { setBusy(false); }
  }
  async function confirmDeal(id: number) {
    setBusy(true); setError('');
    try { await confirmOwnerCommissionDeal(id); await refresh(); }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not confirm deal.'); }
    finally { setBusy(false); }
  }
  async function payDeal(deal: OwnerCommissionDeal) {
    if (Platform.OS === 'web') { setError('Commission payment is available in the Android app.'); return; }
    setBusy(true); setError('');
    try {
      const order = await createOwnerCommissionOrder(deal.id);
      const result = await RazorpayCheckout.open({ key: order.key_id, amount: order.amount, currency: order.currency, order_id: order.order_id, name: 'RoomFinder', description: `Commission for ${deal.property_title}`, theme: { color: '#A35131' } });
      await verifyOwnerCommissionPayment(deal.id, { razorpay_order_id: result.razorpay_order_id, razorpay_payment_id: result.razorpay_payment_id, razorpay_signature: result.razorpay_signature });
      await refresh();
    } catch (caught: any) { setError(caught?.description || caught?.message || 'Payment cancelled or not verified.'); }
    finally { setBusy(false); }
  }
  return <FeatureScreen title="Commission terms & deals">
    <Text style={ui.muted}>RoomFinder charges 20% of the agreed first month rent only when an owner confirms a first booking reported by a student.</Text>
    {!accepted ? <View style={ui.card}>
      <Text style={styles.heading}>Owner agreement</Text>
      <Text style={ui.muted}>Accepting means you agree to pay the proposed 20% of the first month&apos;s rent for a booking made through RoomFinder. Confirm each reported deal in this screen. No commission is charged for listings or bookings that you do not confirm.</Text>
      <Button title={busy ? 'Saving…' : 'Accept commission terms'} disabled={busy} onPress={() => void acceptTerms()} />
    </View> : <View style={ui.card}><Text style={styles.accepted}>✓ Commission terms accepted</Text></View>}
    {loading ? <ActivityIndicator color="#A35131" style={{ marginTop: 20 }} /> : <>
      <View style={styles.row}><Text style={styles.heading}>Booking reports</Text><Pressable onPress={() => void refresh()}><Text style={styles.refresh}>Refresh</Text></Pressable></View>
      {!deals.length && <Text style={ui.muted}>No student booking reports yet.</Text>}
      {deals.map(deal => <View style={ui.card} key={deal.id}>
        <Text style={styles.heading}>{deal.property_title}</Text>
        <Text style={ui.muted}>Student: {deal.student_name}</Text>
        <Text style={ui.muted}>First month rent: Rs. {Number(deal.first_month_rent).toLocaleString('en-IN')}</Text>
        <Text style={styles.amount}>20% commission: Rs. {Number(deal.commission_amount).toLocaleString('en-IN')}</Text>
        <Text style={ui.muted}>Status: {deal.status}</Text>
        {accepted && deal.status === 'reported' && <Button title={busy ? 'Please wait…' : 'Confirm booking'} disabled={busy} onPress={() => void confirmDeal(deal.id)} />}
        {accepted && deal.status === 'confirmed' && <Button title={busy ? 'Opening payment…' : `Pay Rs. ${Number(deal.commission_amount).toLocaleString('en-IN')}`} disabled={busy} onPress={() => void payDeal(deal)} />}
      </View>)}
    </>}
    {!!error && <Text style={ui.error}>{error}</Text>}
  </FeatureScreen>;
}
const styles = StyleSheet.create({ heading: { color: '#263532', fontSize: 17, fontWeight: '900' }, row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 22 }, refresh: { color: '#A35131', fontWeight: '800' }, accepted: { color: '#26744C', fontWeight: '900' }, amount: { color: '#A35131', fontWeight: '900', marginTop: 8 } });
