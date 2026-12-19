import React from 'react';
import { Trash2 } from 'lucide-react';
import { SuggestedKeyResult } from '../types/okr';
import { VerificationRuleEditor } from './VerificationRuleEditor';

interface KeyResultRowProps {
  index: number;
  kr: SuggestedKeyResult;
  onUpdateKr: (index: number, field: keyof SuggestedKeyResult, value: string | number) => void;
  onRemoveKr: (index: number) => void;
  verificationRule: import('../types/okr').VerificationRule | null;
  onVerificationRuleChange: (index: number, rule: import('../types/okr').VerificationRule | null) => void;
}

export const KeyResultRow: React.FC<KeyResultRowProps> = ({
  index,
  kr,
  onUpdateKr,
  onRemoveKr,
  verificationRule,
  onVerificationRuleChange,
}) => {
  return (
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
          onChange={(e) => onUpdateKr(index, 'title', e.target.value)}
          placeholder="Ölçülebilir Anahtar Sonuç başlığı"
          className="flex-1 bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100"
        />
        <button
          type="button"
          onClick={() => onRemoveKr(index)}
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
            onChange={(e) => onUpdateKr(index, 'start_value', Number(e.target.value))}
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
            onChange={(e) => onUpdateKr(index, 'target_value', Number(e.target.value))}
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
            onChange={(e) => onUpdateKr(index, 'unit', e.target.value)}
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
            onChange={(e) => onUpdateKr(index, 'weight', Number(e.target.value))}
            className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-xs"
          />
        </div>
      </div>

      {/* Otomatik Doğrulama Kuralı (Verification Rule) */}
      <div className="pl-7 pt-2 border-t border-slate-800">
        <VerificationRuleEditor
          index={index}
          currentRule={verificationRule}
          onChange={onVerificationRuleChange}
          compact={true}
        />
      </div>
    </div>
  );
};