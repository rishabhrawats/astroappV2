import React from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  SafeAreaView, Linking,
} from 'react-native';
import { Star, FileText, Zap, Info, ExternalLink, Shield } from 'lucide-react-native';

const C = {
  appBg: '#12080A', cardBg: '#1F0F13', sheetBg: '#2A141A',
  maroon: '#800020', maroonDark: '#4A0413',
  gold: '#D4AF37', goldLight: '#F3E5AB',
  textPrimary: '#F8EBD8', textSecondary: '#C2B29D',
  borderSubtle: 'rgba(212, 175, 55, 0.15)',
};

const SETTINGS_SECTIONS = [
  {
    title: 'AI Engine',
    items: [
      { icon: <Zap size={18} color={C.gold} strokeWidth={1.5} />, label: 'AI Model', value: 'GPT-4o', tappable: false },
      { icon: <FileText size={18} color={C.gold} strokeWidth={1.5} />, label: 'Transcription', value: 'Whisper-1', tappable: false },
    ],
  },
  {
    title: 'Report Output',
    items: [
      { icon: <FileText size={18} color={C.textSecondary} strokeWidth={1.5} />, label: 'PDF Quality', value: 'Premium Print', tappable: false },
      { icon: <Star size={18} color={C.textSecondary} strokeWidth={1.5} />, label: 'Report Mode', value: 'Full Package', tappable: false },
    ],
  },
  {
    title: 'Brand',
    items: [
      { icon: <Shield size={18} color={C.textSecondary} strokeWidth={1.5} />, label: 'Astrologer', value: 'Richa Pathak', tappable: false },
      { icon: <Info size={18} color={C.textSecondary} strokeWidth={1.5} />, label: 'App Version', value: '1.0.0', tappable: false },
    ],
  },
];

export default function SettingsScreen() {
  return (
    <SafeAreaView style={s.safe}>
      <ScrollView style={s.scroll} showsVerticalScrollIndicator={false}>
        {/* Profile Card */}
        <View style={s.profileCard} testID="profile-card">
          <View style={s.avatar}>
            <Text style={s.avatarText}>RP</Text>
          </View>
          <View style={s.profileInfo}>
            <Text style={s.profileName}>Astrologer Richa Pathak</Text>
            <Text style={s.profileRole}>Consultation Intelligence Engine</Text>
            <View style={s.badge}>
              <Star size={10} color={C.gold} strokeWidth={2} />
              <Text style={s.badgeText}>PREMIUM</Text>
            </View>
          </View>
        </View>

        {/* Info Banner */}
        <View style={s.infoBanner}>
          <Zap size={16} color={C.gold} strokeWidth={1.5} />
          <Text style={s.infoText}>
            Powered by OpenAI GPT-4o & Whisper-1 — enterprise-grade consultation intelligence
          </Text>
        </View>

        {/* Settings Sections */}
        {SETTINGS_SECTIONS.map((section) => (
          <View key={section.title} style={s.section}>
            <Text style={s.sectionTitle}>{section.title}</Text>
            <View style={s.sectionCard}>
              {section.items.map((item, idx) => (
                <View
                  key={item.label}
                  style={[
                    s.settingRow,
                    idx < section.items.length - 1 && s.settingRowBorder,
                  ]}
                >
                  <View style={s.settingLeft}>
                    {item.icon}
                    <Text style={s.settingLabel}>{item.label}</Text>
                  </View>
                  <Text style={s.settingValue}>{item.value}</Text>
                </View>
              ))}
            </View>
          </View>
        ))}

        {/* About */}
        <View style={s.aboutCard}>
          <Text style={s.aboutTitle}>About This App</Text>
          <Text style={s.aboutText}>
            This AI-powered consultation intelligence system converts astrology consultation calls into structured, premium client reports and print-ready PDFs.
            {'\n\n'}
            Upload audio recordings or paste transcripts, and let the AI transform raw consultation data into polished, structured advisory reports ready for client delivery.
          </Text>
        </View>

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.appBg },
  scroll: { flex: 1, paddingHorizontal: 16 },
  profileCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.cardBg, borderRadius: 16, padding: 20, marginTop: 16, marginBottom: 14, borderWidth: 1, borderColor: 'rgba(212,175,55,0.3)', gap: 16 },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: C.maroonDark, borderWidth: 2, borderColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 22, color: C.gold, fontWeight: '700', fontFamily: 'Georgia' },
  profileInfo: { flex: 1, gap: 4 },
  profileName: { fontSize: 18, color: C.textPrimary, fontWeight: '700', fontFamily: 'Georgia' },
  profileRole: { fontSize: 12, color: C.textSecondary },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.maroonDark, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, alignSelf: 'flex-start', borderWidth: 1, borderColor: C.gold, marginTop: 4 },
  badgeText: { fontSize: 9, color: C.gold, fontWeight: '700', letterSpacing: 1 },
  infoBanner: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.sheetBg, borderRadius: 12, padding: 14, marginBottom: 16, borderWidth: 1, borderColor: C.borderSubtle, gap: 10 },
  infoText: { flex: 1, fontSize: 12, color: C.textSecondary, lineHeight: 18 },
  section: { marginBottom: 16 },
  sectionTitle: { fontSize: 12, color: C.textSecondary, letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 8, marginLeft: 4 },
  sectionCard: { backgroundColor: C.cardBg, borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: C.borderSubtle },
  settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14 },
  settingRowBorder: { borderBottomWidth: 1, borderBottomColor: C.borderSubtle },
  settingLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  settingLabel: { fontSize: 14, color: C.textPrimary },
  settingValue: { fontSize: 13, color: C.textSecondary },
  aboutCard: { backgroundColor: C.cardBg, borderRadius: 14, padding: 18, borderWidth: 1, borderColor: C.borderSubtle, marginBottom: 8 },
  aboutTitle: { fontSize: 16, color: C.gold, fontFamily: 'Georgia', marginBottom: 10 },
  aboutText: { fontSize: 13, color: C.textSecondary, lineHeight: 20 },
});
