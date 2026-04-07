import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  SafeAreaView, ActivityIndicator, Alert, RefreshControl,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CheckCircle, Clock, FileText, AlertCircle, Star, Plus } from 'lucide-react-native';

const C = {
  appBg: '#12080A', cardBg: '#1F0F13', sheetBg: '#2A141A',
  maroon: '#800020', maroonDark: '#4A0413',
  gold: '#D4AF37', goldLight: '#F3E5AB',
  textPrimary: '#F8EBD8', textSecondary: '#C2B29D',
  borderSubtle: 'rgba(212, 175, 55, 0.15)', borderStrong: 'rgba(212, 175, 55, 0.4)',
};

const API = process.env.EXPO_PUBLIC_BACKEND_URL;

const STATUS_CONFIG: Record<string, { icon: React.ReactNode; color: string; label: string }> = {
  completed: { icon: <CheckCircle size={13} color="#D4AF37" strokeWidth={1.5} />, color: '#D4AF37', label: 'COMPLETED' },
  generating: { icon: <Clock size={13} color="#C9A84C" strokeWidth={1.5} />, color: '#C9A84C', label: 'GENERATING' },
  transcribed: { icon: <FileText size={13} color="#C2B29D" strokeWidth={1.5} />, color: '#C2B29D', label: 'TRANSCRIBED' },
  intake: { icon: <AlertCircle size={13} color="#805060" strokeWidth={1.5} />, color: '#805060', label: 'INTAKE' },
};

const PRIORITY_COLORS: Record<string, string> = {
  urgent: '#B3002D', high: '#C9A84C', medium: '#D4AF37', low: '#C2B29D',
};

interface Consultation {
  id: string; client_name: string; consultation_date: string;
  consultation_type: string; topic: string; priority: string;
  status: string; is_new_client: boolean;
}

