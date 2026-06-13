import { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Image, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radius, typography, shadows } from '../../theme';

const API = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000/api';

export default function ServiceDetailScreen() {
  const { slug } = useLocalSearchParams();
  const router = useRouter();
  const [service, setService] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedTier, setSelectedTier] = useState(0);

  useEffect(() => {
    fetch(`${API}/services/${slug}`)
      .then(res => res.json())
      .then(json => {
        if (json.success) setService(json.data);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, [slug]);

  if (loading) return <View style={styles.centered}><ActivityIndicator size="large" color={colors.primary} /></View>;
  if (!service) return <View style={styles.centered}><Text style={{color: '#fff'}}>Service not found</Text></View>;

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Hero Image */}
        <Image source={{ uri: service.image || 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?q=80&w=2069&auto=format&fit=crop' }} style={styles.image} />
        
        <View style={styles.content}>
          <View style={styles.header}>
            <Text style={styles.title}>{service.name}</Text>
            <View style={styles.ratingRow}>
              <Ionicons name="star" size={16} color="#FBBF24" />
              <Text style={styles.ratingText}>4.8 (1.2k reviews)</Text>
            </View>
          </View>

          <Text style={styles.description}>{service.description}</Text>

          {/* Pricing Tiers */}
          <Text style={styles.sectionTitle}>Select Package</Text>
          <View style={styles.tierContainer}>
            {service.pricingTiers.map((tier, index) => (
              <TouchableOpacity
                key={tier.label}
                style={[styles.tierCard, selectedTier === index && styles.tierCardActive]}
                onPress={() => setSelectedTier(index)}
              >
                <View style={styles.tierHeader}>
                  <Text style={[styles.tierLabel, selectedTier === index && styles.tierLabelActive]}>{tier.label}</Text>
                  <Text style={[styles.tierPrice, selectedTier === index && styles.tierPriceActive]}>₹{Math.floor(tier.price / 100)}</Text>
                </View>
                <Text style={styles.tierDesc}>{tier.description}</Text>
                {selectedTier === index && (
                  <View style={styles.checkIcon}><Ionicons name="checkmark-circle" size={20} color={colors.primary} /></View>
                )}
              </TouchableOpacity>
            ))}
          </View>

          {/* Guarantee */}
          {service.warrantyDays > 0 && (
            <View style={styles.warrantyCard}>
              <Ionicons name="shield-checkmark" size={24} color={colors.success} />
              <View>
                <Text style={styles.warrantyTitle}>{service.warrantyDays}-Day Service Warranty</Text>
                <Text style={styles.warrantySub}>Free revisit if the issue reoccurs</Text>
              </View>
            </View>
          )}

          <View style={{ height: 100 }} />
        </View>
      </ScrollView>

      {/* Sticky Bottom Bar */}
      <View style={styles.bottomBar}>
        <View>
          <Text style={styles.totalLabel}>Starting from</Text>
          <Text style={styles.totalPrice}>₹{Math.floor(service.pricingTiers[selectedTier].price / 100)}</Text>
        </View>
        <TouchableOpacity 
          style={styles.bookBtn}
          onPress={() => router.push({
            pathname: '/book',
            params: { 
              serviceId: service._id, 
              tier: service.pricingTiers[selectedTier].label,
              basePrice: service.pricingTiers[selectedTier].price
            }
          })}
        >
          <Text style={styles.bookBtnText}>Book Now</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bgBase },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.bgBase },
  image: { width: '100%', height: 250 },
  content: { padding: spacing.lg, marginTop: -20, backgroundColor: colors.bgBase, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  header: { marginBottom: spacing.md },
  title: { ...typography.h2, color: colors.textPrimary, marginBottom: 4 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ratingText: { fontSize: 14, color: colors.textSecondary, fontWeight: '600' },
  description: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.xl },
  sectionTitle: { ...typography.h4, color: colors.textPrimary, marginBottom: spacing.md },
  tierContainer: { gap: 12 },
  tierCard: { backgroundColor: colors.bgCard, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, position: 'relative' },
  tierCardActive: { borderColor: colors.primary, backgroundColor: 'rgba(108,99,255,0.05)' },
  tierHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  tierLabel: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  tierLabelActive: { color: colors.primaryLight },
  tierPrice: { fontSize: 18, fontWeight: '800', color: colors.textPrimary },
  tierPriceActive: { color: colors.primaryLight },
  tierDesc: { fontSize: 13, color: colors.textMuted },
  checkIcon: { position: 'absolute', top: -10, right: -5 },
  warrantyCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: 'rgba(45,212,191,0.08)', padding: spacing.md, borderRadius: radius.lg, marginTop: spacing.xl, borderLeftWidth: 4, borderLeftColor: colors.success },
  warrantyTitle: { fontSize: 15, fontWeight: '700', color: colors.textPrimary },
  warrantySub: { fontSize: 12, color: colors.textSecondary },
  bottomBar: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: colors.bgSurface, padding: spacing.lg, paddingBottom: 34, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: colors.border },
  totalLabel: { fontSize: 12, color: colors.textMuted, marginBottom: 2 },
  totalPrice: { fontSize: 22, fontWeight: '800', color: colors.textPrimary },
  bookBtn: { backgroundColor: colors.primary, paddingHorizontal: 32, paddingVertical: 14, borderRadius: radius.full, ...shadows.primary },
  bookBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});
