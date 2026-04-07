import React, { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  SafeAreaView, TextInput, ActivityIndicator, RefreshControl,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Search, Users, CheckCircle, ChevronRight, Star } from 'lucide-react-native';

const C = {
  appBg: '#12080A', cardBg: '#1F0F13', sheetBg: '#2A141A',
  maroon: '#800020', maroonDark: '#4A0413',
  gold: '#D4AF37', goldLight: '#F3E5AB',
  textPrimary: '#F8EBD8', textSecondary: '#C2B29D',
  borderSubtle: 'rgba(212, 175, 55, 0.15)', borderStrong: 'rgba(212, 175, 55, 0.4)',
};

const API = process.env.EXPO_PUBLIC_BACKEND_URL;

interface Client {
  client_name: string;
  total_consultations: number;
  completed_consultations: number;
  last_consultation_date: string;
  consultation_types: string[];
}

function getInitials(name: string): string {
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

function avatarColor(name: string): string {
  const colors = [C.maroonDark, '#3B0A20', '#2A1040', '#0A2030'];
  let hash = 0;
  for (const c of name) hash += c.charCodeAt(0);
  return colors[hash % colors.length];
}

export default function ClientsScreen() {
  const router = useRouter();
  const [clients, setClients] = useState<Client[]>([]);
  const [filtered, setFiltered] = useState<Client[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchClients = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/clients`);
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];
      setClients(list);
      setFiltered(list);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { fetchClients(); }, [fetchClients]));

  const handleSearch = (text: string) => {
    setSearch(text);
    if (!text.trim()) { setFiltered(clients); return; }
    const q = text.toLowerCase();
    setFiltered(clients.filter(c => c.client_name.toLowerCase().includes(q)));
  };

  const onRefresh = useCallback(() => { setRefreshing(true); fetchClients(); }, [fetchClients]);

  return (
    <SafeAreaView style={s.safe}>
      {/* Search */}
      <View style={s.searchRow}>
        <Search size={16} color={C.textSecondary} strokeWidth={1.5} />
        <TextInput
          testID="clients-search-input"
          style={s.searchInput}
          placeholder="Search clients..."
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
          <View style={s.emptyState} testID="clients-empty">
            <Users size={48} color={C.borderSubtle} strokeWidth={1} />
            <Text style={s.emptyTitle}>{search ? 'No clients found' : 'No clients yet'}</Text>
            <Text style={s.emptySubtext}>
              {search ? 'Try a different name' : 'Create a consultation to add a client'}
            </Text>
          </View>
        ) : (
          <>
            <Text style={s.countText}>
              {filtered.length} client{filtered.length !== 1 ? 's' : ''}
            </Text>

            {filtered.map((client) => (
              <TouchableOpacity
                testID={`client-card-${client.client_name}`}
                key={client.client_name}
                style={s.card}
                onPress={() => router.push({
                  pathname: '/client-profile',
                  params: { name: client.client_name }
                })}
                activeOpacity={0.8}
              >
                <View style={s.cardLeft}>
                  {/* Avatar */}
                  <View style={[s.avatar, { backgroundColor: avatarColor(client.client_name) }]}>
                    <Text style={s.avatarText}>{getInitials(client.client_name)}</Text>
                  </View>
                  {/* Info */}
                  <View style={s.info}>
                    <Text style={s.clientName}>{client.client_name}</Text>
                    <Text style={s.typeText} numberOfLines={1}>
                      {client.consultation_types.slice(0, 2).join(' · ')}
                    </Text>
                    <Text style={s.lastDate}>Last: {client.last_consultation_date}</Text>
                  </View>
                </View>
                <View style={s.cardRight}>
                  <View style={s.statsCol}>
                    <Text style={s.statNum}>{client.total_consultations}</Text>
                    <Text style={s.statLbl}>Sessions</Text>
                  </View>
                  <View style={s.statsCol}>
                    <View style={s.completedRow}>
                      <CheckCircle size={12} color={C.gold} strokeWidth={2} />
                      <Text style={s.statNumGold}>{client.completed_consultations}</Text>
                    </View>
                    <Text style={s.statLbl}>Reports</Text>
                  </View>
                  <ChevronRight size={16} color={C.textSecondary} strokeWidth={1.5} />
                </View>
              </TouchableOpacity>
            ))}
          </>
        )}
        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.appBg },
  searchRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.sheetBg, marginHorizontal: 16, marginTop: 12, marginBottom: 8, borderRadius: 12, paddingHorizontal: 14, borderWidth: 1, borderColor: C.borderSubtle, gap: 10 },
  searchInput: { flex: 1, height: 48, color: C.textPrimary, fontSize: 14 },
  scroll: { flex: 1, paddingHorizontal: 16 },
  countText: { fontSize: 12, color: C.textSecondary, letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 10, marginTop: 4 },
  card: { backgroundColor: C.cardBg, borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: C.borderSubtle, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  avatar: { width: 52, height: 52, borderRadius: 26, borderWidth: 1.5, borderColor: C.borderStrong, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 17, color: C.gold, fontWeight: '700', fontFamily: 'Georgia' },
  info: { flex: 1, gap: 3 },
  clientName: { fontSize: 16, color: C.textPrimary, fontWeight: '600', fontFamily: 'Georgia' },
  typeText: { fontSize: 12, color: C.textSecondary },
  lastDate: { fontSize: 11, color: '#805060' },
  cardRight: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  statsCol: { alignItems: 'center', gap: 2 },
  statNum: { fontSize: 18, color: C.textPrimary, fontWeight: '700', fontFamily: 'Georgia' },
  statNumGold: { fontSize: 18, color: C.gold, fontWeight: '700', fontFamily: 'Georgia' },
  statLbl: { fontSize: 9, color: C.textSecondary, letterSpacing: 0.8, textTransform: 'uppercase' },
  completedRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  emptyState: { alignItems: 'center', paddingVertical: 64, gap: 10 },
  emptyTitle: { fontSize: 18, color: C.textPrimary, fontFamily: 'Georgia' },
  emptySubtext: { fontSize: 13, color: C.textSecondary, textAlign: 'center' },
});
