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
} from 'lucide-react';
import {
  SuggestedKeyResult,
  ConflictWarning,
  OkrNodeRecord,
} from '../types/okr';
import {
  suggestKeyResults,
  detectKrConflicts,
  createObjectiveWithKrs,
  smartCloneFromObjective,
} from '../services/okrService';
import { pb } from '../lib/pocketbase';
import { ConflictWarningPanel } from './ConflictWarningPanel';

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

  const handleRemoveKr = (index: number) => {
    setSuggestedKrs((prev) => prev.filter((_, idx) => idx !== index));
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
    const validKrs = suggestedKrs.filter((k) => k.title.trim() !== '');
    if (validKrs.length === 0) {
      setErrorMsg('En az bir Anahtar Sonuç (KR) eklemelisiniz.');
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    try {
      await createObjectiveWithKrs({
        title: title.trim(),
        description: description.trim(),
        period,
        keyResults: validKrs,
        conflicts,
      });
      setTitle('');
      setDescription('');
      setSuggestedKrs([]);
      setConflicts([]);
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
