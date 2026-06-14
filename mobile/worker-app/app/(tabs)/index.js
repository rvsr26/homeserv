import { useState, useEffect, useRef } from 'react';
import { View, Text, Switch, ScrollView, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { io } from 'socket.io-client';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';

const API = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000/api';
const SOCKET_URL = process.env.EXPO_PUBLIC_SOCKET_URL || 'http://localhost:5000';

export default function WorkerDashboard() {
  const router = useRouter();
  const [isOnline, setIsOnline] = useState(false);
  const [incomingJob, setIncomingJob] = useState(null);
  const [currentJob, setCurrentJob] = useState(null);
  const [stats, setStats] = useState({ todayEarnings: 0, completedToday: 0, rating: 0 });
  const socketRef = useRef(null);
  const locationInterval = useRef(null);

  useEffect(() => {
    setupSocket();
    return () => {
      socketRef.current?.disconnect();
      clearInterval(locationInterval.current);
    };
  }, []);

  const setupSocket = async () => {
    const token = await AsyncStorage.getItem('accessToken');
    if (!token) { router.replace('/auth/login'); return; }

    const socket = io(SOCKET_URL, { auth: { token } });
    socketRef.current = socket;

    socket.on('new_job', ({ booking }) => {
      setIncomingJob(booking);
      Alert.alert('🔔 New Job!', `${booking.serviceName} — ${booking.address?.city}`, [
        { text: 'Reject', style: 'destructive', onPress: () => rejectJob(booking._id) },
        { text: 'Accept', onPress: () => acceptJob(booking._id) },
      ]);
    });
  };

  const toggleOnline = async (value) => {
    setIsOnline(value);
    const token = await AsyncStorage.getItem('accessToken');
    let coords = null;

    if (value) {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const loc = await Location.getCurrentPositionAsync({});
        coords = loc.coords;
        // Start broadcasting location every 10s
        locationInterval.current = setInterval(async () => {
          const l = await Location.getCurrentPositionAsync({});
          socketRef.current?.emit('worker_location', {
            lat: l.coords.latitude, lng: l.coords.longitude,
            bookingId: currentJob?._id,
          });
        }, 10000);
      }
    } else {
      clearInterval(locationInterval.current);
    }

    await fetch(`${API}/workers/me/availability`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ isOnline: value, ...(coords && { lat: coords.latitude, lng: coords.longitude }) }),
    });
  };

  const acceptJob = async (bookingId) => {
    const token = await AsyncStorage.getItem('accessToken');
    await fetch(`${API}/bookings/${bookingId}/accept`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}` } });
    setIncomingJob(null);
    router.push(`/job/${bookingId}`);
  };

  const rejectJob = async (bookingId) => {
    const token = await AsyncStorage.getItem('accessToken');
    await fetch(`${API}/bookings/${bookingId}/reject`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}` } });
    setIncomingJob(null);
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Online Toggle */}
      <View style={styles.onlineCard}>
        <View style={styles.onlineDotWrap}>
          <View style={[styles.onlineDot, { backgroundColor: isOnline ? '#2DD4BF' : '#606080' }]} />
          <Text style={styles.onlineStatus}>{isOnline ? 'You are ONLINE' : 'You are OFFLINE'}</Text>
        </View>
        <Switch
          value={isOnline}
          onValueChange={toggleOnline}
          trackColor={{ false: '#2A2A3A', true: 'rgba(45,212,191,0.4)' }}
          thumbColor={isOnline ? '#2DD4BF' : '#606080'}
        />
      </View>
      <Text style={styles.onlineHint}>{isOnline ? 'Waiting for new job requests...' : 'Go online to start receiving jobs'}</Text>

      {/* Today Stats */}
      <Text style={styles.sectionTitle}>Today's Summary</Text>
      <View style={styles.statsRow}>
        {[
          { label: 'Earnings', value: `₹${stats.todayEarnings}`, icon: '💰', color: '#2DD4BF' },
          { label: 'Jobs Done', value: stats.completedToday, icon: '✅', color: '#6C63FF' },
          { label: 'Rating', value: stats.rating > 0 ? `⭐ ${stats.rating}` : '—', icon: '⭐', color: '#FBBF24' },
        ].map(s => (
          <View key={s.label} style={[styles.statCard, { borderColor: s.color + '30' }]}>
            <Text style={styles.statIcon}>{s.icon}</Text>
            <Text style={[styles.statValue, { color: s.color }]}>{s.value}</Text>
            <Text style={styles.statLabel}>{s.label}</Text>
          </View>
        ))}
      </View>

      {/* Incoming Job Alert */}
      {incomingJob && (
        <View style={styles.incomingAlert}>
          <Text style={styles.incomingTitle}>🔔 New Job Request!</Text>
          <Text style={styles.incomingService}>{incomingJob.serviceName}</Text>
          <Text style={styles.incomingAddress}>{incomingJob.address?.city}</Text>
          <View style={styles.incomingActions}>
            <TouchableOpacity style={styles.rejectBtn} onPress={() => rejectJob(incomingJob._id)}>
              <Text style={styles.rejectBtnText}>Reject</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.acceptBtn} onPress={() => acceptJob(incomingJob._id)}>
              <Text style={styles.acceptBtnText}>Accept Job</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Quick Tips */}
      <Text style={styles.sectionTitle}>Quick Tips</Text>
      {['Ensure tools are ready before going online', 'Keep your GPS enabled while on duty', 'Complete profile for more job assignments'].map(tip => (
        <View key={tip} style={styles.tipRow}>
          <Ionicons name="checkmark-circle" size={16} color="#2DD4BF" />
          <Text style={styles.tipText}>{tip}</Text>
        </View>
      ))}

      <View style={{ height: 24 }} />

      {/* Verification Status */}
      <View style={[styles.verifyCard, { borderColor: stats.isVerified ? '#2DD4BF40' : '#FBBF2440' }]}>
        <View style={styles.verifyLeft}>
          <Ionicons 
            name={stats.isVerified ? "checkmark-shield" : "alert-circle"} 
            size={24} 
            color={stats.isVerified ? "#2DD4BF" : "#FBBF24"} 
          />
          <View>
            <Text style={styles.verifyTitle}>{stats.isVerified ? 'Verified Partner' : 'Verification Pending'}</Text>
            <Text style={styles.verifySub}>{stats.isVerified ? 'You are a verified pro' : 'Upload docs to get verified'}</Text>
          </View>
        </View>
        <View style={styles.badgeRow}>
          {stats.badges?.map(b => (
            <View key={b} style={styles.badge}><Text style={styles.badgeText}>{b.toUpperCase()}</Text></View>
          ))}
        </View>
      </View>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0F', padding: 20 },
  onlineCard: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: '#16161E', borderRadius: 16, padding: 20,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', marginTop: 12, marginBottom: 8,
  },
  onlineDotWrap: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  onlineDot: { width: 10, height: 10, borderRadius: 5 },
  onlineStatus: { fontSize: 16, fontWeight: '700', color: '#F0F0FF' },
  onlineHint: { fontSize: 13, color: '#606080', marginBottom: 24, paddingLeft: 4 },

  sectionTitle: { fontSize: 17, fontWeight: '700', color: '#F0F0FF', marginBottom: 14 },
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 24 },
  statCard: {
    flex: 1, alignItems: 'center', gap: 6,
    backgroundColor: '#16161E', borderRadius: 14, padding: 16,
    borderWidth: 1,
  },
  statIcon: { fontSize: 22 },
  statValue: { fontSize: 18, fontWeight: '800' },
  statLabel: { fontSize: 11, color: '#606080', fontWeight: '600' },

  incomingAlert: {
    backgroundColor: 'rgba(45,212,191,0.08)', borderRadius: 16,
    borderWidth: 2, borderColor: 'rgba(45,212,191,0.4)',
    padding: 20, marginBottom: 24,
  },
  incomingTitle: { fontSize: 16, fontWeight: '800', color: '#2DD4BF', marginBottom: 8 },
  incomingService: { fontSize: 18, fontWeight: '700', color: '#F0F0FF', marginBottom: 4 },
  incomingAddress: { fontSize: 14, color: '#A0A0C0', marginBottom: 16 },
  incomingActions: { flexDirection: 'row', gap: 10 },
  rejectBtn: { flex: 1, padding: 14, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(239,68,68,0.4)', alignItems: 'center' },
  rejectBtnText: { color: '#EF4444', fontWeight: '700', fontSize: 14 },
  acceptBtn: { flex: 2, padding: 14, borderRadius: 10, backgroundColor: '#2DD4BF', alignItems: 'center' },
  acceptBtnText: { color: '#0A0A0F', fontWeight: '700', fontSize: 14 },

  tipRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  tipText: { fontSize: 13, color: '#A0A0C0', flex: 1, lineHeight: 19 },

  verifyCard: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: '#16161E', borderRadius: 16, padding: 16,
    borderWidth: 1, borderLeftWidth: 4,
  },
  verifyLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  verifyTitle: { fontSize: 15, fontWeight: '700', color: '#F0F0FF' },
  verifySub: { fontSize: 12, color: '#606080' },
  badgeRow: { flexDirection: 'row', gap: 4 },
  badge: { backgroundColor: 'rgba(108,99,255,0.2)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  badgeText: { fontSize: 9, fontWeight: '800', color: '#6C63FF' },
});
