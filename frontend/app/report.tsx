import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  SafeAreaView, ActivityIndicator, Alert, Share,
  Platform, Linking,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { FileText, Download, Share2, BookOpen, Star, Edit2, Mail, MessageCircle, Monitor, ExternalLink, AlertCircle } from 'lucide-react-native';

const C = {
  appBg: '#12080A', cardBg: '#1F0F13', sheetBg: '#2A141A',
  maroon: '#800020', maroonDark: '#4A0413', maroonLight: '#B3002D',
  gold: '#D4AF37', goldLight: '#F3E5AB',
  textPrimary: '#F8EBD8', textSecondary: '#C2B29D',
  borderSubtle: 'rgba(212, 175, 55, 0.15)', borderStrong: 'rgba(212, 175, 55, 0.4)', borderStrong: 'rgba(212, 175, 55, 0.4)',
  // Light/document mode
  docBg: '#FDFBF7', docText: '#1A1516', docTextSec: '#4A3F41',
};

const API = process.env.EXPO_PUBLIC_BACKEND_URL;

interface Consultation {
  id: string; client_name: string; consultation_date: string;
  consultation_type: string; topic: string; priority: string;
  mode: string; status: string; transcript?: string;
  internal_canvas?: string; client_report?: string;
  client_dob?: string; follow_up_date?: string; package_type?: string;
  is_new_client: boolean; notes?: string;
}

