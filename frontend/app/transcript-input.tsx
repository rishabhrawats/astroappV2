import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TextInput, ScrollView, TouchableOpacity,
  StyleSheet, SafeAreaView, KeyboardAvoidingView, Platform,
  Alert, ActivityIndicator, Animated,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import {
  useAudioRecorder,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
} from 'expo-audio';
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
const IS_WEB = Platform.OS === 'web';

type Tab = 'record' | 'upload' | 'text';

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

// Custom alert that works on web + native
function showAlert(title: string, message?: string) {
  if (IS_WEB && typeof window !== 'undefined') {
    window.alert(message ? `${title}\n\n${message}` : title);
  } else {
    Alert.alert(title, message);
  }
}

export default function TranscriptInputScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<Tab>('record');
  const [transcript, setTranscript] = useState('');
  const [audioFile, setAudioFile] = useState<{ name: string; uri: string; type: string; blob?: Blob } | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState('');

  // ─── Native recording (expo-audio) ───
  const nativeRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  // ─── Web recording (MediaRecorder API) ───
  const webRecorderRef = useRef<MediaRecorder | null>(null);
  const webStreamRef = useRef<MediaStream | null>(null);
  const webChunksRef = useRef<Blob[]>([]);

  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [recordedUri, setRecordedUri] = useState<string | null>(null);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedMime, setRecordedMime] = useState<string>('audio/m4a');
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Pulsing animation while recording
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
  }, [isRecording, pulseAnim]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (webStreamRef.current) {
        webStreamRef.current.getTracks().forEach(t => t.stop());
      }
    };
  }, []);

  const startTimer = () => {
    setRecordingDuration(0);
    timerRef.current = setInterval(() => {
      setRecordingDuration(d => d + 1);
    }, 1000);
  };

  const stopTimer = () => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
  };

  // ─── Start recording ───
  const startRecording = async () => {
    try {
      setRecordedUri(null);
      setRecordedBlob(null);

      if (IS_WEB) {
        // Browser MediaRecorder API
        if (!navigator.mediaDevices?.getUserMedia) {
          showAlert('Recording Not Supported', 'Your browser does not support audio recording.');
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        webStreamRef.current = stream;
        webChunksRef.current = [];
        // Pick supported mime type
        const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
        const mime = candidates.find(m => (window as any).MediaRecorder && (window as any).MediaRecorder.isTypeSupported(m)) || '';
        const mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        mr.ondataavailable = (e: BlobEvent) => {
          if (e.data && e.data.size > 0) webChunksRef.current.push(e.data);
        };
        mr.onstop = () => {
          const blob = new Blob(webChunksRef.current, { type: mr.mimeType || 'audio/webm' });
          const url = URL.createObjectURL(blob);
          setRecordedBlob(blob);
          setRecordedUri(url);
          setRecordedMime(blob.type || 'audio/webm');
          if (webStreamRef.current) {
            webStreamRef.current.getTracks().forEach(t => t.stop());
            webStreamRef.current = null;
          }
        };
        mr.start(250);
        webRecorderRef.current = mr;
        setIsRecording(true);
        startTimer();
      } else {
        // expo-audio (iOS / Android)
        const perm = await requestRecordingPermissionsAsync();
        if (!perm.granted) {
          showAlert(
            'Microphone Permission Required',
            'Please allow microphone access to record consultations.'
          );
          return;
        }
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
        await nativeRecorder.prepareToRecordAsync();
        nativeRecorder.record();
        setRecordedMime('audio/m4a');
        setIsRecording(true);
        startTimer();
      }
    } catch (e: any) {
      console.error('Recording start error:', e);
      showAlert('Recording Error', e?.message || 'Could not start recording');
      setIsRecording(false);
      stopTimer();
    }
  };

  // ─── Stop recording ───
  const stopRecording = async () => {
    try {
      stopTimer();
      if (IS_WEB) {
        const mr = webRecorderRef.current;
        if (mr && mr.state !== 'inactive') {
          mr.stop();
        }
        webRecorderRef.current = null;
        setIsRecording(false);
      } else {
        await nativeRecorder.stop();
        const uri = nativeRecorder.uri;
        if (uri) setRecordedUri(uri);
        await setAudioModeAsync({ allowsRecording: false });
        setIsRecording(false);
      }
    } catch (e: any) {
      console.error('Recording stop error:', e);
      showAlert('Stop Error', e?.message || 'Could not stop recording');
      setIsRecording(false);
    }
  };

  // ─── Upload recording to backend ───
  const transcribeRecording = async () => {
    if (!recordedUri && !recordedBlob) return;
    setLoading(true);
    setLoadingMsg('Transcribing with Gemini AI...');
    try {
      const formData = new FormData();
      if (IS_WEB && recordedBlob) {
        const ext = recordedMime.includes('webm') ? 'webm' : recordedMime.includes('mp4') ? 'mp4' : 'ogg';
        const file = new File([recordedBlob], `consultation_recording.${ext}`, { type: recordedMime });
        formData.append('audio', file);
      } else if (recordedUri) {
        formData.append('audio', {
          uri: recordedUri,
          type: recordedMime || 'audio/m4a',
          name: 'consultation_recording.m4a',
        } as any);
      }
      const res = await fetch(`${API}/api/consultations/${id}/transcribe`, {
        method: 'POST',
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || `HTTP ${res.status}`);
      }
      router.replace({ pathname: '/processing', params: { id } });
    } catch (e: any) {
      showAlert('Transcription Failed', e?.message || 'Please try again');
    } finally {
      setLoading(false);
      setLoadingMsg('');
    }
  };

  // ─── Upload tab ───
  const pickAudio = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['audio/*'],
        copyToCacheDirectory: true,
      });
      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];
        let blob: Blob | undefined;
        if (IS_WEB && (asset as any).file) {
          blob = (asset as any).file as Blob;
        }
        setAudioFile({
          name: asset.name,
          uri: asset.uri,
          type: asset.mimeType || 'audio/mpeg',
          blob,
        });
      }
    } catch (e) {
      showAlert('Error', 'Could not pick audio file');
    }
  };

  const transcribeAudio = async () => {
    if (!audioFile) { showAlert('No File', 'Please select an audio file first'); return; }
    setLoading(true);
    setLoadingMsg('Transcribing audio with Gemini AI...');
    try {
      const formData = new FormData();
      if (IS_WEB && audioFile.blob) {
        const file = new File([audioFile.blob], audioFile.name, { type: audioFile.type });
        formData.append('audio', file);
      } else {
        formData.append('audio', { uri: audioFile.uri, type: audioFile.type, name: audioFile.name } as any);
      }
      const res = await fetch(`${API}/api/consultations/${id}/transcribe`, {
        method: 'POST',
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || `HTTP ${res.status}`);
      }
      router.replace({ pathname: '/processing', params: { id } });
    } catch (e: any) {
      showAlert('Transcription Failed', e?.message || 'Please try again');
    } finally {
      setLoading(false);
      setLoadingMsg('');
    }
  };

  // ─── Text tab ───
  const saveTextTranscript = async () => {
    if (!transcript.trim()) { showAlert('Empty', 'Please enter the transcript text'); return; }
    if (transcript.trim().length < 20) { showAlert('Too Short', 'Please enter a more complete transcript'); return; }
    setLoading(true);
    setLoadingMsg('Saving transcript...');
    try {
      const res = await fetch(`${API}/api/consultations/${id}/save-transcript`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript: transcript.trim() }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || `HTTP ${res.status}`);
      }
      router.replace({ pathname: '/processing', params: { id } });
    } catch (e: any) {
      showAlert('Error', e?.message || 'Failed to save transcript');
    } finally {
      setLoading(false);
      setLoadingMsg('');
    }
  };

  const clearRecording = () => {
    if (IS_WEB && recordedUri && recordedUri.startsWith('blob:')) {
      URL.revokeObjectURL(recordedUri);
    }
    setRecordedUri(null);
    setRecordedBlob(null);
    setRecordingDuration(0);
  };

  const TABS: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: 'record', label: 'Record', icon: <Circle size={15} color={activeTab === 'record' ? C.gold : C.textSecondary} strokeWidth={1.5} /> },
    { key: 'upload', label: 'Upload', icon: <Upload size={15} color={activeTab === 'upload' ? C.gold : C.textSecondary} strokeWidth={1.5} /> },
    { key: 'text', label: 'Transcript', icon: <FileText size={15} color={activeTab === 'text' ? C.gold : C.textSecondary} strokeWidth={1.5} /> },
  ];

  const hasRecording = Boolean(recordedUri || recordedBlob);

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={s.maxWidthWrap}>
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
                  Tap the record button to start capturing your consultation. The audio will be transcribed using Gemini AI.
                  {IS_WEB ? ' (Browser-based recording)' : ''}
                </Text>

                <View style={s.recordCenter}>
                  {isRecording ? (
                    <>
                      <Animated.View style={[s.pulseRing, { transform: [{ scale: pulseAnim }] }]} />
                      <TouchableOpacity testID="stop-recording-btn" style={s.stopBtn} onPress={stopRecording} activeOpacity={0.85}>
                        <Square size={28} color="#FFFFFF" strokeWidth={2} fill="#FFFFFF" />
                      </TouchableOpacity>
                    </>
                  ) : (
                    <TouchableOpacity
                      testID="start-recording-btn"
                      style={[s.recordBtn, hasRecording && s.recordBtnDone]}
                      onPress={hasRecording ? clearRecording : startRecording}
                      activeOpacity={0.85}
                    >
                      <Mic size={40} color="#FFFFFF" strokeWidth={1.5} />
                    </TouchableOpacity>
                  )}
                </View>

                {isRecording && (
                  <View style={s.timerRow} testID="recording-timer">
                    <View style={s.timerDot} />
                    <Text style={s.timerText}>{formatDuration(recordingDuration)}</Text>
                    <Text style={s.timerLabel}>Recording in progress...</Text>
                  </View>
                )}

                {hasRecording && !isRecording && (
                  <View style={s.recordedCard} testID="recorded-card">
                    <CheckCircle size={20} color={C.gold} strokeWidth={1.5} />
                    <View style={s.recordedInfo}>
                      <Text style={s.recordedTitle}>Recording Complete</Text>
                      <Text style={s.recordedDuration}>{formatDuration(recordingDuration)} recorded</Text>
                    </View>
                    <TouchableOpacity testID="clear-recording-btn" onPress={clearRecording}>
                      <Trash2 size={16} color="#805060" strokeWidth={1.5} />
                    </TouchableOpacity>
                  </View>
                )}

                {!isRecording && !hasRecording && (
                  <Text style={s.recordHint}>Tap the microphone to start recording</Text>
                )}

                <TouchableOpacity
                  testID="transcribe-recording-btn"
                  style={[s.actionBtn, (!hasRecording || loading) && s.actionBtnDisabled]}
                  onPress={transcribeRecording}
                  disabled={!hasRecording || loading}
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
                  Upload a pre-recorded audio file. Supports MP3, WAV, M4A, MP4, WEBM (max ~25MB).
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
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.appBg },
  maxWidthWrap: { flex: 1, width: '100%', maxWidth: 760, alignSelf: 'center' },
  tabBar: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: C.borderSubtle, marginHorizontal: 16, marginTop: 8 },
  tabBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 14 },
  tabBtnActive: { borderBottomWidth: 2, borderBottomColor: C.gold },
  tabText: { fontSize: 13, color: C.textSecondary, fontWeight: '500' },
  tabTextActive: { color: C.gold, fontWeight: '600' },
  scroll: { flex: 1 },
  content: { padding: 16 },
  infoText: { fontSize: 13, color: C.textSecondary, lineHeight: 20, marginBottom: 24, backgroundColor: C.cardBg, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: C.borderSubtle },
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
  uploadZone: { borderWidth: 2, borderColor: C.borderSubtle, borderStyle: 'dashed', borderRadius: 16, padding: 40, alignItems: 'center', gap: 10, backgroundColor: C.cardBg, marginBottom: 16 },
  uploadZoneSuccess: { borderColor: C.gold, borderStyle: 'solid' },
  uploadTitle: { fontSize: 18, color: C.textPrimary, fontFamily: 'Georgia', marginTop: 8 },
  uploadFileName: { fontSize: 16, color: C.gold, fontFamily: 'Georgia', textAlign: 'center' },
  uploadSubtext: { fontSize: 12, color: C.textSecondary, textAlign: 'center' },
  fileInfo: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.sheetBg, padding: 12, borderRadius: 10, marginBottom: 16, borderWidth: 1, borderColor: C.borderSubtle },
  fileInfoText: { flex: 1, fontSize: 13, color: C.textSecondary },
  transcriptInput: { backgroundColor: C.sheetBg, borderRadius: 14, borderWidth: 1, borderColor: C.borderSubtle, padding: 16, color: C.textPrimary, fontSize: 14, minHeight: 280, lineHeight: 22, marginBottom: 8 },
  charCount: { fontSize: 11, color: C.textSecondary, textAlign: 'right', marginBottom: 16 },
  actionBtn: { backgroundColor: C.gold, borderRadius: 14, paddingVertical: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 8, shadowColor: C.gold, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 6 },
  actionBtnDisabled: { backgroundColor: C.sheetBg, shadowOpacity: 0 },
  actionBtnText: { fontSize: 15, fontWeight: '700', color: C.maroonDark },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
