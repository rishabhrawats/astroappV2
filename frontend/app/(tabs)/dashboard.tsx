import React, { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  SafeAreaView, ActivityIndicator, RefreshControl, Image,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Plus, Star, CheckCircle, Clock, AlertCircle } from 'lucide-react-native';

const C = {
  appBg: '#12080A', cardBg: '#1F0F13', sheetBg: '#2A141A',
  maroon: '#800020', maroonDark: '#4A0413', maroonLight: '#B3002D',
  gold: '#D4AF37', goldLight: '#F3E5AB',
  textPrimary: '#F8EBD8', textSecondary: '#C2B29D',
  borderSubtle: 'rgba(212, 175, 55, 0.15)', borderStrong: 'rgba(212, 175, 55, 0.4)',
};

const API = process.env.EXPO_PUBLIC_BACKEND_URL;

const PRIORITY_COLORS: Record<string, string> = {
  urgent: '#B3002D', high: '#C9A84C', medium: '#D4AF37', low: '#C2B29D',
};

const STATUS_ICONS: Record<string, React.ReactNode> = {
  completed: <CheckCircle size={14} color="#D4AF37" strokeWidth={1.5} />,
  generating: <Clock size={14} color="#C9A84C" strokeWidth={1.5} />,
  transcribed: <Star size={14} color="#C2B29D" strokeWidth={1.5} />,
  intake: <AlertCircle size={14} color="#C2B29D" strokeWidth={1.5} />,
};

interface Consultation {
  id: string; client_name: string; consultation_date: string;
  consultation_type: string; topic: string; priority: string;
  status: string; created_at: string;
}

interface Stats { total: number; completed: number; pending: number; }

