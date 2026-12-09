import React from 'react';
import {
  AlertTriangle,
  ShieldAlert,
  CheckCircle2,
  Lightbulb,
} from 'lucide-react';
import { ConflictWarning } from '../types/okr';

interface ConflictWarningPanelProps {
  conflicts: ConflictWarning[];
  isScanning: boolean;
  onIgnoreConflict?: (targetId: string) => void;
}

export const ConflictWarningPanel: React.FC<ConflictWarningPanelProps> = ({
  conflicts,
  isScanning,
  onIgnoreConflict,
}) => {
  if (isScanning) {
    return (
      <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-950/20 text-amber-200 text-xs flex items-center gap-2 animate-pulse">
        <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
        <span>
          AI Çakışma Radarı aktif dönem KR'leri ile kaynak ve zaman darboğazlarını tarıyor...
        </span>
      </div>
    );
  }

  if (conflicts.length === 0) {
    return (
      <div className="p-3 rounded-lg border border-emerald-500/30 bg-emerald-950/20 text-emerald-300 text-xs flex items-center gap-2">
        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
        <span>
          Aktif diğer Anahtar Sonuçlarla belirgin bir kaynak veya hedef çakışması tespit edilmedi.
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-rose-400 flex items-center gap-1.5">
          <AlertTriangle className="w-4 h-4" />
          AI Çakışma & Kanibalizasyon Radarı ({conflicts.length})
        </span>
      </div>

      <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
        {conflicts.map((item, idx) => {
          const isHighRisk = item.severity_score >= 70;
          return (
            <div
              key={`${item.target_id}-${idx}`}
              className={`p-3 rounded-lg border text-xs flex flex-col gap-2 ${
                isHighRisk
                  ? 'border-rose-500/50 bg-rose-950/30 text-rose-100'
                  : 'border-amber-500/40 bg-amber-950/25 text-amber-100'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-1.5 py-0.5 rounded bg-slate-950/70 font-semibold text-[11px]">
                    Risk: %{item.severity_score}
                  </span>
                  {item.target_title && (
                    <span className="font-medium text-slate-200 truncate max-w-xs">
                      Çakışan KR: {item.target_title}
                    </span>
                  )}
                </div>
                {onIgnoreConflict && (
                  <button
                    type="button"
                    onClick={() => onIgnoreConflict(item.target_id)}
                    className="text-[11px] underline opacity-75 hover:opacity-100 shrink-0"
                  >
                    Yoksay
                  </button>
                )}
              </div>

              <p className="leading-relaxed text-slate-200">{item.reason}</p>

              {item.mitigation_suggestion && (
                <div className="p-2 rounded bg-slate-950/60 border border-slate-700/60 text-sky-200 flex items-start gap-1.5">
                  <Lightbulb className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-sky-300">AI Uzlaşma Önerisi: </strong>
                    {item.mitigation_suggestion}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