function getInitials(name: string): string {
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

export default function ClientProfileScreen() {
  const { name } = useLocalSearchParams<{ name: string }>();
  const router = useRouter();
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchConsultations = useCallback(async () => {
    if (!name) return;
    try {
      const res = await fetch(`${API}/api/clients/${encodeURIComponent(name)}/consultations`);
      const data = await res.json();
      setConsultations(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [name]);

  useEffect(() => { fetchConsultations(); }, [fetchConsultations]);

  const onRefresh = useCallback(() => { setRefreshing(true); fetchConsultations(); }, [fetchConsultations]);

  const handlePress = (item: Consultation) => {
    if (item.status === 'completed') {
      router.push({ pathname: '/report', params: { id: item.id } });
    } else if (item.status === 'intake') {
      router.push({ pathname: '/transcript-input', params: { id: item.id } });
    } else if (item.status === 'transcribed') {
      router.push({ pathname: '/processing', params: { id: item.id } });
    }
  };

  const completed = consultations.filter(c => c.status === 'completed').length;
  const pending = consultations.filter(c => c.status !== 'completed').length;

  return (
    <SafeAreaView style={s.safe} testID="client-profile-screen">
      <ScrollView
        style={s.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.gold} />}
      >
        {/* Client Header */}
        <View style={s.header}>
          <View style={s.avatarCircle}>
            <Text style={s.avatarText}>{getInitials(name || '')}</Text>
          </View>
          <Text style={s.clientName}>{name}</Text>
          <Text style={s.clientSubtitle}>Client Profile</Text>

          {/* Stats Row */}
          <View style={s.statsRow}>
            {[
              { label: 'Sessions', value: consultations.length, color: C.textPrimary },
              { label: 'Reports', value: completed, color: C.gold },
              { label: 'Pending', value: pending, color: C.textSecondary },
            ].map(item => (
              <View key={item.label} style={s.statCard}>
                <Text style={[s.statValue, { color: item.color }]}>{item.value}</Text>
                <Text style={s.statLabel}>{item.label}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* New Consultation for this client */}
        <TouchableOpacity
          testID="new-consult-for-client-btn"
          style={s.newBtn}
          onPress={() => router.push('/new-consultation')}
          activeOpacity={0.85}
        >
          <Plus size={16} color={C.maroonDark} strokeWidth={2} />
          <Text style={s.newBtnText}>New Consultation for {name?.split(' ')[0]}</Text>
        </TouchableOpacity>

        {/* Consultation History */}
        <Text style={s.sectionTitle}>Consultation History</Text>

        {loading ? (
          <ActivityIndicator color={C.gold} style={{ marginTop: 32 }} />
        ) : consultations.length === 0 ? (
          <View style={s.emptyState}>
            <Star size={40} color={C.borderSubtle} strokeWidth={1} />
            <Text style={s.emptyText}>No consultations yet</Text>
          </View>
        ) : (
          consultations.map((item, idx) => {
            const sc = STATUS_CONFIG[item.status] || STATUS_CONFIG.intake;
            return (
              <TouchableOpacity
                testID={`client-consult-card-${item.id}`}
                key={item.id}
                style={[s.card, idx === 0 && s.cardFirst]}
                onPress={() => handlePress(item)}
                activeOpacity={0.8}
              >
                {/* Timeline dot */}
                <View style={s.timelineLeft}>
                  <View style={[s.timelineDot, { borderColor: sc.color }]} />
                  {idx < consultations.length - 1 && <View style={s.timelineLine} />}
                </View>

                <View style={s.cardContent}>
                  <View style={s.cardTop}>
                    <Text style={s.consultDate}>{item.consultation_date}</Text>
                    <View style={[s.priorityBadge, { borderColor: PRIORITY_COLORS[item.priority] || C.gold }]}>
                      <Text style={[s.priorityText, { color: PRIORITY_COLORS[item.priority] || C.gold }]}>
                        {item.priority?.toUpperCase()}
                      </Text>
                    </View>
                  </View>
                  <Text style={s.consultType}>{item.consultation_type}</Text>
                  <Text style={s.consultTopic} numberOfLines={2}>{item.topic}</Text>
                  <View style={s.statusRow}>
                    {sc.icon}
                    <Text style={[s.statusText, { color: sc.color }]}>{sc.label}</Text>
                    {item.status === 'completed' && (
                      <Text style={s.viewReport}>View Report →</Text>
                    )}
                  </View>
                </View>
              </TouchableOpacity>
            );
          })
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.appBg },
  scroll: { flex: 1 },
  header: { alignItems: 'center', paddingVertical: 24, paddingHorizontal: 20, backgroundColor: C.cardBg, borderBottomWidth: 1, borderBottomColor: C.borderSubtle },
  avatarCircle: { width: 72, height: 72, borderRadius: 36, backgroundColor: C.maroonDark, borderWidth: 2, borderColor: C.gold, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  avatarText: { fontSize: 26, color: C.gold, fontWeight: '700', fontFamily: 'Georgia' },
  clientName: { fontSize: 22, color: C.textPrimary, fontFamily: 'Georgia', fontWeight: '700', textAlign: 'center' },
  clientSubtitle: { fontSize: 12, color: C.textSecondary, letterSpacing: 1, marginTop: 4, marginBottom: 16 },
  statsRow: { flexDirection: 'row', gap: 12, marginTop: 4 },
  statCard: { alignItems: 'center', backgroundColor: C.sheetBg, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: C.borderSubtle, minWidth: 80 },
  statValue: { fontSize: 22, fontWeight: '700', fontFamily: 'Georgia' },
  statLabel: { fontSize: 10, color: C.textSecondary, letterSpacing: 0.8, textTransform: 'uppercase', marginTop: 2 },
  newBtn: { marginHorizontal: 16, marginTop: 16, marginBottom: 8, backgroundColor: C.gold, borderRadius: 12, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  newBtnText: { fontSize: 14, fontWeight: '700', color: C.maroonDark },
  sectionTitle: { fontSize: 12, color: C.textSecondary, letterSpacing: 1, textTransform: 'uppercase', marginHorizontal: 20, marginTop: 20, marginBottom: 12 },
  card: { flexDirection: 'row', marginHorizontal: 16, marginBottom: 0 },
  cardFirst: {},
  timelineLeft: { alignItems: 'center', marginRight: 12, paddingTop: 4, width: 20 },
  timelineDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, backgroundColor: C.appBg },
  timelineLine: { width: 2, flex: 1, backgroundColor: C.borderSubtle, marginTop: 4, marginBottom: 0, minHeight: 30 },
  cardContent: { flex: 1, backgroundColor: C.cardBg, borderRadius: 12, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: C.borderSubtle },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  consultDate: { fontSize: 12, color: C.gold, fontWeight: '600' },
  priorityBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8, borderWidth: 1 },
  priorityText: { fontSize: 8, fontWeight: '700', letterSpacing: 1 },
  consultType: { fontSize: 11, color: C.textSecondary, marginBottom: 4, letterSpacing: 0.3 },
  consultTopic: { fontSize: 13, color: C.textPrimary, lineHeight: 18, marginBottom: 8 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  statusText: { fontSize: 10, fontWeight: '600', letterSpacing: 0.8 },
  viewReport: { fontSize: 11, color: C.gold, marginLeft: 8 },
  emptyState: { alignItems: 'center', paddingVertical: 48, gap: 10 },
  emptyText: { fontSize: 16, color: C.textSecondary, fontFamily: 'Georgia' },
});