export default function Dashboard() {
  const router = useRouter();
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [stats, setStats] = useState<Stats>({ total: 0, completed: 0, pending: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [cRes, sRes] = await Promise.all([
        fetch(`${API}/api/consultations`),
        fetch(`${API}/api/stats`),
      ]);
      const cData = await cRes.json();
      const sData = await sRes.json();
      setConsultations(Array.isArray(cData) ? cData.slice(0, 5) : []);
      setStats(sData);
    } catch (e) {
      console.error('Fetch error:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { fetchData(); }, [fetchData]));

  const onRefresh = useCallback(() => { setRefreshing(true); fetchData(); }, [fetchData]);

  const handleConsultationPress = (item: Consultation) => {
    if (item.status === 'completed') {
      router.push({ pathname: '/report', params: { id: item.id } });
    } else if (item.status === 'intake') {
      router.push({ pathname: '/transcript-input', params: { id: item.id } });
    } else if (item.status === 'transcribed') {
      router.push({ pathname: '/processing', params: { id: item.id } });
    }
  };

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView
        style={s.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.gold} />}
      >
        {/* Header */}
        <View style={s.header}>
          <View style={s.headerLeft}>
            <Text style={s.headerGreeting}>Namaste,</Text>
            <Text style={s.headerName}>Astrologer Richa Pathak</Text>
          </View>
          <View style={s.avatarRing}>
            <Text style={s.avatarText}>RP</Text>
          </View>
        </View>

        {/* Hero Banner */}
        <View style={s.heroBanner}>
          <Text style={s.heroTitle}>Consultation Intelligence</Text>
          <Text style={s.heroSubtitle}>Transform consultations into premium reports</Text>
        </View>

        {/* Stats Row */}
        <View style={s.statsRow}>
          {[
            { label: 'Total', value: stats.total, icon: <Star size={16} color={C.gold} strokeWidth={1.5} /> },
            { label: 'Completed', value: stats.completed, icon: <CheckCircle size={16} color="#4CAF50" strokeWidth={1.5} /> },
            { label: 'Pending', value: stats.pending, icon: <Clock size={16} color={C.textSecondary} strokeWidth={1.5} /> },
          ].map((item) => (
            <View key={item.label} style={s.statCard}>
              {item.icon}
              <Text style={s.statValue}>{item.value}</Text>
              <Text style={s.statLabel}>{item.label}</Text>
            </View>
          ))}
        </View>

        {/* New Consultation CTA */}
        <TouchableOpacity
          testID="new-consultation-btn"
          style={s.ctaBtn}
          onPress={() => router.push('/new-consultation')}
          activeOpacity={0.85}
        >
          <Plus size={20} color={C.maroonDark} strokeWidth={2} />
          <Text style={s.ctaBtnText}>New Consultation</Text>
        </TouchableOpacity>

        {/* Recent Consultations */}
        <View style={s.section}>
          <View style={s.sectionHeader}>
            <Text style={s.sectionTitle}>Recent Consultations</Text>
            <TouchableOpacity testID="view-all-btn" onPress={() => router.push('/history')}>
              <Text style={s.sectionLink}>View All</Text>
            </TouchableOpacity>
          </View>

          {loading ? (
            <ActivityIndicator color={C.gold} style={{ marginTop: 32 }} />
          ) : consultations.length === 0 ? (
            <View style={s.emptyState} testID="empty-state">
              <Star size={40} color={C.borderStrong} strokeWidth={1} />
              <Text style={s.emptyTitle}>No consultations yet</Text>
              <Text style={s.emptySubtext}>Tap "New Consultation" to begin</Text>
            </View>
          ) : (
            consultations.map((item) => (
              <TouchableOpacity
                testID={`consultation-card-${item.id}`}
                key={item.id}
                style={s.card}
                onPress={() => handleConsultationPress(item)}
                activeOpacity={0.8}
              >
                <View style={s.cardTop}>
                  <View style={s.cardLeft}>
                    <Text style={s.cardName}>{item.client_name}</Text>
                    <Text style={s.cardType}>{item.consultation_type}</Text>
                  </View>
                  <View style={[s.priorityBadge, { borderColor: PRIORITY_COLORS[item.priority] || C.gold }]}>
                    <Text style={[s.priorityText, { color: PRIORITY_COLORS[item.priority] || C.gold }]}>
                      {item.priority?.toUpperCase()}
                    </Text>
                  </View>
                </View>
                <Text style={s.cardTopic} numberOfLines={2}>{item.topic}</Text>
                <View style={s.cardBottom}>
                  <View style={s.statusRow}>
                    {STATUS_ICONS[item.status] || null}
                    <Text style={s.statusText}>{item.status?.toUpperCase()}</Text>
                  </View>
                  <Text style={s.cardDate}>{item.consultation_date}</Text>
                </View>
              </TouchableOpacity>
            ))
          )}
        </View>

        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.appBg },
  scroll: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 },
  headerLeft: {},
  headerGreeting: { fontSize: 13, color: C.textSecondary, letterSpacing: 0.5 },
  headerName: { fontSize: 18, fontFamily: 'Georgia', color: C.gold, fontWeight: '700' },
  avatarRing: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.maroonDark, borderWidth: 1.5, borderColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 14, color: C.gold, fontWeight: '700' },
  heroBanner: { marginHorizontal: 20, marginTop: 12, marginBottom: 16, padding: 20, backgroundColor: C.cardBg, borderRadius: 16, borderWidth: 1, borderColor: C.borderSubtle, borderLeftWidth: 4, borderLeftColor: C.gold },
  heroTitle: { fontSize: 22, fontFamily: 'Georgia', color: C.textPrimary, fontWeight: '700', marginBottom: 4 },
  heroSubtitle: { fontSize: 13, color: C.textSecondary, lineHeight: 18 },
  statsRow: { flexDirection: 'row', marginHorizontal: 20, gap: 10, marginBottom: 16 },
  statCard: { flex: 1, backgroundColor: C.cardBg, borderRadius: 12, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: C.borderSubtle, gap: 4 },
  statValue: { fontSize: 24, color: C.textPrimary, fontWeight: '700', fontFamily: 'Georgia' },
  statLabel: { fontSize: 11, color: C.textSecondary, letterSpacing: 0.8, textTransform: 'uppercase' },
  ctaBtn: { marginHorizontal: 20, backgroundColor: C.gold, borderRadius: 12, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 24, shadowColor: C.gold, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 6 },
  ctaBtnText: { fontSize: 16, fontWeight: '700', color: C.maroonDark, letterSpacing: 0.5 },
  section: { paddingHorizontal: 20 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { fontSize: 18, fontFamily: 'Georgia', color: C.textPrimary, fontWeight: '600' },
  sectionLink: { fontSize: 13, color: C.gold },
  card: { backgroundColor: C.cardBg, borderRadius: 14, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: C.borderSubtle },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 },
  cardLeft: { flex: 1, marginRight: 10 },
  cardName: { fontSize: 16, color: C.textPrimary, fontWeight: '600', fontFamily: 'Georgia' },
  cardType: { fontSize: 12, color: C.textSecondary, marginTop: 2 },
  cardTopic: { fontSize: 13, color: C.textSecondary, lineHeight: 18, marginBottom: 10 },
  cardBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  statusText: { fontSize: 10, color: C.textSecondary, letterSpacing: 1 },
  cardDate: { fontSize: 12, color: C.textSecondary },
  priorityBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20, borderWidth: 1 },
  priorityText: { fontSize: 9, fontWeight: '700', letterSpacing: 1 },
  emptyState: { alignItems: 'center', paddingVertical: 48, gap: 10 },
  emptyTitle: { fontSize: 18, color: C.textPrimary, fontFamily: 'Georgia' },
  emptySubtext: { fontSize: 14, color: C.textSecondary },
});
