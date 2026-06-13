import { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, StyleSheet, FlatList } from 'react-native';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, typography, radius } from '../../theme';

const API = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000/api';

const SERVICES = [
  { id: '1', slug: 'electrician', name: 'Electrician', icon: '⚡', color: '#FFD60A', price: '₹299' },
  { id: '2', slug: 'plumber', name: 'Plumber', icon: '🔧', color: '#00B4D8', price: '₹279' },
  { id: '3', slug: 'ac-repair', name: 'AC Repair', icon: '❄️', color: '#48CAE4', price: '₹499' },
  { id: '4', slug: 'carpenter', name: 'Carpenter', icon: '🛠️', color: '#D4A373', price: '₹399' },
  { id: '5', slug: 'cleaning', name: 'Deep Clean', icon: '🧹', color: '#52B788', price: '₹999' },
  { id: '6', slug: 'laptop-repair', name: 'Laptop Repair', icon: '💻', color: '#9C8FFF', price: '₹599' },
];

const OFFERS = [
  { id: '1', title: '20% off on First Booking', sub: 'Use code: WELCOME20', color: '#6C63FF' },
  { id: '2', title: 'AC Service @ ₹399', sub: 'Special summer offer', color: '#FF6B6B' },
  { id: '3', title: 'Bundle & Save 15%', sub: 'Book 2+ services', color: '#2DD4BF' },
];

export default function HomeScreen() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [location, setLocation] = useState(null);
  const [locationName, setLocationName] = useState('Detecting location...');
  const [greeting, setGreeting] = useState('Good day');

  useEffect(() => {
    // Set greeting
    const hour = new Date().getHours();
    if (hour < 12) setGreeting('Good morning');
    else if (hour < 17) setGreeting('Good afternoon');
    else setGreeting('Good evening');

    // Request location
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const loc = await Location.getCurrentPositionAsync({});
        setLocation(loc.coords);
        const [geo] = await Location.reverseGeocodeAsync(loc.coords);
        if (geo) setLocationName(`${geo.subregion || geo.city || geo.region}`);
      } else {
        setLocationName('Location not available');
      }
    })();
  }, []);

  const handleSearch = () => {
    if (searchQuery.trim()) router.push(`/services?q=${encodeURIComponent(searchQuery)}`);
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>{greeting} 👋</Text>
          <View style={styles.locationRow}>
            <Ionicons name="location" size={14} color={colors.primary} />
            <Text style={styles.location}>{locationName}</Text>
          </View>
        </View>
        <TouchableOpacity style={styles.notifBtn} onPress={() => router.push('/notifications')}>
          <Ionicons name="notifications-outline" size={22} color={colors.textPrimary} />
          <View style={styles.notifDot} />
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <View style={styles.searchBar}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="What do you need help with?"
          placeholderTextColor={colors.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
          onSubmitEditing={handleSearch}
          returnKeyType="search"
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Offers Carousel */}
      <FlatList
        data={OFFERS}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.offersContainer}
        keyExtractor={item => item.id}
        renderItem={({ item }) => (
          <TouchableOpacity style={[styles.offerCard, { backgroundColor: item.color + '20', borderColor: item.color + '40' }]}>
            <Text style={[styles.offerTitle, { color: item.color }]}>{item.title}</Text>
            <Text style={styles.offerSub}>{item.sub}</Text>
          </TouchableOpacity>
        )}
      />

      {/* Services Grid */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Popular Services</Text>
        <TouchableOpacity onPress={() => router.push('/services')}>
          <Text style={styles.seeAll}>See all →</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.servicesGrid}>
        {SERVICES.map(svc => (
          <TouchableOpacity
            key={svc.id}
            style={styles.serviceCard}
            onPress={() => router.push(`/services/${svc.slug}`)}
          >
            <View style={[styles.serviceIconWrap, { backgroundColor: svc.color + '20' }]}>
              <Text style={styles.serviceIcon}>{svc.icon}</Text>
            </View>
            <Text style={styles.serviceName}>{svc.name}</Text>
            <Text style={styles.servicePrice}>{svc.price}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* AI Diagnosis Banner */}
      <TouchableOpacity style={styles.aiBanner} onPress={() => router.push('/search')}>
        <View>
          <Text style={styles.aiBannerTitle}>🤖 AI Problem Diagnosis</Text>
          <Text style={styles.aiBannerSub}>Describe your issue, we'll find the right service</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.primary} />
      </TouchableOpacity>

      {/* Bottom padding */}
      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bgBase },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.lg, paddingTop: spacing.xl, paddingBottom: spacing.md,
  },
  greeting: { ...typography.h3, color: colors.textPrimary, marginBottom: 4 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  location: { ...typography.caption, color: colors.textSecondary },
  notifBtn: { position: 'relative' },
  notifDot: { position: 'absolute', top: 0, right: 0, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent },

  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: colors.bgCard, borderRadius: radius.lg,
    paddingHorizontal: spacing.md, paddingVertical: 14,
    marginHorizontal: spacing.lg, marginBottom: spacing.md,
    borderWidth: 1, borderColor: colors.border,
  },
  searchInput: { flex: 1, fontSize: 15, color: colors.textPrimary },

  offersContainer: { paddingLeft: spacing.lg, paddingBottom: spacing.md, gap: 12 },
  offerCard: {
    width: 220, padding: spacing.md, borderRadius: radius.lg,
    borderWidth: 1, marginRight: 0,
  },
  offerTitle: { fontSize: 14, fontWeight: '700', marginBottom: 4 },
  offerSub: { fontSize: 12, color: colors.textMuted },

  sectionHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.lg, marginBottom: spacing.md,
  },
  sectionTitle: { ...typography.h4, color: colors.textPrimary },
  seeAll: { fontSize: 14, color: colors.primary, fontWeight: '600' },

  servicesGrid: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 12,
    paddingHorizontal: spacing.lg, marginBottom: spacing.lg,
  },
  serviceCard: {
    width: '30%', alignItems: 'center', gap: 8,
    backgroundColor: colors.bgCard, borderRadius: radius.lg,
    padding: spacing.md, borderWidth: 1, borderColor: colors.border,
  },
  serviceIconWrap: { width: 52, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  serviceIcon: { fontSize: 26 },
  serviceName: { fontSize: 12, fontWeight: '700', color: colors.textPrimary, textAlign: 'center' },
  servicePrice: { fontSize: 11, color: colors.primary, fontWeight: '600' },

  aiBanner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: colors.bgCard, borderRadius: radius.xl,
    borderWidth: 1, borderColor: 'rgba(108,99,255,0.3)',
    marginHorizontal: spacing.lg, padding: spacing.lg,
  },
  aiBannerTitle: { fontSize: 15, fontWeight: '700', color: colors.textPrimary, marginBottom: 4 },
  aiBannerSub: { fontSize: 13, color: colors.textSecondary },
});
