import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  X,
  Plus,
  Trash2,
  Loader2,
  ShieldCheck,
  Target,
  Copy,
  CheckCircle2,
  FileText,
  Globe,
  HardDrive,
  Zap,
} from 'lucide-react';
import {
  SuggestedKeyResult,
  ConflictWarning,
  OkrNodeRecord,
  VerificationRule,
} from '../types/okr';
import {
  suggestKeyResults,
  detectKrConflicts,
  smartCloneFromObjective,
  createObjectiveWithKrsAndRules,
} from '../services/okrService';
import { pb } from '../lib/pocketbase';
import { ConflictWarningPanel } from './ConflictWarningPanel';

// Verification Rule Types
type VerificationRuleType =
  | 'file_exists'
  | 'file_count'
  | 'csv_or_excel'
  | 'excel_sum'
  | 'http_json'
  | 'webhook'
  | 'ai_verify';

const VERIFICATION_RULE_TYPES: { value: VerificationRuleType; label: string; icon: React.ReactNode; description: string }[] = [
  {
    value: 'file_exists',
    label: 'Dosya Varlığı',
    icon: <FileText className="w-3.5 h-3.5" />,
    description: 'Belirtilen yolda dosya var mı? (Boolean)',
  },
  {
    value: 'file_count',
    label: 'Dosya Sayısı',
    icon: <FileText className="w-3.5 h-3.5" />,
    description: 'Klasördeki dosya sayısı hedefe ulaştı mı?',
  },
  {
    value: 'csv_or_excel',
    label: 'CSV/Excel Satırı',
    icon: <HardDrive className="w-3.5 h-3.5" />,
    description: 'CSV/Excel dosyasındaki satır sayısı veya değer',
  },
  {
    value: 'excel_sum',
    label: 'Excel Toplamı',
    icon: <HardDrive className="w-3.5 h-3.5" />,
    description: 'Excel hücre aralığının toplamı hedefe ulaştı mı?',
  },
  {
    value: 'http_json',
    label: 'HTTP JSON API',
    icon: <Globe className="w-3.5 h-3.5" />,
    description: 'API endpoint\'ten JSONPath ile değer çek',
  },
  {
    value: 'webhook',
    label: 'Webhook',
    icon: <Zap className="w-3.5 h-3.5" />,
    description: 'Harici sistemden webhook ile güncelleme al',
  },
  {
    value: 'ai_verify',
    label: 'AI Kanıt Doğrulama',
    icon: <CheckCircle2 className="w-3.5 h-3.5" />,
    description: 'PDF/Görsel OCR + LLM ile kanıt doğrula',
  },
];

interface VerificationRuleSelectorProps {
  index: number;
  currentRule: import('../types/okr').VerificationRule | null;
  onChange: (index: number, rule: import('../types/okr').VerificationRule | null) => void;
}

