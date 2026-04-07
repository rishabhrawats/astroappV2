import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, ScrollView, TouchableOpacity,
  StyleSheet, SafeAreaView, KeyboardAvoidingView, Platform,
  Alert, ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Save, RefreshCw, ChevronRight } from 'lucide-react-native';

const C = {
  appBg: '#12080A', cardBg: '#1F0F13', sheetBg: '#2A141A',
  maroon: '#800020', maroonDark: '#4A0413',
  gold: '#D4AF37',
  textPrimary: '#F8EBD8', textSecondary: '#C2B29D',
  borderSubtle: 'rgba(212, 175, 55, 0.15)',
};

const API = process.env.EXPO_PUBLIC_BACKEND_URL;

const CONSULTATION_TYPES = ['Vedic Astrology', 'Tarot', 'Numerology', 'Palmistry', 'Vastu', 'Crystal Therapy', 'Other'];
const PRIORITIES = ['low', 'medium', 'high', 'urgent'];
const MODES = ['Phone Call', 'Video Call', 'WhatsApp', 'In-Person', 'Voice Note'];
const PACKAGES = ['Single Session', 'Monthly Package', 'Quarterly Package', 'Annual Package', 'Premium VIP'];

const priorityColors: Record<string, string> = {
  low: '#C2B29D', medium: '#D4AF37', high: '#C9A84C', urgent: '#B3002D',
};

