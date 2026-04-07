import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TextInput, ScrollView, TouchableOpacity,
  StyleSheet, SafeAreaView, KeyboardAvoidingView, Platform,
  Alert, ActivityIndicator, Animated, Easing,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import { Audio } from 'expo-av';
import { Mic, FileText, Upload, CheckCircle, ChevronRight, Trash2, Square, Circle } from 'lucide-react-native';

const C = {
  appBg: '#12080A', cardBg: '#1F0F13', sheetBg: '#2A141A',
  maroon: '#800020', maroonDark: '#4A0413',
  gold: '#D4AF37', goldLight: '#F3E5AB',
  textPrimary: '#F8EBD8', textSecondary: '#C2B29D',
  borderSubtle: 'rgba(212, 175, 55, 0.15)', borderStrong: 'rgba(212, 175, 55, 0.5)',
  recordRed: '#D32F2F',
};

const API = process.env.EXPO_PUBLIC_BACKEND_URL;

type Tab = 'record' | 'upload' | 'text';

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

export default function TranscriptInputScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<Tab>('record');
  const [transcript, setTranscript] = useState('');
  const [audioFile, setAudioFile] = useState<{ name: string; uri: string; type: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState('');

  // Recording state
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [recordedUri, setRecordedUri] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Pulsing animation for record button
  useEffect(() => {
    if (isRecording) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.2, duration: 600, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
        ])
      ).start();
    } else {
      pulseAnim.stopAnimation();
      pulseAnim.setValue(1);
    }
  }, [isRecording]);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, []);

  const startRecording = async () => {
    try {
      const { granted } = await Audio.requestPermissionsAsync();
      if (!granted) {
        Alert.alert('Microphone Permission Required', 'Please allow microphone access in Settings to record consultations.');
        return;
      }
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      const { recording: rec } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      setRecording(rec);
      setIsRecording(true);
      setRecordingDuration(0);
      setRecordedUri(null);
      timerRef.current = setInterval(() => {
        setRecordingDuration(d => d + 1);
      }, 1000);
    } catch (e: any) {
      Alert.alert('Recording Error', e.message || 'Could not start recording');
    }
  };

  const stopRecording = async () => {
    if (!recording) return;
    try {
      if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
      await recording.stopAndUnloadAsync();
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
      const uri = recording.getURI();
      setRecordedUri(uri);
      setRecording(null);
      setIsRecording(false);
    } catch (e: any) {
      Alert.alert('Stop Error', e.message);
    }
  };

  const transcribeRecording = async () => {
    if (!recordedUri) return;
    setLoading(true);
    setLoadingMsg('Transcribing with Whisper AI...');
    try {
      const formData = new FormData();
      formData.append('audio', {
        uri: recordedUri,
        type: 'audio/m4a',
        name: 'consultation_recording.m4a',
      } as any);
      const res = await fetch(`${API}/api/consultations/${id}/transcribe`, {
        method: 'POST',
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `HTTP ${res.status}`);
      }
      router.replace({ pathname: '/processing', params: { id } });
    } catch (e: any) {
      Alert.alert('Transcription Failed', e.message || 'Please try again');
    } finally {
      setLoading(false);
      setLoadingMsg('');
    }
  };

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
      router.replace({ pathname: '/processing', params: { id } });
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

  const TABS: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: 'record', label: 'Record', icon: <Circle size={15} color={activeTab === 'record' ? C.gold : C.textSecondary} strokeWidth={1.5} /> },
    { key: 'upload', label: 'Upload', icon: <Upload size={15} color={activeTab === 'upload' ? C.gold : C.textSecondary} strokeWidth={1.5} /> },
    { key: 'text', label: 'Transcript', icon: <FileText size={15} color={activeTab === 'text' ? C.gold : C.textSecondary} strokeWidth={1.5} /> },
  ];

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        {/* Tab Switcher */}
        <View style={s.tabBar}>
          {TABS.map(tab => (
            <TouchableOpacity
              testID={`tab-${tab.key}`}
              key={tab.key}
              style={[s.tabBtn, activeTab === tab.key && s.tabBtnActive]}
              onPress={() => setActiveTab(tab.key)}
            >
              {tab.icon}
              <Text style={[s.tabText, activeTab === tab.key && s.tabTextActive]}>{tab.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <ScrollView style={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

          {/* ─── RECORD TAB ─── */}
          {activeTab === 'record' && (
            <View style={s.content}>
              <Text style={s.infoText}>
                Tap the record button to start capturing your consultation. The audio will be automatically transcribed using Whisper AI.
              </Text>

              {/* Record Button */}
              <View style={s.recordCenter}>
                {isRecording ? (
                  <>
                    {/* Pulse rings */}
                    <Animated.View style={[s.pulseRing, { transform: [{ scale: pulseAnim }] }]} />
                    <TouchableOpacity testID="stop-recording-btn" style={s.stopBtn} onPress={stopRecording} activeOpacity={0.85}>
                      <Square size={28} color="#FFFFFF" strokeWidth={2} fill="#FFFFFF" />
                    </TouchableOpacity>
                  </>
                ) : (
                  <TouchableOpacity
                    testID="start-recording-btn"
                    style={[s.recordBtn, recordedUri && s.recordBtnDone]}
                    onPress={recordedUri ? () => setRecordedUri(null) : startRecording}
                    activeOpacity={0.85}
                  >
                    <Mic size={40} color="#FFFFFF" strokeWidth={1.5} />
                  </TouchableOpacity>
                )}
              </View>

              {/* Timer */}
              {isRecording && (
                <View style={s.timerRow} testID="recording-timer">
                  <View style={s.timerDot} />
                  <Text style={s.timerText}>{formatDuration(recordingDuration)}</Text>
                  <Text style={s.timerLabel}>Recording in progress...</Text>
                </View>
              )}

              {/* Recorded result */}
              {recordedUri && !isRecording && (
                <View style={s.recordedCard} testID="recorded-card">
                  <CheckCircle size={20} color={C.gold} strokeWidth={1.5} />
                  <View style={s.recordedInfo}>
                    <Text style={s.recordedTitle}>Recording Complete</Text>
                    <Text style={s.recordedDuration}>{formatDuration(recordingDuration)} recorded</Text>
                  </View>
                  <TouchableOpacity testID="clear-recording-btn" onPress={() => { setRecordedUri(null); setRecordingDuration(0); }}>
                    <Trash2 size={16} color="#805060" strokeWidth={1.5} />
                  </TouchableOpacity>
                </View>
              )}

              {/* Instructions when idle */}
              {!isRecording && !recordedUri && (
                <Text style={s.recordHint}>Tap the microphone to start recording</Text>
              )}

              {/* Transcribe Button */}
              <TouchableOpacity
                testID="transcribe-recording-btn"
                style={[s.actionBtn, (!recordedUri || loading) && s.actionBtnDisabled]}
                onPress={transcribeRecording}
                disabled={!recordedUri || loading}
                activeOpacity={0.85}
              >
                {loading ? (
                  <View style={s.loadingRow}>
                    <ActivityIndicator color={C.maroonDark} size="small" />
                    <Text style={[s.actionBtnText, { color: C.textSecondary }]}>{loadingMsg}</Text>
                  </View>
                ) : (
                  <>
                    <Mic size={18} color={C.maroonDark} strokeWidth={2} />
                    <Text style={s.actionBtnText}>Transcribe & Generate Report</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}

          {/* ─── UPLOAD TAB ─── */}
          {activeTab === 'upload' && (
            <View style={s.content}>
              <Text style={s.infoText}>
                Upload a pre-recorded audio file. Supports MP3, WAV, M4A, MP4 (max 25MB).
              </Text>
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
                    <Text style={s.uploadSubtext}>MP3 · WAV · M4A · MP4 · WEBM</Text>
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
                testID="transcribe-upload-btn"
                style={[s.actionBtn, (!audioFile || loading) && s.actionBtnDisabled]}
                onPress={transcribeAudio}
                disabled={!audioFile || loading}
                activeOpacity={0.85}
              >
                {loading ? (
                  <View style={s.loadingRow}>
                    <ActivityIndicator color={C.maroonDark} size="small" />
                    <Text style={[s.actionBtnText, { color: C.textSecondary }]}>{loadingMsg}</Text>
                  </View>
                ) : (
                  <>
                    <Mic size={18} color={C.maroonDark} strokeWidth={2} />
                    <Text style={s.actionBtnText}>Transcribe & Continue</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}

          {/* ─── TEXT TAB ─── */}
          {activeTab === 'text' && (
            <View style={s.content}>
              <Text style={s.infoText}>
                Paste the full consultation transcript. The AI will transform it into a premium structured report.
              </Text>
              <TextInput
                testID="transcript-text-input"
                style={s.transcriptInput}
                placeholder="Paste the full consultation transcript here..."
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
                    <Text style={[s.actionBtnText, { color: C.textSecondary }]}>{loadingMsg}</Text>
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
  tabBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 14 },
  tabBtnActive: { borderBottomWidth: 2, borderBottomColor: C.gold },
  tabText: { fontSize: 13, color: C.textSecondary, fontWeight: '500' },
  tabTextActive: { color: C.gold, fontWeight: '600' },
  scroll: { flex: 1 },
  content: { padding: 16 },
  infoText: { fontSize: 13, color: C.textSecondary, lineHeight: 20, marginBottom: 24, backgroundColor: C.cardBg, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: C.borderSubtle },
  // Recording
  recordCenter: { alignItems: 'center', justifyContent: 'center', paddingVertical: 16, position: 'relative', height: 160 },
  pulseRing: { position: 'absolute', width: 130, height: 130, borderRadius: 65, borderWidth: 2, borderColor: C.recordRed, opacity: 0.4 },
  recordBtn: { width: 100, height: 100, borderRadius: 50, backgroundColor: C.recordRed, alignItems: 'center', justifyContent: 'center', shadowColor: C.recordRed, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.5, shadowRadius: 12, elevation: 8 },
  recordBtnDone: { backgroundColor: C.sheetBg, shadowOpacity: 0 },
  stopBtn: { width: 100, height: 100, borderRadius: 50, backgroundColor: C.recordRed, alignItems: 'center', justifyContent: 'center', shadowColor: C.recordRed, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.6, shadowRadius: 16, elevation: 10 },
  timerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center', marginTop: 12, marginBottom: 16 },
  timerDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.recordRed },
  timerText: { fontSize: 28, color: C.textPrimary, fontFamily: 'Georgia', fontWeight: '700' },
  timerLabel: { fontSize: 12, color: C.textSecondary },
  recordedCard: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.sheetBg, padding: 14, borderRadius: 12, marginBottom: 16, borderWidth: 1, borderColor: C.borderStrong },
  recordedInfo: { flex: 1 },
  recordedTitle: { fontSize: 14, color: C.textPrimary, fontWeight: '600' },
  recordedDuration: { fontSize: 12, color: C.gold, marginTop: 2 },
  recordHint: { textAlign: 'center', color: C.textSecondary, fontSize: 13, marginTop: 8, marginBottom: 20 },
  // Upload
  uploadZone: { borderWidth: 2, borderColor: C.borderSubtle, borderStyle: 'dashed', borderRadius: 16, padding: 40, alignItems: 'center', gap: 10, backgroundColor: C.cardBg, marginBottom: 16 },
  uploadZoneSuccess: { borderColor: C.gold, borderStyle: 'solid' },
  uploadTitle: { fontSize: 18, color: C.textPrimary, fontFamily: 'Georgia', marginTop: 8 },
  uploadFileName: { fontSize: 16, color: C.gold, fontFamily: 'Georgia', textAlign: 'center' },
  uploadSubtext: { fontSize: 12, color: C.textSecondary, textAlign: 'center' },
  fileInfo: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.sheetBg, padding: 12, borderRadius: 10, marginBottom: 16, borderWidth: 1, borderColor: C.borderSubtle },
  fileInfoText: { flex: 1, fontSize: 13, color: C.textSecondary },
  // Text
  transcriptInput: { backgroundColor: C.sheetBg, borderRadius: 14, borderWidth: 1, borderColor: C.borderSubtle, padding: 16, color: C.textPrimary, fontSize: 14, minHeight: 280, lineHeight: 22, marginBottom: 8 },
  charCount: { fontSize: 11, color: C.textSecondary, textAlign: 'right', marginBottom: 16 },
  // Shared
  actionBtn: { backgroundColor: C.gold, borderRadius: 14, paddingVertical: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 8, shadowColor: C.gold, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 6 },
  actionBtnDisabled: { backgroundColor: C.sheetBg, shadowOpacity: 0 },
  actionBtnText: { fontSize: 15, fontWeight: '700', color: C.maroonDark },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
