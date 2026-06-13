import { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radius, typography, shadows } from '../../theme';
import { useOfflineDraft } from '../../hooks/useOfflineDraft';

const API = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000/api';

export default function BookScreen() {
  const params = useLocalSearchParams();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [promoCode, setPromoCode] = useState('');
  const [promoData, setPromoData] = useState(null);
  const [useWallet, setUseWallet] = useState(false);
  const [user, setUser] = useState(null);
  const [step, setStep] = useState(1);

  // Offline Draft Integration
  const { draft, updateDraft, clearDraft, isOnline } = useOfflineDraft(params.serviceId);

  useEffect(() => {
    AsyncStorage.getItem('user').then(u => setUser(JSON.parse(u)));
    
    // Resume from draft if available
    if (draft) {
      if (draft.promoCode) setPromoCode(draft.promoCode);
      if (draft.useWallet !== undefined) setUseWallet(draft.useWallet);
      if (draft.step) setStep(draft.step);
    }
  }, [draft]);

  // Sync state to draft
  useEffect(() => {
    updateDraft({ promoCode, useWallet, step });
  }, [promoCode, useWallet, step]);

  const applyPromo = async () => {
    try {
      const token = await AsyncStorage.getItem('accessToken');
      const res = await fetch(`${API}/promos/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          code: promoCode,
          serviceId: params.serviceId,
          amount: params.basePrice,
          city: user?.addresses?.[0]?.city || 'Mumbai'
        })
      });
      const json = await res.json();
      if (json.success) {
        setPromoData(json.data);
        Alert.alert('Success', `Promo applied! You saved ₹${Math.floor(json.data.discount / 100)}`);
      } else {
        Alert.alert('Error', json.message);
      }
    } catch (err) {
      Alert.alert('Error', 'Could not apply promo');
    }
  };

  const calculateFinal = () => {
    const base = parseInt(params.basePrice);
    const promo = promoData ? promoData.discount : 0;
    const sub = user?.subscription?.plan !== 'free' ? Math.floor((base - promo) * 0.1) : 0;
    const tax = Math.floor((base - promo - sub) * 0.18);
    const total = base - promo - sub + tax;
    return { promo, sub, tax, total };
  };

  const handleBooking = async () => {
    setLoading(true);
    try {
      const token = await AsyncStorage.getItem('accessToken');
      const { total } = calculateFinal();
      
      // If using wallet
      if (useWallet && user.wallet < total) {
        Alert.alert('Insufficient Balance', 'Your wallet does not have enough balance.');
        setLoading(false);
        return;
      }

      const res = await fetch(`${API}/bookings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          serviceId: params.serviceId,
          scheduledAt: new Date(Date.now() + 3600000).toISOString(),
          address: user.addresses[0],
          promoCode: promoData?.code,
          useWallet,
          isImmediate: true
        })
      });
      
      const json = await res.json();
      if (json.success) {
        await clearDraft(); // Important: Clear draft after success
        router.replace(`/tracking/${json.data._id}`);
      } else {
        Alert.alert('Error', json.message);
      }
    } catch (err) {
      Alert.alert('Error', 'Booking failed');
    } finally {
      setLoading(false);
    }
  };

  const prices = calculateFinal();

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Progress */}
        <View style={styles.progressRow}>
          <View style={[styles.dot, step >= 1 && styles.activeDot]} />
          <View style={[styles.line, step >= 2 && styles.activeLine]} />
          <View style={[styles.dot, step >= 2 && styles.activeDot]} />
        </View>

        {step === 1 && (
          <View style={styles.section}>
            <Text style={styles.title}>Confirm Service details</Text>
            <View style={styles.summaryCard}>
               <Text style={styles.summaryTitle}>{params.tier} Package</Text>
               <Text style={styles.summarySub}>Professional cleaning & optimization</Text>
            </View>

            {!isOnline && (
               <View style={styles.offlineBanner}>
                 <Ionicons name="cloud-offline-outline" size={16} color={colors.warning} />
                 <Text style={styles.offlineText}>Changes will be saved offline until you're back online.</Text>
               </View>
             )}

            <Text style={styles.sectionTitle}>Promotions</Text>
            <View style={styles.promoInputRow}>
              <TextInput
                style={styles.promoInput}
                placeholder="Enter promo code"
                placeholderTextColor={colors.textMuted}
                value={promoCode}
                onChangeText={setPromoCode}
                autoCapitalize="characters"
              />
              <TouchableOpacity style={styles.applyBtn} onPress={applyPromo}>
                <Text style={styles.applyBtnText}>Apply</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity style={styles.nextBtn} onPress={() => setStep(2)}>
              <Text style={styles.nextBtnText}>Review & Pay</Text>
            </TouchableOpacity>
          </View>
        )}

        {step === 2 && (
          <View style={styles.section}>
            <Text style={styles.title}>Order Summary</Text>
            <View style={styles.priceBreakdown}>
               <View style={styles.priceRow}><Text style={styles.priceLabel}>Base Price</Text><Text style={styles.priceValue}>₹{params.basePrice / 100}</Text></View>
               {prices.promo > 0 && <View style={styles.priceRow}><Text style={styles.priceLabel}>Promo Discount</Text><Text style={[styles.priceValue, {color: colors.success}]}>-₹{prices.promo / 100}</Text></View>}
               {prices.sub > 0 && <View style={styles.priceRow}><Text style={styles.priceLabel}>Member Discount (10%)</Text><Text style={[styles.priceValue, {color: colors.success}]}>-₹{prices.sub / 100}</Text></View>}
               <View style={styles.priceRow}><Text style={styles.priceLabel}>GST (18%)</Text><Text style={styles.priceValue}>₹{prices.tax / 100}</Text></View>
               <View style={[styles.priceRow, styles.totalRow]}><Text style={styles.totalLabel}>Total Payable</Text><Text style={styles.totalValue}>₹{prices.total / 100}</Text></View>
            </View>

            <Text style={styles.sectionTitle}>Payment Method</Text>
            <TouchableOpacity 
              style={[styles.paymentCard, useWallet && styles.paymentCardActive]} 
              onPress={() => setUseWallet(!useWallet)}
            >
              <View style={styles.paymentLeft}>
                <Ionicons name="wallet-outline" size={24} color={useWallet ? colors.primary : colors.textSecondary} />
                <View>
                  <Text style={[styles.paymentTitle, useWallet && styles.paymentTitleActive]}>Pay from Wallet</Text>
                  <Text style={styles.balanceText}>Balance: ₹{Math.floor((user?.wallet || 0) / 100)}</Text>
                </View>
              </View>
              <Ionicons name={useWallet ? "radio-button-on" : "radio-button-off"} size={22} color={useWallet ? colors.primary : colors.textMuted} />
            </TouchableOpacity>

            <TouchableOpacity style={styles.paymentCard} onPress={() => {}}>
               <View style={styles.paymentLeft}>
                  <Ionicons name="card-outline" size={24} color={colors.textSecondary} />
                  <Text style={styles.paymentTitle}>Other Options (Razorpay)</Text>
               </View>
               <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
            </TouchableOpacity>

            <TouchableOpacity style={styles.confirmBtn} onPress={handleBooking} disabled={loading}>
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.confirmBtnText}>Confirm Booking</Text>}
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bgBase, padding: spacing.lg },
  scroll: { paddingTop: 20 },
  progressRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 40, gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.bgElevated },
  activeDot: { backgroundColor: colors.primary },
  line: { width: 40, height: 2, backgroundColor: colors.bgElevated },
  activeLine: { backgroundColor: colors.primary },
  section: { gap: 20 },
  title: { ...typography.h3, color: colors.textPrimary },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 1 },
  summaryCard: { backgroundColor: colors.bgCard, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border },
  summaryTitle: { fontSize: 16, fontWeight: '700', color: colors.textPrimary, marginBottom: 4 },
  summarySub: { fontSize: 13, color: colors.textSecondary },
  promoInputRow: { flexDirection: 'row', gap: 10 },
  promoInput: { flex: 1, backgroundColor: colors.bgCard, borderRadius: radius.md, padding: 14, color: colors.textPrimary, borderWidth: 1, borderColor: colors.border },
  applyBtn: { backgroundColor: colors.bgElevated, paddingHorizontal: 16, borderRadius: radius.md, justifyContent: 'center' },
  applyBtnText: { color: colors.primary, fontWeight: '700' },
  nextBtn: { backgroundColor: colors.primary, padding: 16, borderRadius: radius.full, alignItems: 'center', marginTop: 20 },
  nextBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  priceBreakdown: { backgroundColor: colors.bgCard, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, gap: 12 },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between' },
  priceLabel: { color: colors.textSecondary, fontSize: 14 },
  priceValue: { color: colors.textPrimary, fontWeight: '600' },
  totalRow: { borderTopWidth: 1, borderTopColor: colors.border, pt: 12, marginTop: 4 },
  totalLabel: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  totalValue: { fontSize: 20, fontWeight: '800', color: colors.primaryLight },
  paymentCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.bgCard, padding: 16, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border },
  paymentCardActive: { borderColor: colors.primary, backgroundColor: 'rgba(108,99,255,0.05)' },
  paymentLeft: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  paymentTitle: { fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  paymentTitleActive: { color: colors.primaryLight },
  balanceText: { fontSize: 12, color: colors.textMuted },
  confirmBtn: { backgroundColor: colors.success, padding: 18, borderRadius: radius.full, alignItems: 'center', marginTop: 30, ...shadows.md },
  confirmBtnText: { color: '#0A0A0F', fontWeight: '800', fontSize: 17 },
  offlineBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(255,165,0,0.1)', padding: 10, borderRadius: radius.md, marginBottom: 10 },
  offlineText: { color: colors.warning, fontSize: 12, fontWeight: '600' },
});
