import React, { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  SafeAreaView, TextInput, ActivityIndicator, Alert,
  RefreshControl,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Search, Trash2, CheckCircle, Clock, Star, AlertCircle, FileText } from 'lucide-react-native';

const C = {
  appBg: '#12080A', cardBg: '#1F0F13', sheetBg: '#2A141A',
  maroon: '#800020', maroonDark: '#4A0413',
  gold: '#D4AF37', goldLight: '#F3E5AB',
  textPrimary: '#F8EBD8', textSecondary: '#C2B29D',
  borderSubtle: 'rgba(212, 175, 55, 0.15)', borderStrong: 'rgba(212, 175, 55, 0.4)',
};

const API = process.env.EXPO_PUBLIC_BACKEND_URL;

const STATUS_CONFIG: Record<string, { icon: React.ReactNode; label: string; color: string }> = {
  completed: { icon: <CheckCircle size={14} color="#D4AF37" strokeWidth={1.5} />, label: 'COMPLETED', color: '#D4AF37' },
  generating: { icon: <Clock size={14} color="#C9A84C" strokeWidth={1.5} />, label: 'GENERATING', color: '#C9A84C' },
  transcribed: { icon: <FileText size={14} color="#C2B29D" strokeWidth={1.5} />, label: 'TRANSCRIBED', color: '#C2B29D' },
  intake: { icon: <AlertCircle size={14} color="#805060" strokeWidth={1.5} />, label: 'INTAKE', color: '#805060' },
};

const PRIORITY_COLORS: Record<string, string> = {
  urgent: '#B3002D', high: '#C9A84C', medium: '#D4AF37', low: '#C2B29D',
};

interface Consultation {
  id: string; client_name: string; consultation_date: string;
  consultation_type: string; topic: string; priority: string;
  status: string; is_new_client: boolean; created_at: string;
}

export default function HistoryScreen() {
  const router = useRouter();
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [filtered, setFiltered] = useState<Consultation[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/consultations`);
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];
      setConsultations(list);
      setFiltered(list);
    } catch (e) {
      console.error('Fetch error:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { fetchData(); }, [fetchData]));

  const handleSearch = (text: string) => {
    setSearch(text);
    if (!text.trim()) { setFiltered(consultations); return; }
    const q = text.toLowerCase();
    setFiltered(consultations.filter(c =>
      c.client_name.toLowerCase().includes(q) ||
      c.topic.toLowerCase().includes(q) ||
      c.consultation_type.toLowerCase().includes(q)
    ));
  };

  const handleDelete = (item: Consultation) => {
    Alert.alert(
      'Delete Consultation',
      `Delete consultation for ${item.client_name}? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete', style: 'destructive',
          onPress: async () => {
            try {
              await fetch(`${API}/api/consultations/${item.id}`, { method: 'DELETE' });
              fetchData();
            } catch (e) {
              Alert.alert('Error', 'Failed to delete');
            }
          }
        },
      ]
    );
  };

  const handlePress = (item: Consultation) => {
    if (item.status === 'completed') {
      router.push({ pathname: '/report', params: { id: item.id } });
    } else if (item.status === 'intake') {
      router.push({ pathname: '/transcript-input', params: { id: item.id } });
    } else if (item.status === 'transcribed') {
      router.push({ pathname: '/processing', params: { id: item.id } });
    }
  };

  const onRefresh = useCallback(() => { setRefreshing(true); fetchData(); }, [fetchData]);

  return (
    <SafeAreaView style={s.safe}>
      {/* Search */}
      <View style={s.searchContainer}>
        <Search size={16} color={C.textSecondary} strokeWidth={1.5} />
        <TextInput
          testID="search-input"
          style={s.searchInput}
          placeholder="Search by client name, topic..."
          placeholderTextColor={C.textSecondary}
          value={search}
          onChangeText={handleSearch}
        />
      </View>

      <ScrollView
        style={s.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.gold} />}
      >
        {loading ? (
          <ActivityIndicator color={C.gold} style={{ marginTop: 48 }} />
        ) : filtered.length === 0 ? (
          <View style={s.emptyState} testID="history-empty">
            <Star size={48} color={C.borderSubtle} strokeWidth={1} />
            <Text style={s.emptyTitle}>{search ? 'No results found' : 'No consultations yet'}</Text>
            <Text style={s.emptySubtext}>
              {search ? 'Try a different search term' : 'Start your first consultation from the Dashboard'}
            </Text>
          </View>
        ) : (
          <>
            <Text style={s.countText}>{filtered.length} consultation{filtered.length !== 1 ? 's' : ''}</Text>
            {filtered.map((item) => {
              const sc = STATUS_CONFIG[item.status] || STATUS_CONFIG.intake;
              return (
                <TouchableOpacity
                  testID={`history-card-${item.id}`}
                  key={item.id}
                  style={s.card}
                  onPress={() => handlePress(item)}
                  activeOpacity={0.8}
                >
                  <View style={s.cardHeader}>
                    <View style={s.nameRow}>
                      <Text style={s.clientName}>{item.client_name}</Text>
                      {item.is_new_client && (
                        <View style={s.newBadge}>
                          <Text style={s.newBadgeText}>NEW</Text>
                        </View>
                      )}
                    </View>
                    <TouchableOpacity
                      testID={`delete-btn-${item.id}`}
                      onPress={() => handleDelete(item)}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      <Trash2 size={16} color="#805060" strokeWidth={1.5} />
                    </TouchableOpacity>
                  </View>

                  <Text style={s.topic} numberOfLines={2}>{item.topic}</Text>

                  <View style={s.cardMeta}>
                    <Text style={s.typeText}>{item.consultation_type}</Text>
                    <View style={[s.priorityDot, { backgroundColor: PRIORITY_COLORS[item.priority] || C.gold }]} />
                    <Text style={s.dateText}>{item.consultation_date}</Text>
                  </View>

                  <View style={s.statusRow}>
                    {sc.icon}
                    <Text style={[s.statusText, { color: sc.color }]}>{sc.label}</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </>
        )}
        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.appBg },
  searchContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.sheetBg, marginHorizontal: 16, marginTop: 12, marginBottom: 8, borderRadius: 12, paddingHorizontal: 14, borderWidth: 1, borderColor: C.borderSubtle, gap: 10 },
  searchInput: { flex: 1, height: 48, color: C.textPrimary, fontSize: 14 },
  scroll: { flex: 1, paddingHorizontal: 16 },
  countText: { fontSize: 12, color: C.textSecondary, letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 10, marginTop: 4 },
  card: { backgroundColor: C.cardBg, borderRadius: 14, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: C.borderSubtle },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  clientName: { fontSize: 16, color: C.textPrimary, fontWeight: '600', fontFamily: 'Georgia' },
  newBadge: { backgroundColor: C.maroonDark, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, borderWidth: 1, borderColor: C.maroon },
  newBadgeText: { fontSize: 8, color: C.gold, fontWeight: '700', letterSpacing: 1 },
  topic: { fontSize: 13, color: C.textSecondary, lineHeight: 18, marginBottom: 10 },
  cardMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  typeText: { fontSize: 12, color: C.textSecondary },
  priorityDot: { width: 6, height: 6, borderRadius: 3 },
  dateText: { fontSize: 12, color: C.textSecondary },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  statusText: { fontSize: 10, fontWeight: '600', letterSpacing: 1 },
  emptyState: { alignItems: 'center', paddingVertical: 64, gap: 10 },
  emptyTitle: { fontSize: 18, color: C.textPrimary, fontFamily: 'Georgia' },
  emptySubtext: { fontSize: 13, color: C.textSecondary, textAlign: 'center' },
});
