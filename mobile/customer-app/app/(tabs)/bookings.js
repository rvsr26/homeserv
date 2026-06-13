import { useState, useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors, spacing, radius, typography } from '../../theme';

const API = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000/api';

const STATUS_COLOR = {
  pending: '#FBBF24', accepted: '#6C63FF', en_route: '#60A5FA',
  arrived: '#9C8FFF', in_progress: '#2DD4BF', completed: '#2DD4BF',
  cancelled: '#EF4444', disputed: '#FF6B6B',
};

const STATUS_LABEL = {
  pending: 'Finding Provider', accepted: 'Provider Found', en_route: 'En Route',
  arrived: 'Arrived', in_progress: 'In Progress', completed: '✅ Completed',
  cancelled: '❌ Cancelled', disputed: '⚠️ Disputed',
};

export default function BookingsScreen() {
  const router = useRouter();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeFilter, setActiveFilter] = useState('all');

  const FILTERS = ['all', 'pending', 'in_progress', 'completed', 'cancelled'];

  const fetchBookings = async () => {
    try {
      const token = await AsyncStorage.getItem('accessToken');
      if (!token) { router.replace('/auth/login'); return; }
      const res = await fetch(`${API}/bookings/my`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (data.success) setBookings(data.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchBookings(); }, []);

  const filtered = activeFilter === 'all' ? bookings : bookings.filter(b => b.status === activeFilter);

  const renderItem = ({ item }) => (
    <TouchableOpacity style={styles.bookingCard} onPress={() => router.push(`/tracking/${item._id}`)}>
      <View style={styles.cardTop}>
        <Text style={styles.bookingNumber}>#{item.bookingNumber}</Text>
        <View style={[styles.statusPill, { backgroundColor: (STATUS_COLOR[item.status] || '#606080') + '20', borderColor: (STATUS_COLOR[item.status] || '#606080') + '50' }]}>
          <Text style={[styles.statusText, { color: STATUS_COLOR[item.status] || '#606080' }]}>
            {STATUS_LABEL[item.status] || item.status}
          </Text>
        </View>
      </View>
      <Text style={styles.serviceName}>{item.serviceName || item.serviceId?.name}</Text>
      <View style={styles.cardMeta}>
        <Text style={styles.metaText}>📅 {new Date(item.scheduledAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</Text>
        <Text style={styles.metaAmount}>₹{Math.floor((item.totalAmount || 0) / 100)}</Text>
      </View>
      {item.workerId && (
        <Text style={styles.workerText}>🔧 {item.workerId?.name || 'Provider assigned'}</Text>
      )}
      {item.status === 'completed' && !item.isReviewed && (
        <TouchableOpacity style={styles.reviewBtn} onPress={(e) => { e.stopPropagation(); router.push(`/review/${item._id}`); }}>
          <Text style={styles.reviewBtnText}>⭐ Rate this service</Text>
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      {/* Filter tabs */}
      <View style={styles.filterRow}>
        <FlatList
          data={FILTERS}
          horizontal
          showsHorizontalScrollIndicator={false}
          keyExtractor={i => i}
          contentContainerStyle={{ gap: 8, paddingHorizontal: spacing.lg }}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.filterTab, activeFilter === item && styles.filterTabActive]}
              onPress={() => setActiveFilter(item)}
            >
              <Text style={[styles.filterTabText, activeFilter === item && styles.filterTabTextActive]}>
                {item === 'all' ? 'All' : STATUS_LABEL[item] || item}
              </Text>
            </TouchableOpacity>
          )}
        />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={i => i._id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={fetchBookings} tintColor={colors.primary} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>📋</Text>
            <Text style={styles.emptyText}>No bookings found</Text>
            <TouchableOpacity style={styles.bookBtn} onPress={() => router.push('/services')}>
              <Text style={styles.bookBtnText}>Browse Services</Text>
            </TouchableOpacity>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bgBase },
  filterRow: { paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  filterTab: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.full, backgroundColor: colors.bgCard, borderWidth: 1, borderColor: colors.border },
  filterTabActive: { backgroundColor: 'rgba(108,99,255,0.15)', borderColor: colors.primary },
  filterTabText: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
  filterTabTextActive: { color: colors.primaryLight },
  list: { padding: spacing.lg, gap: 12 },
  bookingCard: { backgroundColor: colors.bgCard, borderRadius: radius.lg, padding: spacing.md, borderWidth: 1, borderColor: colors.border, gap: 10 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bookingNumber: { fontSize: 12, fontWeight: '700', color: colors.textMuted, fontFamily: 'monospace' },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full, borderWidth: 1 },
  statusText: { fontSize: 12, fontWeight: '700' },
  serviceName: { fontSize: 17, fontWeight: '700', color: colors.textPrimary },
  cardMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  metaText: { fontSize: 13, color: colors.textSecondary },
  metaAmount: { fontSize: 16, fontWeight: '700', color: colors.primaryLight },
  workerText: { fontSize: 13, color: colors.textSecondary },
  reviewBtn: { backgroundColor: 'rgba(251,191,36,0.12)', borderRadius: radius.md, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(251,191,36,0.3)' },
  reviewBtnText: { color: colors.warning, fontWeight: '700', fontSize: 14 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 60, gap: 12 },
  emptyIcon: { fontSize: 48 },
  emptyText: { fontSize: 16, color: colors.textSecondary, fontWeight: '600' },
  bookBtn: { backgroundColor: colors.primary, paddingHorizontal: 24, paddingVertical: 12, borderRadius: radius.full, marginTop: 8 },
  bookBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
