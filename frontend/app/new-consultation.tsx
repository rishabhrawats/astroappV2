import React, { useState } from 'react';
import {
  View, Text, TextInput, ScrollView, TouchableOpacity,
  StyleSheet, SafeAreaView, KeyboardAvoidingView, Platform,
  Alert, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { User, Calendar, Tag, Star, Briefcase, ChevronRight } from 'lucide-react-native';

const C = {
  appBg: '#12080A', cardBg: '#1F0F13', sheetBg: '#2A141A',
  maroon: '#800020', maroonDark: '#4A0413',
  gold: '#D4AF37',
  textPrimary: '#F8EBD8', textSecondary: '#C2B29D',
  borderSubtle: 'rgba(212, 175, 55, 0.15)', borderStrong: 'rgba(212, 175, 55, 0.5)',
};

const API = process.env.EXPO_PUBLIC_BACKEND_URL;

const CONSULTATION_TYPES = ['Vedic Astrology', 'Tarot', 'Numerology', 'Palmistry', 'Vastu', 'Crystal Therapy', 'Other'];
const PRIORITIES = ['low', 'medium', 'high', 'urgent'];
const MODES = ['Phone Call', 'Video Call', 'WhatsApp', 'In-Person', 'Voice Note'];
const PACKAGES = ['Single Session', 'Monthly Package', 'Quarterly Package', 'Annual Package', 'Premium VIP'];

const priorityColors: Record<string, string> = {
  low: '#C2B29D', medium: '#D4AF37', high: '#C9A84C', urgent: '#B3002D',
};

export default function NewConsultationScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    client_name: '',
    client_dob: '',
    consultation_date: new Date().toISOString().split('T')[0],
    consultation_type: 'Vedic Astrology',
    topic: '',
    priority: 'medium',
    mode: 'Phone Call',
    notes: '',
    is_new_client: true,
    follow_up_date: '',
    package_type: 'Single Session',
  });

  const set = (key: string, val: any) => setForm(p => ({ ...p, [key]: val }));

  const handleSubmit = async () => {
    if (!form.client_name.trim()) {
      Alert.alert('Required', 'Please enter the client name'); return;
    }
    if (!form.topic.trim()) {
      Alert.alert('Required', 'Please describe the consultation topic'); return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API}/api/consultations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      router.replace({ pathname: '/transcript-input', params: { id: data.id } });
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to create consultation');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView style={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

          {/* Client Details Section */}
          <View style={s.section}>
            <Text style={s.sectionTitle}>Client Details</Text>

            <View style={s.inputGroup}>
              <View style={s.inputLabel}>
                <User size={14} color={C.gold} strokeWidth={1.5} />
                <Text style={s.labelText}>Client Name *</Text>
              </View>
              <TextInput
                testID="client-name-input"
                style={s.input}
                placeholder="Enter full name"
                placeholderTextColor={C.textSecondary}
                value={form.client_name}
                onChangeText={v => set('client_name', v)}
              />
            </View>

            <View style={s.inputGroup}>
              <View style={s.inputLabel}>
                <Calendar size={14} color={C.gold} strokeWidth={1.5} />
                <Text style={s.labelText}>Date of Birth (YYYY-MM-DD)</Text>
              </View>
              <TextInput
                testID="client-dob-input"
                style={s.input}
                placeholder="e.g. 1985-03-15"
                placeholderTextColor={C.textSecondary}
                value={form.client_dob}
                onChangeText={v => set('client_dob', v)}
              />
            </View>

            <View style={s.row}>
              <View style={[s.inputGroup, { flex: 1, marginRight: 8 }]}>
                <View style={s.inputLabel}>
                  <Calendar size={14} color={C.gold} strokeWidth={1.5} />
                  <Text style={s.labelText}>Consult Date</Text>
                </View>
                <TextInput
                  testID="consultation-date-input"
                  style={s.input}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={C.textSecondary}
                  value={form.consultation_date}
                  onChangeText={v => set('consultation_date', v)}
                />
              </View>
              <View style={[s.inputGroup, { flex: 1 }]}>
                <View style={s.inputLabel}>
                  <Calendar size={14} color={C.textSecondary} strokeWidth={1.5} />
                  <Text style={s.labelText}>Follow-up Date</Text>
                </View>
                <TextInput
                  testID="followup-date-input"
                  style={s.input}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={C.textSecondary}
                  value={form.follow_up_date}
                  onChangeText={v => set('follow_up_date', v)}
                />
              </View>
            </View>

            {/* Is New Client */}
            <View style={s.toggleRow}>
              <Text style={s.labelText}>New Client?</Text>
              <View style={s.toggleGroup}>
                {[true, false].map(val => (
                  <TouchableOpacity
                    testID={`new-client-${val ? 'yes' : 'no'}`}
                    key={String(val)}
                    style={[s.toggleBtn, form.is_new_client === val && s.toggleBtnActive]}
                    onPress={() => set('is_new_client', val)}
                  >
                    <Text style={[s.toggleText, form.is_new_client === val && s.toggleTextActive]}>
                      {val ? 'New' : 'Repeat'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>

          {/* Consultation Type */}
          <View style={s.section}>
            <Text style={s.sectionTitle}>Consultation Type</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chipScroll}>
              {CONSULTATION_TYPES.map(type => (
                <TouchableOpacity
                  testID={`type-chip-${type}`}
                  key={type}
                  style={[s.chip, form.consultation_type === type && s.chipActive]}
                  onPress={() => set('consultation_type', type)}
                >
                  <Text style={[s.chipText, form.consultation_type === type && s.chipTextActive]}>
                    {type}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* Topic */}
          <View style={s.section}>
            <Text style={s.sectionTitle}>Consultation Topic *</Text>
            <TextInput
              testID="topic-input"
              style={[s.input, s.multiline]}
              placeholder="Describe the main topic / concern of this consultation..."
              placeholderTextColor={C.textSecondary}
              value={form.topic}
              onChangeText={v => set('topic', v)}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />
          </View>

          {/* Priority */}
          <View style={s.section}>
            <Text style={s.sectionTitle}>Priority Level</Text>
            <View style={s.priorityRow}>
              {PRIORITIES.map(p => (
                <TouchableOpacity
                  testID={`priority-${p}`}
                  key={p}
                  style={[s.priorityBtn, form.priority === p && { borderColor: priorityColors[p], backgroundColor: `${priorityColors[p]}20` }]}
                  onPress={() => set('priority', p)}
                >
                  <Text style={[s.priorityText, { color: priorityColors[p] }]}>
                    {p.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Mode */}
          <View style={s.section}>
            <Text style={s.sectionTitle}>Consultation Mode</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chipScroll}>
              {MODES.map(m => (
                <TouchableOpacity
                  testID={`mode-chip-${m}`}
                  key={m}
                  style={[s.chip, form.mode === m && s.chipActive]}
                  onPress={() => set('mode', m)}
                >
                  <Text style={[s.chipText, form.mode === m && s.chipTextActive]}>{m}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* Package */}
          <View style={s.section}>
            <Text style={s.sectionTitle}>Package Type</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chipScroll}>
              {PACKAGES.map(pkg => (
                <TouchableOpacity
                  testID={`package-chip-${pkg}`}
                  key={pkg}
                  style={[s.chip, form.package_type === pkg && s.chipActive]}
                  onPress={() => set('package_type', pkg)}
                >
                  <Text style={[s.chipText, form.package_type === pkg && s.chipTextActive]}>{pkg}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* Notes */}
          <View style={s.section}>
            <Text style={s.sectionTitle}>Astrologer's Notes (Optional)</Text>
            <TextInput
              testID="notes-input"
              style={[s.input, s.notesInput]}
              placeholder="Add any personal observations, key points, or reminders..."
              placeholderTextColor={C.textSecondary}
              value={form.notes}
              onChangeText={v => set('notes', v)}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
          </View>

          {/* Submit */}
          <TouchableOpacity
            testID="create-consultation-btn"
            style={[s.submitBtn, loading && { opacity: 0.7 }]}
            onPress={handleSubmit}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color={C.maroonDark} />
            ) : (
              <>
                <Text style={s.submitText}>Continue to Transcript</Text>
                <ChevronRight size={20} color={C.maroonDark} strokeWidth={2} />
              </>
            )}
          </TouchableOpacity>

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.appBg },
  scroll: { flex: 1, paddingHorizontal: 16 },
  section: { marginTop: 20 },
  sectionTitle: { fontSize: 12, color: C.textSecondary, letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 10, marginLeft: 2 },
  row: { flexDirection: 'row' },
  inputGroup: { marginBottom: 12 },
  inputLabel: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  labelText: { fontSize: 13, color: C.textSecondary },
  input: { backgroundColor: C.sheetBg, borderRadius: 12, borderWidth: 1, borderColor: C.borderSubtle, paddingHorizontal: 14, height: 52, color: C.textPrimary, fontSize: 14 },
  multiline: { height: 80, paddingTop: 14, paddingBottom: 14 },
  notesInput: { height: 100, paddingTop: 14, paddingBottom: 14 },
  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8 },
  toggleGroup: { flexDirection: 'row', gap: 8 },
  toggleBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: C.borderSubtle, backgroundColor: C.sheetBg },
  toggleBtnActive: { borderColor: C.gold, backgroundColor: `${C.maroonDark}80` },
  toggleText: { fontSize: 13, color: C.textSecondary },
  toggleTextActive: { color: C.gold, fontWeight: '600' },
  chipScroll: { marginBottom: 4 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: C.borderSubtle, backgroundColor: C.sheetBg, marginRight: 8 },
  chipActive: { borderColor: C.gold, backgroundColor: `${C.maroonDark}80` },
  chipText: { fontSize: 13, color: C.textSecondary },
  chipTextActive: { color: C.gold, fontWeight: '600' },
  priorityRow: { flexDirection: 'row', gap: 8 },
  priorityBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: C.borderSubtle, backgroundColor: C.sheetBg, alignItems: 'center' },
  priorityText: { fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  submitBtn: { backgroundColor: C.gold, borderRadius: 14, paddingVertical: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 24, shadowColor: C.gold, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 6 },
  submitText: { fontSize: 16, fontWeight: '700', color: C.maroonDark },
});
