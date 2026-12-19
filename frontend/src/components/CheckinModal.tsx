import React, { useState, useEffect } from 'react';
import { X, Loader2, AlertTriangle, CheckCircle, Info } from 'lucide-react';
import { OkrNodeRecord } from '../types/okr';

interface CheckinModalProps {
  isOpen: boolean;
  node: OkrNodeRecord | null;
  period: string;
  onClose: () => void;
  onSaved: () => void;
}

export const CheckinModal: React.FC<CheckinModalProps> = ({
  isOpen,
  node,
  period,
  onClose,
  onSaved,
}) => {
  const [progress, setProgress] = useState<number>(0);
  const [confidenceScore, setConfidenceScore] = useState<number>(7);
  const [note, setNote] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [aiDiscrepancy, setAiDiscrepancy] = useState<{
    detected: boolean;
    recommendedStatus: 'ON_TRACK' | 'AT_RISK' | 'BEHIND';
    reason: string;
  } | null>(null);

  // Initialize form with node data
  useEffect(() => {
    if (node) {
      setProgress(node.progress || 0);
      setConfidenceScore(node.confidence_score || 7);
      setNote('');
      setErrorMsg(null);
      setAiDiscrepancy(null);
    }
  }, [node, isOpen]);

  const calculateProgressFromValues = () => {
    if (!node) return;
    const start = node.start_value || 0;
    const target = node.target_value || 100;
    const current = progress;
    const span = target - start;
    const pct = span !== 0 ? ((current - start) / span) * 100 : 0;
    return Math.max(0, Math.min(100, Math.round(pct * 100) / 100));
  };

  const handleAnalyze = async () => {
    if (!node) return;
    const calculatedProgress = calculateProgressFromValues();
    if (calculatedProgress === undefined) return;

    setIsAnalyzing(true);
    setErrorMsg(null);
    setAiDiscrepancy(null);

    try {
      // The AI endpoint returns a specific format for audit_checkin
      // We need to call the backend directly for this mode
      const res = await fetch('/api/ai/analyze-okr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'audit_checkin',
          checkin_context: {
            node_id: node.id,
            node_title: node.title,
            node_type: node.node_type,
            current_progress: calculatedProgress,
            confidence_score: confidenceScore,
            note: note || 'Not girilmemiş',
            period,
          },
        }),
      });

      const data = await res.json();
      if (data.discrepancy_detected !== undefined) {
        setAiDiscrepancy({
          detected: data.discrepancy_detected,
          recommendedStatus: data.recommended_status,
          reason: data.reason,
        });
      } else if (data.error) {
        setErrorMsg(data.error);
      }
    } catch {
      setErrorMsg('AI analizi sırasında hata oluştu.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSave = async () => {
    if (!node) return;
    const calculatedProgress = calculateProgressFromValues();
    if (calculatedProgress === undefined) return;

    setIsSaving(true);
    setErrorMsg(null);

    try {
      const pb = (await import('../lib/pocketbase')).pb;

      // Create checkin record
      await pb.collection('okr_checkins').create({
        node: node.id,
        previous_value: node.current_value || node.start_value || 0,
        new_value: progress,
        confidence_score: confidenceScore,
        note: note || `Check-in: %{${calculatedProgress}} ilerleme`,
        ai_discrepancy_flag: aiDiscrepancy?.detected || false,
        ai_discrepancy_reason: aiDiscrepancy?.reason || '',
      });

      // Update node progress
      const newStatus = aiDiscrepancy?.recommendedStatus || (
        calculatedProgress >= 100 ? 'COMPLETED' :
        calculatedProgress >= 80 ? 'ON_TRACK' :
        calculatedProgress >= 50 ? 'AT_RISK' : 'BEHIND'
      );

      await pb.collection('okr_nodes').update(node.id, {
        current_value: progress,
        progress: calculatedProgress,
        confidence_score: confidenceScore,
        status: newStatus,
        last_verified_at: new Date().toISOString(),
      });

      onSaved();
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Kayıt sırasında hata oluştu.');
    } finally {
      setIsSaving(false);
    }
  };

  const calculatedProgress = calculateProgressFromValues();

  if (!isOpen || !node) return null;

  const isKR = node.node_type === 'KEY_RESULT';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className={`w-2.5 h-2.5 rounded-full ${isKR ? 'bg-emerald-500' : 'bg-sky-500'}`} />
            <h2 className="text-sm font-semibold text-slate-100">
              {isKR ? 'Key Result' : 'Objective'} Check-in
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 p-1 rounded"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={(e) => { e.preventDefault(); handleSave(); }} className="p-5 overflow-y-auto space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-500/40 text-rose-200 text-xs">
              {errorMsg}
            </div>
          )}

          {/* Node Title */}
          <div className="p-3 bg-slate-950/50 border border-slate-700 rounded-lg">
            <p className="text-xs text-slate-500 mb-1">{isKR ? 'Key Result' : 'Objective'}</p>
            <p className="font-medium text-slate-100 truncate">{node.title}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Mevcut: %{node.progress || 0} • Hedef: %{node.target_value} {node.unit}
            </p>
          </div>

          {/* Progress Slider */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">İlerleme</span>
              <span className="font-mono text-sky-300">
                %{calculatedProgress !== undefined ? calculatedProgress : 0}
              </span>
            </div>
            <input
              type="range"
              min={node.start_value || 0}
              max={node.target_value || 100}
              step={isKR ? 0.1 : 1}
              value={progress}
              onChange={(e) => setProgress(Number(e.target.value))}
              className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-sky-500"
            />
            <div className="flex items-center justify-between text-[10px] text-slate-500">
              <span>Başlangıç: {node.start_value || 0}</span>
              <span>Hedef: {node.target_value || 100}</span>
            </div>
          </div>

          {/* Confidence Score */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Güven Skoru</span>
              <span className="font-mono text-amber-300">{confidenceScore} / 10</span>
            </div>
            <input
              type="range"
              min={1}
              max={10}
              step={1}
              value={confidenceScore}
              onChange={(e) => setConfidenceScore(Number(e.target.value))}
              className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
            />
            <div className="flex items-center justify-between text-[10px] text-slate-500">
              <span>Düşük güven</span>
              <span>Yüksek güven</span>
            </div>
          </div>

          {/* Note */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Check-in Notu
            </label>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Bu dönem ne yaptınız? Ne engeller var? Yardım ne gerekiyor?"
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-sky-500 resize-none"
            />
          </div>

          {/* AI Discrepancy Analysis */}
          <div className="pt-2 border-t border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-sky-400" />
                AI Tutarsızlık Analizi
              </span>
              <button
                type="button"
                onClick={handleAnalyze}
                disabled={isAnalyzing || isSaving}
                className="text-xs px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-sky-400 flex items-center gap-1"
              >
                {isAnalyzing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <span>Analiz Et</span>
                )}
              </button>
            </div>

            {aiDiscrepancy && (
              <div className={`p-3 rounded-lg border ${
                aiDiscrepancy.detected
                  ? 'bg-rose-950/50 border-rose-500/40'
                  : 'bg-emerald-950/50 border-emerald-500/40'
              }`}>
                <div className="flex items-start gap-2">
                  {aiDiscrepancy.detected ? (
                    <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  )}
                  <div className="flex-1">
                    <p className="text-xs font-medium text-slate-100 mb-1">
                      {aiDiscrepancy.detected ? 'Tutarsızlık Tespit Edildi' : 'Tutarsızlık Yok'}
                    </p>
                    <p className="text-xs text-slate-300 mb-2">{aiDiscrepancy.reason}</p>
                    <div className="flex items-center gap-2 text-[10px]">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                        Önerilen: {aiDiscrepancy.recommendedStatus}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                        Güven: %{confidenceScore}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="pt-2 border-t border-slate-800 flex items-center justify-end gap-2">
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
              Check-in Kaydet
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};