export default function EditConsultationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    client_name: '', client_dob: '', consultation_date: '',
    consultation_type: 'Vedic Astrology', topic: '', priority: 'medium',
    mode: 'Phone Call', notes: '', is_new_client: true,
    follow_up_date: '', package_type: 'Single Session',
  });

  useEffect(() => {
    if (!id) return;
    fetch(`${API}/api/consultations/${id}`)
      .then(r => r.json())
      .then(data => {
        setForm({
          client_name: data.client_name || '',
          client_dob: data.client_dob || '',
          consultation_date: data.consultation_date || '',
          consultation_type: data.consultation_type || 'Vedic Astrology',
          topic: data.topic || '',
          priority: data.priority || 'medium',
          mode: data.mode || 'Phone Call',
          notes: data.notes || '',
          is_new_client: data.is_new_client ?? true,
          follow_up_date: data.follow_up_date || '',
          package_type: data.package_type || 'Single Session',
        });
      })
      .catch(() => Alert.alert('Error', 'Failed to load consultation'))
      .finally(() => setLoading(false));
  }, [id]);

  const set = (key: string, val: any) => setForm(p => ({ ...p, [key]: val }));

  const handleSave = async (regenerate = false) => {
    if (!form.client_name.trim()) { Alert.alert('Required', 'Client name is required'); return; }
    if (!form.topic.trim()) { Alert.alert('Required', 'Topic is required'); return; }
    setSaving(true);
    try {
      const res = await fetch(`${API}/api/consultations/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      if (regenerate) {
        router.replace({ pathname: '/processing', params: { id } });
      } else {
        router.back();
        Alert.alert('Saved', 'Consultation updated successfully');
      }
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={s.safe}>
        <ActivityIndicator color={C.gold} style={{ flex: 1 }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView style={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

          <View style={s.section}>
            <Text style={s.sectionTitle}>Client Details</Text>
            <Text style={s.label}>Client Name *</Text>
            <TextInput testID="edit-client-name" style={s.input} value={form.client_name} onChangeText={v => set('client_name', v)} placeholderTextColor={C.textSecondary} placeholder="Client name" />
            <Text style={s.label}>Date of Birth</Text>
            <TextInput testID="edit-dob" style={s.input} value={form.client_dob} onChangeText={v => set('client_dob', v)} placeholderTextColor={C.textSecondary} placeholder="YYYY-MM-DD" />
            <View style={s.row}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={s.label}>Consultation Date</Text>
                <TextInput testID="edit-date" style={s.input} value={form.consultation_date} onChangeText={v => set('consultation_date', v)} placeholderTextColor={C.textSecondary} placeholder="YYYY-MM-DD" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.label}>Follow-up Date</Text>
                <TextInput testID="edit-followup" style={s.input} value={form.follow_up_date} onChangeText={v => set('follow_up_date', v)} placeholderTextColor={C.textSecondary} placeholder="YYYY-MM-DD" />
              </View>
            </View>
            <View style={s.toggleRow}>
              <Text style={s.label}>Client Type</Text>
              <View style={s.toggleGroup}>
                {[true, false].map(val => (
                  <TouchableOpacity
                    testID={`edit-new-client-${val}`}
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

          <View style={s.section}>
            <Text style={s.sectionTitle}>Consultation Type</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {CONSULTATION_TYPES.map(t => (
                <TouchableOpacity testID={`edit-type-${t}`} key={t} style={[s.chip, form.consultation_type === t && s.chipActive]} onPress={() => set('consultation_type', t)}>
                  <Text style={[s.chipText, form.consultation_type === t && s.chipTextActive]}>{t}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          <View style={s.section}>
            <Text style={s.sectionTitle}>Topic *</Text>
            <TextInput testID="edit-topic" style={[s.input, s.multiline]} value={form.topic} onChangeText={v => set('topic', v)} placeholderTextColor={C.textSecondary} placeholder="Consultation topic..." multiline numberOfLines={3} textAlignVertical="top" />
          </View>

          <View style={s.section}>
            <Text style={s.sectionTitle}>Priority</Text>
            <View style={s.priorityRow}>
              {PRIORITIES.map(p => (
                <TouchableOpacity testID={`edit-priority-${p}`} key={p} style={[s.priorityBtn, form.priority === p && { borderColor: priorityColors[p], backgroundColor: `${priorityColors[p]}20` }]} onPress={() => set('priority', p)}>
                  <Text style={[s.priorityText, { color: priorityColors[p] }]}>{p.toUpperCase()}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={s.section}>
            <Text style={s.sectionTitle}>Mode</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {MODES.map(m => (
                <TouchableOpacity testID={`edit-mode-${m}`} key={m} style={[s.chip, form.mode === m && s.chipActive]} onPress={() => set('mode', m)}>
                  <Text style={[s.chipText, form.mode === m && s.chipTextActive]}>{m}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          <View style={s.section}>
            <Text style={s.sectionTitle}>Package</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {PACKAGES.map(pkg => (
                <TouchableOpacity testID={`edit-package-${pkg}`} key={pkg} style={[s.chip, form.package_type === pkg && s.chipActive]} onPress={() => set('package_type', pkg)}>
                  <Text style={[s.chipText, form.package_type === pkg && s.chipTextActive]}>{pkg}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          <View style={s.section}>
            <Text style={s.sectionTitle}>Notes</Text>
            <TextInput testID="edit-notes" style={[s.input, s.notesInput]} value={form.notes} onChangeText={v => set('notes', v)} placeholderTextColor={C.textSecondary} placeholder="Internal notes..." multiline numberOfLines={4} textAlignVertical="top" />
          </View>

          {/* Action Buttons */}
          <View style={s.btnRow}>
            <TouchableOpacity
              testID="save-changes-btn"
              style={[s.saveBtn, saving && { opacity: 0.6 }]}
              onPress={() => handleSave(false)}
              disabled={saving}
              activeOpacity={0.85}
            >
              {saving ? <ActivityIndicator color={C.maroonDark} size="small" /> : (
                <><Save size={16} color={C.maroonDark} strokeWidth={2} /><Text style={s.saveBtnText}>Save Changes</Text></>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              testID="save-regenerate-btn"
              style={[s.regenBtn, saving && { opacity: 0.6 }]}
              onPress={() => handleSave(true)}
              disabled={saving}
              activeOpacity={0.85}
            >
              <RefreshCw size={16} color={C.gold} strokeWidth={2} />
              <Text style={s.regenBtnText}>Save & Regenerate</Text>
            </TouchableOpacity>
          </View>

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
  sectionTitle: { fontSize: 12, color: C.textSecondary, letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 8 },
  label: { fontSize: 12, color: C.textSecondary, marginBottom: 5, marginTop: 8 },
  row: { flexDirection: 'row' },
  input: { backgroundColor: C.sheetBg, borderRadius: 12, borderWidth: 1, borderColor: C.borderSubtle, paddingHorizontal: 14, height: 52, color: C.textPrimary, fontSize: 14 },
  multiline: { height: 80, paddingTop: 14, paddingBottom: 14 },
  notesInput: { height: 100, paddingTop: 14, paddingBottom: 14 },
  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  toggleGroup: { flexDirection: 'row', gap: 8 },
  toggleBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: C.borderSubtle, backgroundColor: C.sheetBg },
  toggleBtnActive: { borderColor: C.gold, backgroundColor: `${C.maroonDark}80` },
  toggleText: { fontSize: 13, color: C.textSecondary },
  toggleTextActive: { color: C.gold, fontWeight: '600' },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: C.borderSubtle, backgroundColor: C.sheetBg, marginRight: 8 },
  chipActive: { borderColor: C.gold, backgroundColor: `${C.maroonDark}80` },
  chipText: { fontSize: 13, color: C.textSecondary },
  chipTextActive: { color: C.gold, fontWeight: '600' },
  priorityRow: { flexDirection: 'row', gap: 8 },
  priorityBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: C.borderSubtle, backgroundColor: C.sheetBg, alignItems: 'center' },
  priorityText: { fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  btnRow: { gap: 10, marginTop: 24 },
  saveBtn: { backgroundColor: C.gold, borderRadius: 14, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  saveBtnText: { fontSize: 15, fontWeight: '700', color: C.maroonDark },
  regenBtn: { backgroundColor: C.cardBg, borderRadius: 14, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderColor: C.borderStrong },
  regenBtnText: { fontSize: 15, fontWeight: '600', color: C.gold },
});

const borderStrong = 'rgba(212, 175, 55, 0.4)';
