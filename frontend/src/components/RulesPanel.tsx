import React, { useState, useEffect } from 'react';
import {
  X,
  Plus,
  Loader2,
  Save,
  Copy,
  Check,
  ExternalLink,
  AlertTriangle,
  FolderOpen,
  Globe,
  Zap,
  FileText,
  HardDrive,
  ChevronDown,
} from 'lucide-react';
import {
  VerificationRule,
  OkrNodeRecord,
} from '../types/okr';
import {
  fetchVerificationRules,
  updateVerificationRule,
  fetchObjectivesByPeriod,
} from '../services/okrService';

type VerificationRuleType =
  | 'file_exists'
  | 'file_count'
  | 'csv_or_excel'
  | 'excel_sum'
  | 'http_json'
  | 'webhook'
  | 'ai_verify';

const RULE_TYPE_CONFIG: Record<VerificationRuleType, { label: string; icon: React.ReactNode; description: string }> = {
  file_exists: { label: 'Dosya Varlığı', icon: <FileText className="w-4 h-4" />, description: 'Belirtilen klasörde dosya var mı?' },
  file_count: { label: 'Dosya Sayısı', icon: <FileText className="w-4 h-4" />, description: 'Klasördeki dosya sayısını sayar' },
  csv_or_excel: { label: 'CSV/Excel Hücre', icon: <HardDrive className="w-4 h-4" />, description: 'CSV/Excel dosyasındaki belirli bir hücre değeri' },
  excel_sum: { label: 'Excel Toplamı', icon: <HardDrive className="w-4 h-4" />, description: 'Excel sütununun toplamını hesaplar' },
  http_json: { label: 'HTTP JSON API', icon: <Globe className="w-4 h-4" />, description: 'REST API endpoint\'inden JSONPath ile değer çeker' },
  webhook: { label: 'Webhook (Harici)', icon: <Zap className="w-4 h-4" />, description: 'Harici sistemden (n8n, Paperless-ngx) webhook bekler' },
  ai_verify: { label: 'AI Kanıt Doğrulama', icon: <FileText className="w-4 h-4" />, description: 'PDF/Görsel dosyasını AI ile doğrular' },
};

interface RulesPanelProps {
  isOpen: boolean;
  period: string;
  onClose: () => void;
}

const getDefaultRule = (type: VerificationRuleType): VerificationRule => {
  const base = { type, enabled: true };
  switch (type) {
    case 'file_exists': return { ...base, watch_path: '', pattern: '*.pdf', target_value: 1 };
    case 'file_count': return { ...base, watch_path: '', pattern: '*.pdf', target_value: 10 };
    case 'csv_or_excel': return { ...base, watch_path: '', sheet_name: '', column_letter: 'A', row_index: 1, skip_header: true, target_value: 100 };
    case 'excel_sum': return { ...base, watch_path: '', sheet_name: '', column_letter: 'A', skip_header: true };
    case 'http_json': return { ...base, url: '', headers: {}, json_path: '', target_value: 100 };
    case 'webhook': return { ...base, watch_path: '' };
    case 'ai_verify': return { ...base, watch_path: '', pattern: '*.pdf', ai_prompt: '', model: 'google/gemini-2.5-flash', base_url: 'https://openrouter.ai/api/v1' };
    default: return base;
  }
};

const getWebhookUrl = () => {
  const base = import.meta.env.VITE_POCKETBASE_URL || 'http://localhost:8090';
  return base + '/api/webhooks/progress';
};

const getWebhookExample = (nodeId: string) => {
  const url = getWebhookUrl();
  return `curl -X POST "${getWebhookUrl()}" \\
  -H "Content-Type: application/json" \\
  -H "X-OKR-Secret: \${OKR_WEBHOOK_SECRET}" \\
  -d '{
    "node_id": "${nodeId}",
    "current_value": 1,
    "evidence_source": "paperless-ngx",
    "note": "Otomatik kanıt güncellemesi"
  }'`;
};

