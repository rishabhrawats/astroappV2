import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, ScrollView, TouchableOpacity,
  StyleSheet, SafeAreaView, KeyboardAvoidingView, Platform,
  Alert, ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import { Mic, FileText, Upload, CheckCircle, ChevronRight, Trash2 } from 'lucide-react-native';

const C = {
  appBg: '#12080A', cardBg: '#1F0F13', sheetBg: '#2A141A',
  maroon: '#800020', maroonDark: '#4A0413',
  gold: '#D4AF37', goldLight: '#F3E5AB',
  textPrimary: '#F8EBD8', textSecondary: '#C2B29D',
  borderSubtle: 'rgba(212, 175, 55, 0.15)', borderStrong: 'rgba(212, 175, 55, 0.5)',
};

const API = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function TranscriptInputScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'audio' | 'text'>('audio');
  const [transcript, setTranscript] = useState('');
  const [audioFile, setAudioFile] = useState<{ name: string; uri: string; type: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState('');

  const pickAudio = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['audio/*'],
        copyToCacheDirectory: true,
      });
      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];
        setAudioFile({ name: asset.name, uri: asset.uri, type: asset.mimeType || 'audio/mpeg' });
      }
    } catch (e) {
      Alert.alert('Error', 'Could not pick audio file');
    }
  };

  const transcribeAudio = async () => {
    if (!audioFile) { Alert.alert('No File', 'Please select an audio file first'); return; }
    setLoading(true);
    setLoadingMsg('Transcribing audio with Whisper AI...');
    try {
      const formData = new FormData();
      formData.append('audio', { uri: audioFile.uri, type: audioFile.type, name: audioFile.name } as any);

      const res = await fetch(`${API}/api/consultations/${id}/transcribe`, {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `HTTP ${res.status}`);
      }

      const data = await res.json();
      Alert.alert(
        'Transcription Complete',
        'Audio transcribed successfully! Ready to generate report.',
        [{ text: 'Generate Report', onPress: () => router.replace({ pathname: '/processing', params: { id } }) }]
      );
    } catch (e: any) {
      Alert.alert('Transcription Failed', e.message || 'Please try again');
    } finally {
      setLoading(false);
      setLoadingMsg('');
    }
  };

  const saveTextTranscript = async () => {
    if (!transcript.trim()) { Alert.alert('Empty', 'Please enter the transcript text'); return; }
    if (transcript.trim().length < 20) { Alert.alert('Too Short', 'Please enter a more complete transcript'); return; }

    setLoading(true);
    setLoadingMsg('Saving transcript...');
    try {
      const res = await fetch(`${API}/api/consultations/${id}/save-transcript`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript: transcript.trim() }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `HTTP ${res.status}`);
      }
      router.replace({ pathname: '/processing', params: { id } });
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to save transcript');
    } finally {
      setLoading(false);
      setLoadingMsg('');
    }
  };

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>

        {/* Tab Switcher */}
        <View style={s.tabBar}>
          <TouchableOpacity
            testID="tab-audio"
            style={[s.tabBtn, activeTab === 'audio' && s.tabBtnActive]}
            onPress={() => setActiveTab('audio')}
          >
            <Mic size={16} color={activeTab === 'audio' ? C.gold : C.textSecondary} strokeWidth={1.5} />
            <Text style={[s.tabText, activeTab === 'audio' && s.tabTextActive]}>Upload Audio</Text>
          </TouchableOpacity>
          <TouchableOpacity
            testID="tab-text"
            style={[s.tabBtn, activeTab === 'text' && s.tabBtnActive]}
            onPress={() => setActiveTab('text')}
          >
            <FileText size={16} color={activeTab === 'text' ? C.gold : C.textSecondary} strokeWidth={1.5} />
            <Text style={[s.tabText, activeTab === 'text' && s.tabTextActive]}>Paste Transcript</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

          {activeTab === 'audio' ? (
            <View style={s.content}>
              <Text style={s.infoText}>
                Upload an audio recording of the consultation. Our AI will automatically transcribe it using Whisper.
              </Text>

              {/* Upload Zone */}
              <TouchableOpacity
                testID="audio-upload-btn"
                style={[s.uploadZone, audioFile && s.uploadZoneSuccess]}
                onPress={pickAudio}
                activeOpacity={0.8}
              >
                {audioFile ? (
                  <>
                    <CheckCircle size={40} color={C.gold} strokeWidth={1} />
                    <Text style={s.uploadFileName}>{audioFile.name}</Text>
                    <Text style={s.uploadSubtext}>Tap to change file</Text>
                  </>
                ) : (
                  <>
                    <Upload size={48} color={C.textSecondary} strokeWidth={1} />
                    <Text style={s.uploadTitle}>Select Audio File</Text>
                    <Text style={s.uploadSubtext}>MP3, WAV, M4A, MP4, WEBM</Text>
                    <Text style={s.uploadLimit}>Max 25 MB</Text>
                  </>
                )}
              </TouchableOpacity>

              {audioFile && (
                <View style={s.fileInfo}>
                  <Mic size={16} color={C.gold} strokeWidth={1.5} />
                  <Text style={s.fileInfoText} numberOfLines={1}>{audioFile.name}</Text>
                  <TouchableOpacity testID="clear-audio-btn" onPress={() => setAudioFile(null)}>
                    <Trash2 size={16} color="#805060" strokeWidth={1.5} />
                  </TouchableOpacity>
                </View>
              )}

              <TouchableOpacity
                testID="transcribe-btn"
                style={[s.actionBtn, (!audioFile || loading) && s.actionBtnDisabled]}
                onPress={transcribeAudio}
                disabled={!audioFile || loading}
                activeOpacity={0.85}
              >
                {loading ? (
                  <View style={s.loadingRow}>
                    <ActivityIndicator color={C.maroonDark} size="small" />
                    <Text style={s.actionBtnText}>{loadingMsg}</Text>
                  </View>
                ) : (
                  <>
                    <Mic size={18} color={C.maroonDark} strokeWidth={2} />
                    <Text style={s.actionBtnText}>Transcribe & Continue</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          ) : (
            <View style={s.content}>
              <Text style={s.infoText}>
                Paste the full transcript of the consultation below. The AI will process it to generate the structured report.
              </Text>

              <TextInput
                testID="transcript-text-input"
                style={s.transcriptInput}
                placeholder="Paste the full consultation transcript here...

Include everything from the call — client's concerns, your observations, questions asked, answers given, and any recommendations discussed."
                placeholderTextColor={C.textSecondary}
                value={transcript}
                onChangeText={setTranscript}
                multiline
                textAlignVertical="top"
              />

              {transcript.length > 0 && (
                <Text style={s.charCount}>{transcript.length} characters</Text>
              )}

              <TouchableOpacity
                testID="save-transcript-btn"
                style={[s.actionBtn, (!transcript.trim() || loading) && s.actionBtnDisabled]}
                onPress={saveTextTranscript}
                disabled={!transcript.trim() || loading}
                activeOpacity={0.85}
              >
                {loading ? (
                  <View style={s.loadingRow}>
                    <ActivityIndicator color={C.maroonDark} size="small" />
                    <Text style={s.actionBtnText}>{loadingMsg}</Text>
                  </View>
                ) : (
                  <>
                    <Text style={s.actionBtnText}>Generate Report</Text>
                    <ChevronRight size={20} color={C.maroonDark} strokeWidth={2} />
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.appBg },
  tabBar: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: C.borderSubtle, marginHorizontal: 16, marginTop: 8 },
  tabBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14 },
  tabBtnActive: { borderBottomWidth: 2, borderBottomColor: C.gold },
  tabText: { fontSize: 14, color: C.textSecondary, fontWeight: '500' },
  tabTextActive: { color: C.gold, fontWeight: '600' },
  scroll: { flex: 1 },
  content: { padding: 16 },
  infoText: { fontSize: 13, color: C.textSecondary, lineHeight: 20, marginBottom: 20, backgroundColor: C.cardBg, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: C.borderSubtle },
  uploadZone: { borderWidth: 2, borderColor: C.borderSubtle, borderStyle: 'dashed', borderRadius: 16, padding: 40, alignItems: 'center', gap: 10, backgroundColor: C.cardBg, marginBottom: 16 },
  uploadZoneSuccess: { borderColor: C.gold, borderStyle: 'solid' },
  uploadTitle: { fontSize: 18, color: C.textPrimary, fontFamily: 'Georgia', marginTop: 8 },
  uploadFileName: { fontSize: 16, color: C.gold, fontFamily: 'Georgia', textAlign: 'center' },
  uploadSubtext: { fontSize: 12, color: C.textSecondary, textAlign: 'center' },
  uploadLimit: { fontSize: 11, color: '#805060', marginTop: 4 },
  fileInfo: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.sheetBg, padding: 12, borderRadius: 10, marginBottom: 16, borderWidth: 1, borderColor: C.borderSubtle },
  fileInfoText: { flex: 1, fontSize: 13, color: C.textSecondary },
  transcriptInput: { backgroundColor: C.sheetBg, borderRadius: 14, borderWidth: 1, borderColor: C.borderSubtle, padding: 16, color: C.textPrimary, fontSize: 14, minHeight: 280, lineHeight: 22, marginBottom: 8 },
  charCount: { fontSize: 11, color: C.textSecondary, textAlign: 'right', marginBottom: 16 },
  actionBtn: { backgroundColor: C.gold, borderRadius: 14, paddingVertical: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 8, shadowColor: C.gold, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 6 },
  actionBtnDisabled: { backgroundColor: C.sheetBg, shadowOpacity: 0 },
  actionBtnText: { fontSize: 15, fontWeight: '700', color: C.maroonDark },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
