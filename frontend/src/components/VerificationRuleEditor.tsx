import React from 'react';
import { CheckCircle2, FileText, Globe, HardDrive, Zap, X, ChevronDown } from 'lucide-react';
import { VerificationRule } from '../types/okr';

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
    label: 'CSV/Excel Hücre',
    icon: <HardDrive className="w-3.5 h-3.5" />,
    description: 'CSV/Excel dosyasındaki belirli bir hücre değeri',
  },
  {
    value: 'excel_sum',
    label: 'Excel Toplamı',
    icon: <HardDrive className="w-3.5 h-3.5" />,
    description: 'Excel sütun toplamı hedefe ulaştı mı?',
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

interface VerificationRuleEditorProps {
  index: number;
  currentRule: VerificationRule | null;
  onChange: (index: number, rule: VerificationRule | null) => void;
  compact?: boolean;
}

export const VerificationRuleEditor: React.FC<VerificationRuleEditorProps> = ({
  index,
  currentRule,
  onChange,
  compact = false,
}) => {
  const [expanded, setExpanded] = React.useState(false);
  const [localRule, setLocalRule] = React.useState<VerificationRule | null>(currentRule);

  React.useEffect(() => {
    setLocalRule(currentRule);
    setExpanded(!!currentRule);
  }, [currentRule]);

  const handleTypeChange = (type: VerificationRuleType) => {
    const newRule: VerificationRule = {
      type,
      watch_path: '',
      pattern: '',
      target_value: 1,
      sheet_name: '',
      column_letter: '',
      row_index: 1,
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

  const renderCompact = () => {
    if (!localRule) {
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

    const typeInfo = VERIFICATION_RULE_TYPES.find((t) => t.value === localRule.type);
    return (
      <div className="bg-slate-900 border border-slate-700 rounded-lg p-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          {typeInfo?.icon}
          <span className="text-xs font-medium text-sky-300 truncate">{typeInfo?.label}</span>
          <span className="text-[10px] text-emerald-400 px-1.5 py-0.5 rounded bg-emerald-950/30 border border-emerald-500/30">
            Aktif
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="text-slate-500 hover:text-sky-300 p-1"
            title="Düzenle"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="text-slate-500 hover:text-rose-400 p-1"
            title="Kuralı kaldır"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  };

  const renderExpanded = () => (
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
                  {localRule.type === 'csv_or_excel' && (
                    <>
                      <div>
                        <label className="block text-[10px] text-slate-500 mb-0.5">
                          Satır İndeksi (1-based)
                        </label>
                        <input
                          type="number"
                          value={localRule.row_index ?? 1}
                          onChange={(e) => handleFieldChange('row_index', Number(e.target.value))}
                          min={1}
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

  return compact ? renderCompact() : (
    <div className="space-y-2">
      {expanded ? renderExpanded() : renderCompact()}
    </div>
  );
};