const VerificationRuleSelector: React.FC<VerificationRuleSelectorProps> = ({
  index,
  currentRule,
  onChange,
}) => {
  const [expanded, setExpanded] = React.useState(false);
  const [localRule, setLocalRule] = React.useState<import('../types/okr').VerificationRule | null>(currentRule);

  React.useEffect(() => {
    setLocalRule(currentRule);
  }, [currentRule]);

  const handleTypeChange = (type: VerificationRuleType) => {
    const newRule: import('../types/okr').VerificationRule = {
      type,
      watch_path: '',
      pattern: '',
      target_value: 1,
      sheet_name: '',
      column_letter: '',
      skip_header: true,
      url: '',
      headers: {},
      json_path: '',
      ai_prompt: '',
    };
    setLocalRule(newRule);
    onChange(index, newRule);
    setExpanded(true);
  };

  const handleFieldChange = (field: string, value: string | number | boolean) => {
    if (!localRule) return;
    const updated = { ...localRule, [field]: value };
    setLocalRule(updated);
    onChange(index, updated);
  };

  const handleClear = () => {
    setLocalRule(null);
    onChange(index, null);
    setExpanded(false);
  };

  if (!expanded && !localRule) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        className="w-full py-2 px-3 text-left bg-slate-900 border border-slate-700 rounded-lg text-xs text-slate-400 hover:border-sky-500 hover:text-sky-300 transition flex items-center gap-2"
      >
        <CheckCircle2 className="w-4 h-4 text-slate-600" />
        <span>Otomatik doğrulama kuralı ekle…</span>
      </button>
    );
  }

  return (
    <div className="bg-slate-900 border border-slate-700 rounded-lg p-3 space-y-2">
      {/* Type Selector */}
      <div className="flex items-center gap-2">
        <span className="text-[10px] text-slate-500 shrink-0 w-20">Kural Tipi</span>
        <select
          value={localRule?.type || ''}
          onChange={(e) => handleTypeChange(e.target.value as VerificationRuleType)}
          className="flex-1 bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100"
        >
          <option value="">-- Kural tipi seçin --</option>
          {VERIFICATION_RULE_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
        {localRule && (
          <button
            type="button"
            onClick={handleClear}
            className="text-slate-500 hover:text-rose-400 p-1"
            title="Kuralı kaldır"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Dynamic Fields based on type */}
      {localRule && (
        <div className="space-y-2 pt-2 border-t border-slate-800">
          {/* file_exists, file_count, csv_or_excel, excel_sum - watch_path */}
          {['file_exists', 'file_count', 'csv_or_excel', 'excel_sum'].includes(localRule.type) && (
            <>
              <div>
                <label className="block text-[10px] text-slate-500 mb-0.5">
                  İzlenecek Klasör Yolu (Watch Path)
                </label>
                <input
                  type="text"
                  value={localRule.watch_path || ''}
                  onChange={(e) => handleFieldChange('watch_path', e.target.value)}
                  placeholder="Örn: /data/evidence/2026-Q1/"
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100"
                />
              </div>
              {['file_exists', 'file_count'].includes(localRule.type) && (
                <div>
                  <label className="block text-[10px] text-slate-500 mb-0.5">
                    Dosya Deseni (Glob Pattern)
                  </label>
                  <input
                    type="text"
                    value={localRule.pattern || ''}
                    onChange={(e) => handleFieldChange('pattern', e.target.value)}
                    placeholder="Örn: *.pdf, onay_*.pdf, rapor_*.xlsx"
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100"
                  />
                </div>
              )}
              {['csv_or_excel', 'excel_sum'].includes(localRule.type) && (
                <>
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-0.5">
                      Sayfa Adı (Sheet Name) — Excel için
                    </label>
                    <input
                      type="text"
                      value={localRule.sheet_name || ''}
                      onChange={(e) => handleFieldChange('sheet_name', e.target.value)}
                      placeholder="Örn: Sheet1, Veriler"
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-0.5">
                      Sütun Harfi (Column Letter) — CSV/Excel için
                    </label>
                    <input
                      type="text"
                      value={localRule.column_letter || ''}
                      onChange={(e) => handleFieldChange('column_letter', e.target.value)}
                      placeholder="Örn: A, B, C"
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="flex items-center gap-1.5 text-[10px] text-slate-500">
                      <input
                        type="checkbox"
                        checked={localRule.skip_header ?? true}
                        onChange={(e) => handleFieldChange('skip_header', e.target.checked)}
                        className="w-3.5 h-3.5 rounded border-slate-600 text-sky-500 focus:ring-sky-500"
                      />
                      İlk satırı başlık olarak atla (skip_header)
                    </label>
                  </div>
                </>
              )}
              <div>
                <label className="block text-[10px] text-slate-500 mb-0.5">
                  Hedef Değer (Target Value)
                </label>
                <input
                  type="number"
                  value={localRule.target_value ?? 1}
                  onChange={(e) => handleFieldChange('target_value', Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100"
                />
              </div>
            </>
          )}

          {/* http_json - url, headers, json_path */}
          {localRule.type === 'http_json' && (
            <>
              <div>
                <label className="block text-[10px] text-slate-500 mb-0.5">
                  API URL
                </label>
                <input
                  type="url"
                  value={localRule.url || ''}
                  onChange={(e) => handleFieldChange('url', e.target.value)}
                  placeholder="https://api.example.com/metrics"
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 mb-0.5">
                  HTTP Headers (JSON)
                </label>
                <textarea
                  value={JSON.stringify(localRule.headers || {}, null, 2)}
                  onChange={(e) => {
                    try {
                      handleFieldChange('headers', JSON.parse(e.target.value));
                    } catch {}
                  }}
                  rows={3}
                  placeholder='{"Authorization": "Bearer token", "Content-Type": "application/json"}'
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100 font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 mb-0.5">
                  JSONPath (Değerin yolu)
                </label>
                <input
                  type="text"
                  value={localRule.json_path || ''}
                  onChange={(e) => handleFieldChange('json_path', e.target.value)}
                  placeholder="$.data.metrics.kpi_value"
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100 font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 mb-0.5">
                  Hedef Değer (Target Value)
                </label>
                <input
                  type="number"
                  value={localRule.target_value ?? 1}
                  onChange={(e) => handleFieldChange('target_value', Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100"
                />
              </div>
            </>
          )}

          {/* webhook - just info */}
          {localRule.type === 'webhook' && (
            <div className="p-3 bg-slate-950/50 border border-slate-700 rounded text-xs text-slate-400">
              <p className="font-medium text-sky-300 mb-1">Webhook Kuralı</p>
              <p>Harici sistem (Paperless-ngx, n8n, Zapier vb.) şu endpoint'e POST atmalı:</p>
              <code className="block mt-1 px-2 py-1 bg-slate-900 rounded text-slate-300 font-mono">
                POST /api/webhooks/progress
              </code>
              <p className="mt-1">Header: <code className="font-mono">X-OKR-Secret: &lt;secret&gt;</code></p>
              <p className="mt-1">Body: <code className="font-mono">&#123;node_id, current_value, evidence_source&#125;</code></p>
            </div>
          )}

          {/* ai_verify - ai_prompt */}
          {localRule.type === 'ai_verify' && (
            <>
              <div>
                <label className="block text-[10px] text-slate-500 mb-0.5">
                  AI Prompt (Doğrulama kriterleri)
                </label>
                <textarea
                  value={localRule.ai_prompt || ''}
                  onChange={(e) => handleFieldChange('ai_prompt', e.target.value)}
                  rows={4}
                  placeholder="Bu PDF/belge şu kriterleri karşılıyor mu: 1) İmza var mı? 2) Tarih güncel mi? 3) Tutarı hedefle eşleşiyor mu?"
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 mb-0.5">
                  İzlenecek Klasör Yolu (Watch Path)
                </label>
                <input
                  type="text"
                  value={localRule.watch_path || ''}
                  onChange={(e) => handleFieldChange('watch_path', e.target.value)}
                  placeholder="Örn: /data/evidence/2026-Q1/"
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100"
                />
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

interface NewObjectiveModalProps {
  isOpen: boolean;
  period: string;
  onClose: () => void;
  onCreated: () => void;
}

export const NewObjectiveModal: React.FC<NewObjectiveModalProps> = ({
  isOpen,
  period,
  onClose,
  onCreated,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [suggestedKrs, setSuggestedKrs] = useState<SuggestedKeyResult[]>([]);
  const [conflicts, setConflicts] = useState<ConflictWarning[]>([]);

  const [pastObjectives, setPastObjectives] = useState<OkrNodeRecord[]>([]);
  const [selectedCloneId, setSelectedCloneId] = useState('');
  const [isCloning, setIsCloning] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isScanningConflicts, setIsScanningConflicts] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Verification rules per KR index
  const [verificationRules, setVerificationRules] = useState<
    Record<number, VerificationRule | null>
  >({});

  useEffect(() => {
    if (!isOpen) return;
    pb.collection('okr_nodes')
      .getFullList<OkrNodeRecord>({
        filter: 'node_type = "OBJECTIVE"',
        sort: '-created',
      })
      .then(setPastObjectives)
      .catch(() => setPastObjectives([]));
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSmartClone = async () => {
    if (!selectedCloneId) return;
    setErrorMsg(null);
    setIsCloning(true);
    try {
      const cloned = await smartCloneFromObjective(selectedCloneId, period);
      setTitle(cloned.title);
      setDescription(cloned.description || '');
      setSuggestedKrs(cloned.calibrated_krs);
      if (cloned.calibrated_krs.length > 0) {
        await runConflictScan(cloned.calibrated_krs);
      }
    } catch {
      setErrorMsg('Geçmiş hedeften akıllı klonlama yapılırken hata oluştu.');
    } finally {
      setIsCloning(false);
    }
  };

  const handleGenerateAiKrs = async () => {
    if (!title.trim()) {
      setErrorMsg('Lütfen önce bir Hedef (Objective) başlığı girin.');
      return;
    }
    setErrorMsg(null);
    setIsGenerating(true);
    try {
      const krs = await suggestKeyResults(title.trim(), period);
      setSuggestedKrs(krs);
      if (krs.length > 0) {
        await runConflictScan(krs);
      }
    } catch {
      setErrorMsg('AI alt başlık önerisi alınırken bir hata oluştu.');
    } finally {
      setIsGenerating(false);
    }
  };

  const runConflictScan = async (krsToScan: SuggestedKeyResult[]) => {
    setIsScanningConflicts(true);
    try {
      const combinedTitles = krsToScan.map((k) => k.title).join(' | ');
      const detected = await detectKrConflicts(combinedTitles, period);
      setConflicts(detected);
    } catch {
      // Sessizce geç
    } finally {
      setIsScanningConflicts(false);
    }
  };

  const handleAddManualKr = () => {
    setSuggestedKrs((prev) => [
      ...prev,
      { title: '', start_value: 0, target_value: 100, unit: '%', weight: 1.0 },
    ]);
  };

  const handleUpdateKr = (
    index: number,
    field: keyof SuggestedKeyResult,
    value: string | number
  ) => {
    setSuggestedKrs((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item
      )
    );
  };

  const handleUpdateVerificationRule = (
    index: number,
    rule: VerificationRule | null
  ) => {
    setVerificationRules((prev) => ({
      ...prev,
      [index]: rule,
    }));
  };

  const handleRemoveKr = (index: number) => {
    setSuggestedKrs((prev) => prev.filter((_, idx) => idx !== index));
    setVerificationRules((prev) => {
      const next = { ...prev };
      delete next[index];
      // Re-index keys after removal
      const reindexed: Record<number, VerificationRule | null> = {};
      let newIndex = 0;
      const keys = Object.keys(prev).map(Number).sort((a, b) => a - b);
      for (const i of keys) {
        if (i !== index && prev[i] !== undefined) {
          reindexed[newIndex++] = prev[i];
        }
      }
      return reindexed;
    });
  };

  const handleIgnoreConflict = (targetId: string) => {
    setConflicts((prev) => prev.filter((c) => c.target_id !== targetId));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Hedef başlığı zorunludur.');
      return;
    }
    // Get original indices of valid KRs before filtering
    const validKrEntries = suggestedKrs
      .map((kr, idx) => ({ kr, idx }))
      .filter(({ kr }) => kr.title.trim() !== '');

    if (validKrEntries.length === 0) {
      setErrorMsg('En az bir Anahtar Sonuç (KR) eklemelisiniz.');
      return;
    }

    // Pair each valid KR with its verification rule using original index
    const keyResultsWithRules = validKrEntries.map(({ kr, idx }) => ({
      kr,
      verificationRule: verificationRules[idx] || null,
    }));

    setIsSaving(true);
    setErrorMsg(null);
    try {
      await createObjectiveWithKrsAndRules({
        title: title.trim(),
        description: description.trim(),
        period,
        keyResultsWithRules,
        conflicts,
      });
      setTitle('');
      setDescription('');
      setSuggestedKrs([]);
      setConflicts([]);
      setVerificationRules({});
      setSelectedCloneId('');
      onCreated();
      onClose();
    } catch {
      setErrorMsg('Kayıt sırasında hata oluştu. PocketBase oturumunuzu kontrol edin.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-3xl bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Üst Başlık */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Target className="w-5 h-5 text-sky-400" />
            <h2 className="text-base font-semibold text-slate-100">
              Yeni Hedef & AI Alt Dallanma Sihirbazı
            </h2>
            <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-sky-300">
              {period}
            </span>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 p-1 rounded"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form İçeriği */}
        <form onSubmit={handleSave} className="p-6 overflow-y-auto space-y-5">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-500/40 text-rose-200 text-xs">
              {errorMsg}
            </div>
          )}

          {/* Geçmiş Hedeften Akıllı Klonlama (Smart Cloning) Barı */}
          {pastObjectives.length > 0 && (
            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs text-slate-300 shrink-0">
                <Copy className="w-3.5 h-3.5 text-indigo-400" />
                <span>Geçmiş Hedeften Klonla:</span>
              </div>
              <select
                value={selectedCloneId}
                onChange={(e) => setSelectedCloneId(e.target.value)}
                className="flex-1 bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none"
              >
                <option value="">-- Şablon hedef seçin --</option>
                {pastObjectives.map((obj) => (
                  <option key={obj.id} value={obj.id}>
                    [{obj.period}] {obj.title} (%{obj.progress || 0})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleSmartClone}
                disabled={!selectedCloneId || isCloning}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-indigo-300 rounded text-xs font-medium flex items-center gap-1 shrink-0"
              >
                {isCloning ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                AI Kalibrasyonlu Kopyala
              </button>
            </div>
          )}

          {/* Hedef Girişi */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Ana Hedef (Objective)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Örn: Kurumsal müşteri sadakatini ve yenileme oranlarını zirveye taşımak"
                  className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-sky-500"
                />
                <button
                  type="button"
                  onClick={handleGenerateAiKrs}
                  disabled={isGenerating || !title.trim()}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-lg text-xs font-semibold flex items-center gap-1.5 shrink-0 transition"
                >
                  {isGenerating ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  AI ile KR Öner
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Stratejik Bağlam / Açıklama (İsteğe Bağlı)
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Bu hedefin vizyona katkısı ve kapsam sınırları..."
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          {/* AI Çakışma & Uzlaşma Uyarı Paneli */}
          {(isScanningConflicts ||
            conflicts.length > 0 ||
            suggestedKrs.length > 0) && (
            <ConflictWarningPanel
              conflicts={conflicts}
              isScanning={isScanningConflicts}
              onIgnoreConflict={handleIgnoreConflict}
            />
          )}

          {/* Anahtar Sonuçlar (Key Results) Listesi */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300">
                Alt Dallanma: Anahtar Sonuçlar (Key Results)
              </span>
              <div className="flex items-center gap-2">
                {suggestedKrs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => runConflictScan(suggestedKrs)}
                    disabled={isScanningConflicts}
                    className="text-xs px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 flex items-center gap-1"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Çakışmaları Yeniden Tara
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleAddManualKr}
                  className="text-xs px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-sky-400 flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Manuel KR Ekle
                </button>
              </div>
            </div>

            {suggestedKrs.length === 0 ? (
              <div className="p-6 border border-dashed border-slate-800 rounded-lg text-center text-xs text-slate-500">
                Henüz Anahtar Sonuç eklenmedi. Yukarıdaki "AI ile KR Öner" veya "Geçmiş Hedeften Klonla" seçenekleriyle otomatik ölçülebilir hedefler oluşturabilirsiniz.
              </div>
            ) : (
              <div className="space-y-2.5">
                {suggestedKrs.map((kr, index) => (
                  <div
                    key={index}
                    className="p-3 bg-slate-950 border border-slate-800 rounded-lg space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-sky-400">
                        KR{index + 1}
                      </span>
                      <input
                        type="text"
                        value={kr.title}
                        onChange={(e) =>
                          handleUpdateKr(index, 'title', e.target.value)
                        }
                        placeholder="Ölçülebilir Anahtar Sonuç başlığı"
                        className="flex-1 bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveKr(index)}
                        className="text-slate-500 hover:text-rose-400 p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {kr.rationale && (
                      <p className="pl-7 text-[11px] text-indigo-300/90">
                        AI Kalibrasyon Notu: {kr.rationale}
                      </p>
                    )}

                    <div className="grid grid-cols-4 gap-2 pl-7">
                      <div>
                        <label className="block text-[10px] text-slate-500">
                          Başlangıç
                        </label>
                        <input
                          type="number"
                          value={kr.start_value}
                          onChange={(e) =>
                            handleUpdateKr(
                              index,
                              'start_value',
                              Number(e.target.value)
                            )
                          }
                          className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-500">
                          Hedef
                        </label>
                        <input
                          type="number"
                          value={kr.target_value}
                          onChange={(e) =>
                            handleUpdateKr(
                              index,
                              'target_value',
                              Number(e.target.value)
                            )
                          }
                          className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-500">
                          Birim
                        </label>
                        <input
                          type="text"
                          value={kr.unit}
                          onChange={(e) =>
                            handleUpdateKr(index, 'unit', e.target.value)
                          }
                          className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-500">
                          Ağırlık (Weight)
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          value={kr.weight}
                          onChange={(e) =>
                            handleUpdateKr(
                              index,
                              'weight',
                              Number(e.target.value)
                            )
                          }
                          className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-xs"
                        />
                      </div>
                    </div>

                    {/* Otomatik Doğrulama Kuralı (Verification Rule) */}
                    <div className="pl-7 pt-2 border-t border-slate-800">
                      <label className="block text-[10px] text-slate-500 mb-1.5">
                        Otomatik Doğrulama Kuralı
                        {verificationRules[index] && (
                          <span className="ml-2 text-[10px] text-emerald-400 font-medium">
                            (Aktif)
                          </span>
                        )}
                      </label>
                      <VerificationRuleSelector
                        index={index}
                        currentRule={verificationRules[index]}
                        onChange={handleUpdateVerificationRule}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Alt Aksiyon Butonları */}
          <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 rounded-lg"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 text-xs font-semibold bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white rounded-lg flex items-center gap-1.5"
            >
              {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
              Hedefi ve KR Ağacını Kaydet
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