const copyToClipboard = (text: string, nodeId: string) => {
  navigator.clipboard.writeText(text);
};

interface RulesPanelProps {
  isOpen: boolean;
  period: string;
  onClose: () => void;
}

export const RulesPanel: React.FC<RulesPanelProps> = ({ isOpen, period, onClose }) => {
  const [nodes, setNodes] = useState<OkrNodeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingNodeId, setSavingNodeId] = useState<string | null>(null);
  const [expandedNodeId, setExpandedNodeId] = useState<string | null>(null);
  const [copiedNodeId, setCopiedNodeId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  useEffect(() => {
    loadData();
  }, [period, isOpen]);

  const loadData = async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/collections/okr_nodes/records?filter=period="${period}"%20%26%26%20node_type="KEY_RESULT"`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('pb_auth') || ''}` }
      });
      const data = await response.json();
      setNodes(data.items || []);
    } catch (err) {
      setError('Veriler yüklenirken hata oluştu');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (node: OkrNodeRecord, rule: VerificationRule | null) => {
    setSavingNodeId(node.id);
    setError(null);
    try {
      await updateVerificationRule(node.id, rule);
      setNodes(prev => prev.map(n => n.id === node.id ? { ...n, verification_rule: rule } : n));
    } catch (err) {
      setError('Kural kaydedilemedi: ' + (err instanceof Error ? err.message : 'Bilinmeyen hata'));
    } finally {
      setSavingNodeId(null);
    }
  };

  const handleRuleChange = (node: OkrNodeRecord, field: keyof VerificationRule, value: any) => {
    const newRule = { ...(node.verification_rule || { type: 'file_exists', enabled: true }), [field]: value };
    setNodes(prev => prev.map(n => n.id === node.id ? { ...n, verification_rule: newRule } : n));
  };

  const handleToggleEnabled = (node: OkrNodeRecord) => {
    const newRule = { ...(node.verification_rule || { type: 'file_exists' }), enabled: !node.verification_rule?.enabled };
    setNodes(prev => prev.map(n => n.id === node.id ? { ...n, verification_rule: newRule } : n));
  };

  const handleTypeChange = (node: OkrNodeRecord, newType: VerificationRuleType) => {
    const defaults = getDefaultRule(newType);
    const newRule = { ...defaults, enabled: true };
    setNodes(prev => prev.map(n => n.id === node.id ? { ...n, verification_rule: newRule } : n));
  };

  const getWebhookUrl = () => {
    const base = import.meta.env.VITE_POCKETBASE_URL || 'http://localhost:8090';
    return base + '/api/webhooks/progress';
  };

  const getWebhookExample = (nodeId: string) => {
    const url = getWebhookUrl();
    return `curl -X POST "${getWebhookUrl()}" \\
  -H "Content-Type: application/json" \\
  -H "X-OKR-Secret: \${OKR_WEBHOOK_SECRET}" \\
  -d '{
    "node_id": "${nodeId}",
    "current_value": 1,
    "evidence_source": "paperless-ngx",
    "note": "Otomatik kanıt güncellemesi"
  }'`;
  };

  const copyToClipboard = (text: string, nodeId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedNodeId(nodeId);
    setTimeout(() => setCopiedNodeId(null), 2000);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-sky-400" />
      </div>
    );
  }

  if (nodes.length === 0) {
    return (
      <div className="p-8 text-center text-slate-500">
        <FolderOpen className="w-12 h-12 mx-auto mb-4 opacity-50" />
        <p>Bu dönemde henüz Key Result bulunmuyor.</p>
        <p className="text-sm mt-2">Önce <strong>+ Yeni Hedef (AI)</strong> butonuyla hedef ve KR oluşturun.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <FileText className="w-6 h-6 text-sky-400" />
          <div>
            <h2 className="text-lg font-semibold text-slate-100">Kanıt Kuralları Yönetimi</h2>
            <p className="text-xs text-slate-400">{period} dönemi Key Result'leri</p>
          </div>
        </div>
        <button onClick={onClose} className="text-slate-400 hover:text-slate-200 p-1">
          <X className="w-5 h-5" />
        </button>
      </div>

      {error && (
        <div className="mx-4 mt-4 p-3 rounded-lg bg-rose-950/50 border border-rose-500/40 text-rose-200 text-sm">
          {error}
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {nodes.map(node => (
          <RuleCard
            key={node.id}
            node={node}
            expanded={expandedNodeId === node.id}
            onToggleExpand={() => setExpandedNodeId(expandedNodeId === node.id ? null : node.id)}
            onRuleChange={(field, value) => handleRuleChange(node, field, value)}
            onTypeChange={(type) => handleTypeChange(node, type)}
            onToggleEnabled={() => handleToggleEnabled(node)}
            onSave={(rule) => handleSave(node, rule)}
            saving={savingNodeId === node.id}
            webhookUrl={getWebhookUrl()}
            webhookExample={getWebhookExample}
            onCopy={copyToClipboard}
            copied={copiedNodeId === node.id}
          />
        ))}
      </div>
    </div>
  );
};

const RuleCard = (props: {
  node: OkrNodeRecord;
  expanded: boolean;
  onToggleExpand: () => void;
  onRuleChange: (field: keyof VerificationRule, value: any) => void;
  onTypeChange: (type: VerificationRuleType) => void;
  onToggleEnabled: () => void;
  onSave: (rule: VerificationRule | null) => void;
  saving: boolean;
  webhookUrl: string;
  webhookExample: (nodeId: string) => string;
  onCopy: (text: string, nodeId: string) => void;
  copied: boolean;
}) => {
  const { node, expanded, onToggleExpand, onRuleChange, onTypeChange, onToggleEnabled, onSave, saving, webhookUrl, webhookExample, onCopy, copied } = props;
  const rule = node.verification_rule || { type: 'file_exists', enabled: false };
  const typeConfig = RULE_TYPE_CONFIG[rule.type as VerificationRuleType] || RULE_TYPE_CONFIG.file_exists;

  const renderFields = () => {
    switch (rule.type) {
      case 'file_exists':
      case 'file_count':
        return (
          <>
            <FieldRow label="İzlenecek Klasör" icon={<FolderOpen className="w-4 h-4" />}>
              <input
                type="text"
                value={rule.watch_path || ''}
                onChange={e => onRuleChange('watch_path', e.target.value)}
                placeholder="/data/evidence/2026-Q1/"
                className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-slate-100"
              />
            </FieldRow>
            <FieldRow label="Dosya Deseni (glob)" icon={<FileText className="w-4 h-4" />}>
              <input
                type="text"
                value={rule.pattern || ''}
                onChange={e => onRuleChange('pattern', e.target.value)}
                placeholder="*.pdf, onay_*.pdf"
                className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-slate-100"
              />
            </FieldRow>
            {rule.type === 'file_count' && (
              <FieldRow label="Hedef Değer" icon={<HardDrive className="w-4 h-4" />}>
                <input
                  type="number"
                  value={rule.target_value || 1}
                  onChange={e => onRuleChange('target_value', Number(e.target.value))}
                  min={1}
                  className="w-24 px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-slate-100"
                />
              </FieldRow>
            )}
          </>
        );
      case 'csv_or_excel':
        return (
          <>
            <FieldRow label="Dosya Yolu" icon={<HardDrive className="w-4 h-4" />}>
              <input
                type="text"
                value={rule.watch_path || ''}
                onChange={e => onRuleChange('watch_path', e.target.value)}
                placeholder="/data/evidence/rapor.xlsx"
                className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-slate-100"
              />
            </FieldRow>
            <div className="grid grid-cols-2 gap-3">
              <FieldRow label="Sayfa Adı" icon={<FileText className="w-4 h-4" />}>
                <input
                  type="text"
                  value={rule.sheet_name || ''}
                  onChange={e => onRuleChange('sheet_name', e.target.value)}
                  placeholder="Sheet1"
                  className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-slate-100"
                />
              </FieldRow>
              <FieldRow label="Sütun Harfi" icon={<FileText className="w-4 h-4" />}>
                <input
                  type="text"
                  value={rule.column_letter || 'A'}
                  onChange={e => onRuleChange('column_letter', e.target.value.toUpperCase())}
                  placeholder="A"
                  maxLength={2}
                  className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-slate-100"
                />
              </FieldRow>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <FieldRow label="Satır Index (1-based)" icon={<HardDrive className="w-4 h-4" />}>
                <input
                  type="number"
                  value={rule.row_index || 1}
                  onChange={e => onRuleChange('row_index', Number(e.target.value))}
                  min={1}
                  className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-slate-100"
                />
              </FieldRow>
              <FieldRow label="Başlığı Atla" icon={<FileText className="w-4 h-4" />}>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rule.skip_header ?? true}
                    onChange={e => onRuleChange('skip_header', e.target.checked)}
                    className="w-4 h-4 rounded border-slate-600 text-sky-500 focus:ring-sky-500"
                  />
                  <span className="text-sm text-slate-300">Evet</span>
                </label>
              </FieldRow>
              <FieldRow label="Hedef Değer" icon={<HardDrive className="w-4 h-4" />}>
                <input
                  type="number"
                  value={rule.target_value || 100}
                  onChange={e => onRuleChange('target_value', Number(e.target.value))}
                  className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-slate-100"
                />
              </FieldRow>
            </div>
          </>
        );
      case 'excel_sum':
        return (
          <>
            <FieldRow label="Dosya Yolu" icon={<HardDrive className="w-4 h-4" />}>
              <input
                type="text"
                value={rule.watch_path || ''}
                onChange={e => onRuleChange('watch_path', e.target.value)}
                placeholder="/data/evidence/satis.xlsx"
                className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-slate-100"
              />
            </FieldRow>
            <div className="grid grid-cols-2 gap-3">
              <FieldRow label="Sayfa Adı" icon={<FileText className="w-4 h-4" />}>
                <input
                  type="text"
                  value={rule.sheet_name || ''}
                  onChange={e => onRuleChange('sheet_name', e.target.value)}
                  placeholder="Sheet1"
                  className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-slate-100"
                />
              </FieldRow>
              <FieldRow label="Sütun Harfi" icon={<FileText className="w-4 h-4" />}>
                <input
                  type="text"
                  value={rule.column_letter || 'A'}
                  onChange={e => onRuleChange('column_letter', e.target.value.toUpperCase())}
                  placeholder="A"
                  maxLength={2}
                  className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-slate-100"
                />
              </FieldRow>
            </div>
            <FieldRow label="Başlığı Atla" icon={<FileText className="w-4 h-4" />}>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rule.skip_header ?? true}
                  onChange={e => onRuleChange('skip_header', e.target.checked)}
                  className="w-4 h-4 rounded border-slate-600 text-sky-500 focus:ring-sky-500"
                />
                <span className="text-sm text-slate-300">Evet</span>
              </label>
            </FieldRow>
          </>
        );
      case 'http_json':
        return (
          <>
            <FieldRow label="API URL" icon={<Globe className="w-4 h-4" />}>
              <input
                type="url"
                value={rule.url || ''}
                onChange={e => onRuleChange('url', e.target.value)}
                placeholder="https://api.example.com/metrics"
                className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-slate-100"
              />
            </FieldRow>
            <FieldRow label="JSONPath" icon={<FileText className="w-4 h-4" />}>
              <input
                type="text"
                value={rule.json_path || ''}
                onChange={e => onRuleChange('json_path', e.target.value)}
                placeholder="$.data.value"
                className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-slate-100 font-mono"
              />
            </FieldRow>
            <FieldRow label="Headers (JSON)" icon={<Globe className="w-4 h-4" />}>
              <textarea
                value={JSON.stringify(rule.headers || {}, null, 2)}
                onChange={e => { try { onRuleChange('headers', JSON.parse(e.target.value)); } catch {} }}
                rows={3}
                placeholder='{"Authorization": "Bearer token"}'
                className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-slate-100 font-mono"
              />
            </FieldRow>
            <FieldRow label="JSONPath" icon={<FileText className="w-4 h-4" />}>
              <input
                type="text"
                value={rule.json_path || ''}
                onChange={e => onRuleChange('json_path', e.target.value)}
                placeholder="$.data.value"
                className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-slate-100 font-mono"
              />
            </FieldRow>
            <FieldRow label="Hedef Değer" icon={<HardDrive className="w-4 h-4" />}>
              <input
                type="number"
                value={rule.target_value || 1}
                onChange={e => onRuleChange('target_value', Number(e.target.value))}
                className="w-24 px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-slate-100"
              />
            </FieldRow>
          </>
        );
      case 'webhook':
        return (
          <WebhookInfoCard webhookUrl={getWebhookUrl()} webhookExample={getWebhookExample} onCopy={copyToClipboard} copied={copied} />
        );
      case 'ai_verify':
        return (
          <>
            <FieldRow label="İzlenecek Klasör" icon={<FolderOpen className="w-4 h-4" />}>
              <input
                type="text"
                value={rule.watch_path || ''}
                onChange={e => onRuleChange('watch_path', e.target.value)}
                placeholder="/data/evidence/2026-Q1/"
                className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-slate-100"
              />
            </FieldRow>
            <FieldRow label="Dosya Deseni" icon={<FileText className="w-4 h-4" />}>
              <input
                type="text"
                value={rule.pattern || ''}
                onChange={e => onRuleChange('pattern', e.target.value)}
                placeholder="*.pdf, *.png"
                className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-slate-100"
              />
            </FieldRow>
            <FieldRow label="AI Prompt" icon={<FileText className="w-4 h-4" />}>
              <textarea
                value={rule.ai_prompt || ''}
                onChange={e => onRuleChange('ai_prompt', e.target.value)}
                rows={4}
                placeholder="Bu belge şu kriterleri karşılıyor mu: 1) İmza var mı? 2) Tarih güncel mi? 3) Tutarı hedefle eşleşiyor mu?"
                className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-slate-100"
              />
            </FieldRow>
            <div className="grid grid-cols-2 gap-3">
              <FieldRow label="Model" icon={<Globe className="w-4 h-4" />}>
                <input
                  type="text"
                  value={rule.model || 'google/gemini-2.5-flash'}
                  onChange={e => onRuleChange('model', e.target.value)}
                  placeholder="google/gemini-2.5-flash"
                  className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-slate-100"
                />
              </FieldRow>
              <FieldRow label="Base URL" icon={<Globe className="w-4 h-4" />}>
                <input
                  type="url"
                  value={rule.base_url || 'https://openrouter.ai/api/v1'}
                  onChange={e => onRuleChange('base_url', e.target.value)}
                  placeholder="https://openrouter.ai/api/v1"
                  className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-slate-100"
                />
              </FieldRow>
            </div>
          </>
        );
      default:
        return null;
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden transition-all">
      <div className="p-4 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <button onClick={props.onToggleExpand} className="p-1.5 text-slate-400 hover:text-sky-300 rounded">
            <ChevronDown className={`w-5 h-5 transition-transform ${props.expanded ? 'rotate-180' : ''}`} />
          </button>
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <span className={`w-2.5 h-2.5 rounded-full ${props.rule.enabled ? 'bg-emerald-500' : 'bg-slate-600'}`} />
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={props.rule.enabled} onChange={props.onToggleEnabled} className="w-4 h-4 rounded border-slate-600 text-sky-500 focus:ring-sky-500" />
              <span className="font-medium text-slate-100 truncate max-w-[200px]">{props.node.title}</span>
            </label>
          </div>
          <div className="flex items-center gap-2">
            <span className={`px-2 py-0.5 text-xs rounded bg-slate-800 text-slate-400 ${props.rule.enabled ? 'border border-sky-500/30' : ''}`}>
              {typeConfig.icon}
              <span className="ml-1">{typeConfig.label}</span>
            </span>
            {props.rule.enabled && !props.saving && (
              <button onClick={() => props.onSave(props.rule)} disabled={props.saving} className="px-3 py-1.5 text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white rounded transition">
                {props.saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              </button>
            )}
          </div>
        </div>

        {props.expanded && (
          <div className="p-4 border-t border-slate-800 space-y-4 animate-slide-down">
            <div className="space-y-3">
              <label className="block text-xs font-medium text-slate-400">Kural Tipi</label>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {Object.entries(RULE_TYPE_CONFIG).map(([type, config]) => (
                  <button key={type} type="button" onClick={() => props.onTypeChange(type as VerificationRuleType)} className={`p-3 rounded-lg border-2 text-left text-xs transition-all ${
                    props.rule.type === type
                      ? 'border-sky-500 bg-sky-950/50 text-sky-300'
                      : 'border-slate-700 bg-slate-800 text-slate-300 hover:border-sky-500/50'
                  }`}>
                    <div className="flex items-center justify-center gap-1.5 mb-1">{config.icon}</div>
                    <div className="font-medium truncate">{config.label}</div>
                    <div className="text-[10px] text-slate-500 truncate">{config.description}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800 space-y-3">
              {renderFields()}
            </div>

            <WebhookIntegrationBox
              nodeId={props.node.id}
              webhookUrl={getWebhookUrl()}
              webhookExample={getWebhookExample}
              onCopy={copyToClipboard}
              copied={props.copied}
            />
          </div>
        )}
      </div>
    </div>
  );
};

const FieldRow = (props: { label: string; icon?: React.ReactNode; children: React.ReactNode }) => (
  <div className="flex items-start gap-3">
    <label className="flex items-center gap-1.5 shrink-0 w-40 text-xs text-slate-400">
      {props.icon && <span className="w-4 h-4 text-sky-400">{props.icon}</span>}
      <span>{props.label}</span>
    </label>
    <div className="flex-1">{props.children}</div>
  </div>
);

const WebhookInfoCard = (props: { webhookUrl: string; webhookExample: (nodeId: string) => string; onCopy: (text: string, nodeId: string) => void; copied: boolean }) => (
  <div className="p-4 bg-slate-950/50 border border-slate-700 rounded-lg space-y-3">
    <div className="flex items-center gap-2 text-sm font-medium text-sky-300">
      <Zap className="w-4 h-4" />
      <span>Webhook / n8n Entegrasyonu</span>
    </div>
    <div className="space-y-2 text-xs text-slate-300">
      <div>
        <span className="font-medium text-slate-400">Endpoint:</span>
        <code className="block mt-1 px-2 py-1 bg-slate-900 rounded text-sky-300 font-mono truncate">{props.webhookUrl}</code>
      </div>
      <div>
        <span className="font-medium text-slate-400">Header:</span>
        <code className="block mt-1 px-2 py-1 bg-slate-900 rounded text-sky-300 font-mono">X-OKR-Secret: &lt;OKR_WEBHOOK_SECRET&gt;</code>
      </div>
    </div>
    <div className="pt-2 border-t border-slate-700">
      <span className="font-medium text-slate-400 block mb-1">cURL Örneği (kopyala):</span>
      <div className="relative">
        <pre className="bg-slate-900 border border-slate-700 rounded p-3 text-xs text-slate-200 font-mono overflow-x-auto max-h-40 overflow-y-auto">{props.webhookExample('node-id-placeholder')}</pre>
        <button onClick={() => navigator.clipboard.writeText(props.webhookExample('node-id-placeholder'))} className="absolute top-2 right-2 px-2 py-1 text-xs bg-slate-800 hover:bg-slate-700 rounded text-slate-300">
          {props.copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
          <span className="ml-1 hidden sm:inline">{props.copied ? 'Kopyalandı!' : 'Kopyala'}</span>
        </button>
      </div>
    </div>
  </div>
);

const WebhookIntegrationBox = (props: { nodeId: string; webhookUrl: string; webhookExample: (nodeId: string) => string; onCopy: (text: string, nodeId: string) => void; copied: boolean }) => (
  <div className="p-4 bg-slate-950/50 border border-slate-700 rounded-lg space-y-3">
    <div className="flex items-center gap-2 text-sm font-medium text-sky-300">
      <Zap className="w-4 h-4" />
      <span>Webhook / n8n Entegrasyonu</span>
    </div>
    <div className="space-y-2 text-xs text-slate-300">
      <div><span className="font-medium text-slate-400">Endpoint:</span> <code className="block mt-1 px-2 py-1 bg-slate-900 rounded text-sky-300 font-mono truncate">{props.webhookUrl}</code></div>
      <div><span className="font-medium text-slate-400">Header:</span> <code className="block mt-1 px-2 py-1 bg-slate-900 rounded text-sky-300 font-mono">X-OKR-Secret: &lt;OKR_WEBHOOK_SECRET&gt;</code></div>
    </div>
    <div className="pt-2 border-t border-slate-700">
      <span className="font-medium text-slate-400 block mb-1">cURL Örneği (kopyala):</span>
      <div className="relative">
        <pre className="bg-slate-900 border border-slate-700 rounded p-3 text-xs text-slate-200 font-mono overflow-x-auto max-h-40 overflow-y-auto">{props.webhookExample(props.nodeId)}</pre>
        <button onClick={() => navigator.clipboard.writeText(props.webhookExample(props.nodeId))} className="absolute top-2 right-2 px-2 py-1 text-xs bg-slate-800 hover:bg-slate-700 rounded text-slate-300">
          {props.copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
          <span className="ml-1 hidden sm:inline">{props.copied ? 'Kopyalandı!' : 'Kopyala'}</span>
        </button>
      </div>
    </div>
  </div>
);

const FieldRowComp = (props: { label: string; icon?: React.ReactNode; children: React.ReactNode }) => (
  <div className="flex items-start gap-3">
    <label className="flex items-center gap-1.5 shrink-0 w-40 text-xs text-slate-400">
      {props.icon && <span className="w-4 h-4 text-sky-400">{props.icon}</span>}
      <span>{props.label}</span>
    </label>
    <div className="flex-1">{props.children}</div>
  </div>
);

function getDefaultRule(type: VerificationRuleType): VerificationRule {
  const base = { type, enabled: true };
  switch (type) {
    case 'file_exists': return { ...base, watch_path: '', pattern: '*.pdf', target_value: 1 };
    case 'file_count': return { ...base, watch_path: '', pattern: '*.pdf', target_value: 10 };
    case 'csv_or_excel': return { ...base, watch_path: '', sheet_name: '', column_letter: 'A', row_index: 1, skip_header: true, target_value: 100 };
    case 'excel_sum': return { ...base, watch_path: '', sheet_name: '', column_letter: 'A', skip_header: true };
    case 'http_json': return { ...base, url: '', headers: {}, json_path: '', target_value: 100 };
    case 'webhook': return { ...base, watch_path: '' };
    case 'ai_verify': return { ...base, watch_path: '', pattern: '*.pdf', ai_prompt: '', model: 'google/gemini-2.5-flash', base_url: 'https://openrouter.ai/api/v1' };
    default: return base;
  }
}

export default RulesPanel;