function generatePdfHtml(consultation: Consultation): string {
  const report = consultation.client_report || '';
  const formattedReport = report
    .split('\n')
    .map(line => {
      const trimmed = line.trim();
      if (!trimmed) return '<br/>';
      // Section headers (lines with ALL CAPS or end with colon)
      if (/^#{1,3}\s/.test(trimmed)) {
        const text = trimmed.replace(/^#+\s*/, '');
        return `<h2>${text}</h2>`;
      }
      if (/^[A-Z][A-Z\s&/\-:]{5,}:?\s*$/.test(trimmed) || trimmed.endsWith(':')) {
        return `<h3>${trimmed}</h3>`;
      }
      if (trimmed.startsWith('•') || trimmed.startsWith('-') || trimmed.startsWith('*')) {
        return `<li>${trimmed.replace(/^[•\-*]\s*/, '')}</li>`;
      }
      return `<p>${trimmed}</p>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: Georgia, 'Times New Roman', serif;
      background: #FDFBF7;
      color: #1A1516;
      padding: 40px;
      line-height: 1.7;
    }
    .cover {
      text-align: center;
      padding: 48px 24px;
      border: 2px solid #D4AF37;
      border-radius: 4px;
      margin-bottom: 48px;
      background: linear-gradient(135deg, #12080A 0%, #2A141A 100%);
    }
    .cover-logo {
      font-size: 13px;
      color: #D4AF37;
      letter-spacing: 3px;
      text-transform: uppercase;
      margin-bottom: 16px;
      font-family: Arial, sans-serif;
    }
    .cover-title {
      font-size: 32px;
      color: #F8EBD8;
      margin-bottom: 8px;
      font-weight: bold;
    }
    .cover-subtitle {
      font-size: 16px;
      color: #C2B29D;
      font-style: italic;
      margin-bottom: 32px;
    }
    .cover-divider {
      width: 60px;
      height: 2px;
      background: #D4AF37;
      margin: 0 auto 24px;
    }
    .cover-detail {
      font-size: 15px;
      color: #D4AF37;
      margin-bottom: 6px;
      font-family: Arial, sans-serif;
    }
    .cover-detail span {
      color: #F8EBD8;
    }
    .section {
      margin-bottom: 32px;
      padding-bottom: 24px;
      border-bottom: 1px solid rgba(212, 175, 55, 0.2);
    }
    h2 {
      font-size: 20px;
      color: #800020;
      margin-bottom: 12px;
      margin-top: 24px;
      border-left: 4px solid #D4AF37;
      padding-left: 12px;
    }
    h3 {
      font-size: 16px;
      color: #800020;
      margin-bottom: 8px;
      margin-top: 16px;
      font-style: italic;
    }
    p {
      font-size: 14px;
      color: #1A1516;
      margin-bottom: 10px;
      text-align: justify;
    }
    li {
      font-size: 14px;
      color: #1A1516;
      margin-bottom: 6px;
      margin-left: 20px;
      list-style: disc;
    }
    .footer {
      margin-top: 48px;
      text-align: center;
      padding-top: 24px;
      border-top: 2px solid #D4AF37;
    }
    .footer p {
      font-size: 12px;
      color: #4A3F41;
      text-align: center;
    }
    .gold-line {
      width: 100%;
      height: 1px;
      background: linear-gradient(to right, transparent, #D4AF37, transparent);
      margin: 24px 0;
    }
  </style>
</head>
<body>
  <div class="cover">
    <div class="cover-logo">✦ Astrologer Richa Pathak ✦</div>
    <div class="cover-title">Consultation Summary Report</div>
    <div class="cover-subtitle">Premium Advisory Document</div>
    <div class="cover-divider"></div>
    <div class="cover-detail">Client: <span>${consultation.client_name}</span></div>
    <div class="cover-detail">Date: <span>${consultation.consultation_date}</span></div>
    <div class="cover-detail">Type: <span>${consultation.consultation_type}</span></div>
    ${consultation.client_dob ? `<div class="cover-detail">Date of Birth: <span>${consultation.client_dob}</span></div>` : ''}
    ${consultation.follow_up_date ? `<div class="cover-detail">Follow-up: <span>${consultation.follow_up_date}</span></div>` : ''}
  </div>

  <div class="gold-line"></div>
  ${formattedReport}
  <div class="gold-line"></div>

  <div class="footer">
    <p>This report has been prepared exclusively for ${consultation.client_name}</p>
    <p>Consultation conducted by Astrologer Richa Pathak</p>
    <p style="color: #D4AF37; margin-top: 8px;">✦ Confidential Advisory Document ✦</p>
  </div>
</body>
</html>`;
}

function CanvasSection({ title, content }: { title: string; content: string }) {
  return (
    <View style={s.canvasSection}>
      <Text style={s.canvasSectionTitle}>{title}</Text>
      <Text style={s.canvasContent}>{content}</Text>
    </View>
  );
}

export default function ReportScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [consultation, setConsultation] = useState<Consultation | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'canvas' | 'report'>('report');
  const [exporting, setExporting] = useState(false);
  const [generatingPresentation, setGeneratingPresentation] = useState(false);
  const [presentationUrl, setPresentationUrl] = useState<string | null>(null);
  const [exportUrl, setExportUrl] = useState<string | null>(null);
  const [presentationError, setPresentationError] = useState('');

  useEffect(() => {
    if (!id) return;
    fetch(`${API}/api/consultations/${id}`)
      .then(r => r.json())
      .then(data => {
        setConsultation(data);
        // Restore any previously generated presentation
        if (data.presentation_url) setPresentationUrl(data.presentation_url);
        if (data.presentation_export_url) setExportUrl(data.presentation_export_url);
      })
      .catch(e => Alert.alert('Error', 'Failed to load report'))
      .finally(() => setLoading(false));
  }, [id]);

  const generatePresentation = async () => {
    if (!consultation) return;
    setPresentationError('');
    setGeneratingPresentation(true);
    try {
      const res = await fetch(`${API}/api/consultations/${id}/generate-presentation`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || `HTTP ${res.status}`);
      setPresentationUrl(data.gammaUrl);
      setExportUrl(data.exportUrl);
      // Auto-open in browser
      if (data.gammaUrl) await Linking.openURL(data.gammaUrl);
    } catch (e: any) {
      setPresentationError(e.message || 'Presentation generation failed');
    } finally {
      setGeneratingPresentation(false);
    }
  };

  const exportPdf = async () => {
    if (!consultation) return;
    setExporting(true);
    try {
      const html = generatePdfHtml(consultation);
      const { uri } = await Print.printToFileAsync({ html, base64: false });
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: `${consultation.client_name} - Consultation Report`,
        });
      } else {
        Alert.alert('PDF Created', `Report saved to: ${uri}`);
      }
    } catch (e: any) {
      Alert.alert('Export Failed', e.message || 'Could not export PDF');
    } finally {
      setExporting(false);
    }
  };

  const shareWhatsApp = async () => {
    if (!consultation?.client_report) return;
    const msg = encodeURIComponent(
      `*Consultation Report – ${consultation.client_name}*\n*Date:* ${consultation.consultation_date}\n*Type:* ${consultation.consultation_type}\n\n${consultation.client_report?.slice(0, 1500)}...`
    );
    const url = `whatsapp://send?text=${msg}`;
    const canOpen = await Linking.canOpenURL(url);
    if (canOpen) {
      await Linking.openURL(url);
    } else {
      Alert.alert('WhatsApp Not Found', 'WhatsApp is not installed. Use the Share button instead.');
    }
  };

  const shareEmail = async () => {
    if (!consultation?.client_report) return;
    const subject = encodeURIComponent(`Consultation Report – ${consultation.client_name}`);
    const body = encodeURIComponent(
      `Dear ${consultation.client_name},\n\nPlease find below your consultation report from Astrologer Richa Pathak.\n\n${consultation.client_report}`
    );
    await Linking.openURL(`mailto:?subject=${subject}&body=${body}`);
  };

  const shareText = async () => {
    if (!consultation?.client_report) return;
    try {
      await Share.share({
        message: `Consultation Report – ${consultation.client_name}\n\n${consultation.client_report}`,
        title: `${consultation.client_name} – Report`,
      });
    } catch (e) {}
  };

  if (loading) {
    return (
      <SafeAreaView style={s.safe}>
        <ActivityIndicator color={C.gold} style={{ flex: 1 }} />
      </SafeAreaView>
    );
  }

  if (!consultation) {
    return (
      <SafeAreaView style={s.safe}>
        <View style={s.errorState}>
          <Text style={s.errorText}>Report not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[s.safe, activeTab === 'report' && s.safeLight]} testID="report-screen">

      {/* Header Info */}
      <View style={[s.reportHeader, activeTab === 'report' && s.reportHeaderLight]}>
        <View>
          <Text style={[s.clientNameH, activeTab === 'report' && s.clientNameLight]}>
            {consultation.client_name}
          </Text>
          <Text style={[s.metaText, activeTab === 'report' && s.metaTextLight]}>
            {consultation.consultation_type} · {consultation.consultation_date}
          </Text>
        </View>
        <View style={s.headerActions}>
          <TouchableOpacity testID="whatsapp-share-btn" onPress={shareWhatsApp} style={s.iconBtn}>
            <MessageCircle size={17} color="#25D366" strokeWidth={1.5} />
          </TouchableOpacity>
          <TouchableOpacity testID="email-share-btn" onPress={shareEmail} style={s.iconBtn}>
            <Mail size={17} color={C.textSecondary} strokeWidth={1.5} />
          </TouchableOpacity>
          <TouchableOpacity testID="share-text-btn" onPress={shareText} style={s.iconBtn}>
            <Share2 size={17} color={C.gold} strokeWidth={1.5} />
          </TouchableOpacity>
          <TouchableOpacity
            testID="edit-consultation-btn"
            onPress={() => router.push({ pathname: '/edit-consultation', params: { id } })}
            style={s.iconBtn}
          >
            <Edit2 size={17} color={C.textSecondary} strokeWidth={1.5} />
          </TouchableOpacity>
          <TouchableOpacity
            testID="export-pdf-btn"
            onPress={exportPdf}
            style={[s.pdfBtn, exporting && { opacity: 0.6 }]}
            disabled={exporting}
          >
            {exporting ? (
              <ActivityIndicator color={C.maroonDark} size="small" />
            ) : (
              <>
                <Download size={14} color={C.maroonDark} strokeWidth={2} />
                <Text style={s.pdfBtnText}>PDF</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* Gamma Presentation Card */}
      <View style={[s.gammaCard, activeTab === 'report' && s.gammaCardLight]}>
        {presentationUrl ? (
          <View style={s.gammaReady} testID="presentation-ready">
            <View style={s.gammaReadyLeft}>
              <Monitor size={18} color={C.gold} strokeWidth={1.5} />
              <View>
                <Text style={s.gammaReadyTitle}>Presentation Ready</Text>
                <Text style={s.gammaReadySub}>Gamma AI · 10 slides</Text>
              </View>
            </View>
            <View style={s.gammaReadyActions}>
              <TouchableOpacity testID="open-gamma-btn" style={s.gammaOpenBtn} onPress={() => Linking.openURL(presentationUrl!)} activeOpacity={0.85}>
                <ExternalLink size={13} color={C.maroonDark} strokeWidth={2} />
                <Text style={s.gammaOpenBtnText}>Open</Text>
              </TouchableOpacity>
              {exportUrl ? (
                <TouchableOpacity testID="download-pptx-btn" style={s.gammaPptxBtn} onPress={() => Linking.openURL(exportUrl!)} activeOpacity={0.85}>
                  <Download size={13} color={C.gold} strokeWidth={2} />
                  <Text style={s.gammaPptxBtnText}>PPTX</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity testID="regenerate-presentation-btn" style={s.gammaRegenBtn} onPress={generatePresentation} disabled={generatingPresentation}>
                <Text style={s.gammaRegenText}>↻</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : generatingPresentation ? (
          <View style={s.gammaGenerating} testID="presentation-generating">
            <ActivityIndicator color={C.gold} size="small" />
            <View style={s.gammaGenText}>
              <Text style={s.gammaGenTitle}>Building Presentation...</Text>
              <Text style={s.gammaGenSub}>Gamma AI · 10 slides · 60–90 seconds</Text>
            </View>
          </View>
        ) : (
          <TouchableOpacity testID="generate-presentation-btn" style={s.gammaGenerateBtn} onPress={generatePresentation} activeOpacity={0.85}>
            <Monitor size={16} color={C.maroonDark} strokeWidth={2} />
            <View>
              <Text style={s.gammaGenerateBtnText}>Generate Gamma Presentation</Text>
              <Text style={s.gammaGenerateBtnSub}>10 slides · Auto-designed · PPTX export</Text>
            </View>
          </TouchableOpacity>
        )}
        {!!presentationError && (
          <View style={s.gammaError} testID="presentation-error">
            <AlertCircle size={14} color="#FF6B6B" strokeWidth={1.5} />
            <Text style={s.gammaErrorText} numberOfLines={2}>{presentationError}</Text>
          </View>
        )}
      </View>

      {/* Tab Switcher */}
      <View style={[s.tabBar, activeTab === 'report' && s.tabBarLight]}>
        <TouchableOpacity
          testID="tab-client-report"
          style={[s.tab, activeTab === 'report' && s.tabActive]}
          onPress={() => setActiveTab('report')}
        >
          <BookOpen size={14} color={activeTab === 'report' ? C.gold : C.textSecondary} strokeWidth={1.5} />
          <Text style={[s.tabText, activeTab === 'report' && s.tabTextActive]}>Client Report</Text>
        </TouchableOpacity>
        <TouchableOpacity
          testID="tab-internal-canvas"
          style={[s.tab, activeTab === 'canvas' && s.tabActive]}
          onPress={() => setActiveTab('canvas')}
        >
          <FileText size={14} color={activeTab === 'canvas' ? C.gold : C.textSecondary} strokeWidth={1.5} />
          <Text style={[s.tabText, activeTab === 'canvas' && s.tabTextActive]}>Internal Canvas</Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      {activeTab === 'report' ? (
        <ScrollView style={s.scrollLight} showsVerticalScrollIndicator={false} testID="client-report-scroll">
          {/* Cover */}
          <View style={s.pdfCover}>
            <Text style={s.coverBrand}>✦ ASTROLOGER RICHA PATHAK ✦</Text>
            <Text style={s.coverTitle}>Consultation Summary Report</Text>
            <View style={s.goldDivider} />
            <Text style={s.coverClient}>{consultation.client_name}</Text>
            <Text style={s.coverDate}>{consultation.consultation_date}</Text>
            <Text style={s.coverType}>{consultation.consultation_type}</Text>
          </View>

          {/* Report Body */}
          <View style={s.reportBody} testID="report-body">
            {(consultation.client_report || '').split('\n').map((line, idx) => {
              const trimmed = line.trim();
              if (!trimmed) return <View key={idx} style={{ height: 8 }} />;
              if (/^#{1,3}\s/.test(trimmed)) {
                return <Text key={idx} style={s.reportH2}>{trimmed.replace(/^#+\s*/, '')}</Text>;
              }
              if (/^[A-Z][A-Z\s&/\-:]{4,}:?\s*$/.test(trimmed)) {
                return <Text key={idx} style={s.reportH3}>{trimmed}</Text>;
              }
              if (trimmed.startsWith('•') || trimmed.startsWith('-') || trimmed.startsWith('*')) {
                return (
                  <View key={idx} style={s.bulletRow}>
                    <Text style={s.bulletDot}>•</Text>
                    <Text style={s.bulletText}>{trimmed.replace(/^[•\-*]\s*/, '')}</Text>
                  </View>
                );
              }
              return <Text key={idx} style={s.reportPara}>{trimmed}</Text>;
            })}
          </View>

          {/* Footer */}
          <View style={s.reportFooter}>
            <View style={s.goldLine} />
            <Text style={s.footerText}>Prepared exclusively for {consultation.client_name}</Text>
            <Text style={s.footerSubtext}>✦ Confidential Advisory Document ✦</Text>
          </View>

          <View style={{ height: 48 }} />
        </ScrollView>
      ) : (
        <ScrollView style={s.scrollDark} showsVerticalScrollIndicator={false} testID="canvas-scroll">
          {/* Canvas Header */}
          <View style={s.canvasHeader}>
            <Star size={20} color={C.gold} strokeWidth={1.5} />
            <Text style={s.canvasTitle}>Consultation Intelligence Canvas</Text>
          </View>

          {/* Meta Info */}
          <View style={s.canvasMeta}>
            {[
              ['Client', consultation.client_name],
              ['Date', consultation.consultation_date],
              ['Type', consultation.consultation_type],
              ['Priority', consultation.priority?.toUpperCase()],
              ['Mode', consultation.mode],
              ['Status', consultation.status === 'completed' ? 'COMPLETED' : consultation.status?.toUpperCase()],
            ].map(([label, value]) => (
              <View key={label} style={s.metaRow}>
                <Text style={s.metaLabel}>{label}</Text>
                <Text style={s.metaValue}>{value}</Text>
              </View>
            ))}
          </View>

          {/* Internal Canvas Content */}
          <View style={s.canvasBody} testID="canvas-body">
            {(consultation.internal_canvas || '').split('\n').map((line, idx) => {
              const trimmed = line.trim();
              if (!trimmed) return <View key={idx} style={{ height: 6 }} />;
              if (/^\d+\.\s/.test(trimmed) || /^#{1,3}\s/.test(trimmed)) {
                return (
                  <Text key={idx} style={s.canvasSectionTitle}>
                    {trimmed.replace(/^[#\d]+\.?\s*/, '')}
                  </Text>
                );
              }
              if (trimmed.startsWith('•') || trimmed.startsWith('-') || trimmed.startsWith('*')) {
                return (
                  <View key={idx} style={s.canvasBulletRow}>
                    <Text style={s.canvasBulletDot}>›</Text>
                    <Text style={s.canvasContent}>{trimmed.replace(/^[•\-*]\s*/, '')}</Text>
                  </View>
                );
              }
              return <Text key={idx} style={s.canvasContent}>{trimmed}</Text>;
            })}
          </View>

          {/* Transcript Preview */}
          {consultation.transcript && (
            <View style={s.transcriptPreview}>
              <Text style={s.transcriptLabel}>ORIGINAL TRANSCRIPT</Text>
              <Text style={s.transcriptText} numberOfLines={10}>{consultation.transcript}</Text>
            </View>
          )}

          <View style={{ height: 48 }} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.appBg },
  safeLight: { backgroundColor: C.docBg },
  reportHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.borderSubtle },
  reportHeaderLight: { borderBottomColor: 'rgba(212,175,55,0.2)', backgroundColor: C.docBg },
  clientNameH: { fontSize: 16, color: C.textPrimary, fontFamily: 'Georgia', fontWeight: '700' },
  clientNameLight: { color: C.docText },
  metaText: { fontSize: 12, color: C.textSecondary, marginTop: 2 },
  metaTextLight: { color: C.docTextSec },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.cardBg, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.borderSubtle },
  pdfBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.gold, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, shadowColor: C.gold, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 6, elevation: 3 },
  pdfBtnText: { fontSize: 12, fontWeight: '700', color: C.maroonDark },
  tabBar: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: C.borderSubtle, backgroundColor: C.appBg },
  tabBarLight: { backgroundColor: C.docBg, borderBottomColor: 'rgba(212,175,55,0.2)' },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12 },
  tabActive: { borderBottomWidth: 2, borderBottomColor: C.gold },
  tabText: { fontSize: 13, color: C.textSecondary, fontWeight: '500' },
  tabTextActive: { color: C.gold, fontWeight: '600' },
  // Light mode report
  scrollLight: { flex: 1, backgroundColor: C.docBg },
  pdfCover: { backgroundColor: C.maroonDark, padding: 32, alignItems: 'center', gap: 6 },
  coverBrand: { fontSize: 11, color: C.gold, letterSpacing: 2.5, textTransform: 'uppercase', fontWeight: '600' },
  coverTitle: { fontSize: 22, color: C.textPrimary, fontFamily: 'Georgia', fontWeight: '700', textAlign: 'center' },
  goldDivider: { width: 48, height: 2, backgroundColor: C.gold, marginVertical: 8 },
  coverClient: { fontSize: 17, color: C.goldLight, fontFamily: 'Georgia' },
  coverDate: { fontSize: 13, color: C.textSecondary },
  coverType: { fontSize: 12, color: C.textSecondary },
  reportBody: { paddingHorizontal: 20, paddingTop: 24 },
  reportH2: { fontSize: 18, color: C.maroon, fontFamily: 'Georgia', fontWeight: '700', marginTop: 20, marginBottom: 8, borderLeftWidth: 3, borderLeftColor: C.gold, paddingLeft: 10 },
  reportH3: { fontSize: 15, color: C.maroon, fontFamily: 'Georgia', fontWeight: '600', marginTop: 14, marginBottom: 6, fontStyle: 'italic' },
  reportPara: { fontSize: 14, color: C.docText, lineHeight: 22, marginBottom: 8, textAlign: 'justify' },
  bulletRow: { flexDirection: 'row', gap: 8, marginBottom: 6, paddingLeft: 4 },
  bulletDot: { fontSize: 14, color: C.maroon, lineHeight: 22, marginTop: 1 },
  bulletText: { flex: 1, fontSize: 14, color: C.docText, lineHeight: 22 },
  reportFooter: { marginHorizontal: 20, marginTop: 24, alignItems: 'center', gap: 8 },
  goldLine: { width: '100%', height: 1.5, backgroundColor: C.gold, opacity: 0.4 },
  footerText: { fontSize: 13, color: C.docTextSec, fontStyle: 'italic', textAlign: 'center' },
  footerSubtext: { fontSize: 12, color: C.gold },
  // Dark mode canvas
  scrollDark: { flex: 1, backgroundColor: C.appBg },
  canvasHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: C.borderSubtle },
  canvasTitle: { fontSize: 16, color: C.gold, fontFamily: 'Georgia', fontWeight: '600' },
  canvasMeta: { backgroundColor: C.cardBg, marginHorizontal: 16, marginTop: 16, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: C.borderSubtle },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: C.borderSubtle },
  metaLabel: { fontSize: 12, color: C.textSecondary, letterSpacing: 0.5 },
  metaValue: { fontSize: 12, color: C.textPrimary, fontWeight: '600' },
  canvasBody: { paddingHorizontal: 16, paddingTop: 16 },
  canvasSection: { marginBottom: 16 },
  canvasSectionTitle: { fontSize: 13, color: C.gold, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase', marginTop: 14, marginBottom: 6 },
  canvasContent: { fontSize: 13, color: C.textSecondary, lineHeight: 20 },
  canvasBulletRow: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  canvasBulletDot: { fontSize: 14, color: C.gold },
  transcriptPreview: { marginHorizontal: 16, marginTop: 24, backgroundColor: C.sheetBg, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: C.borderSubtle },
  transcriptLabel: { fontSize: 10, color: C.gold, letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 8 },
  transcriptText: { fontSize: 12, color: C.textSecondary, lineHeight: 18 },
  errorState: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  errorText: { fontSize: 16, color: C.textSecondary, fontFamily: 'Georgia' },
  // Gamma Presentation Card
  gammaCard: { flexDirection: 'column', paddingHorizontal: 12, paddingVertical: 8, backgroundColor: C.sheetBg, borderBottomWidth: 1, borderBottomColor: C.borderSubtle },
  gammaCardLight: { backgroundColor: '#FFF8EC', borderBottomColor: 'rgba(212,175,55,0.25)' },
  gammaGenerateBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.gold, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10 },
  gammaGenerateBtnText: { fontSize: 13, fontWeight: '700', color: C.maroonDark },
  gammaGenerateBtnSub: { fontSize: 10, color: C.maroonDark, opacity: 0.7, marginTop: 1 },
  gammaGenerating: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  gammaGenText: { flex: 1 },
  gammaGenTitle: { fontSize: 13, color: C.gold, fontWeight: '600' },
  gammaGenSub: { fontSize: 11, color: C.textSecondary, marginTop: 1 },
  gammaReady: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  gammaReadyLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  gammaReadyTitle: { fontSize: 13, color: C.textPrimary, fontWeight: '600' },
  gammaReadySub: { fontSize: 11, color: C.textSecondary, marginTop: 1 },
  gammaReadyActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  gammaOpenBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.gold, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  gammaOpenBtnText: { fontSize: 11, fontWeight: '700', color: C.maroonDark },
  gammaPptxBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.sheetBg, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: C.borderStrong },
  gammaPptxBtnText: { fontSize: 11, fontWeight: '700', color: C.gold },
  gammaRegenBtn: { width: 28, height: 28, borderRadius: 14, backgroundColor: C.sheetBg, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.borderSubtle },
  gammaRegenText: { fontSize: 16, color: C.textSecondary },
  gammaError: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, backgroundColor: '#2A0A0A', borderRadius: 8, padding: 8 },
  gammaErrorText: { flex: 1, fontSize: 11, color: '#FF6B6B', lineHeight: 16 },
});
