import React from 'react';
import { Bot, Check, ExternalLink, Loader2, Sparkles, PlusCircle, FileText } from 'lucide-react';
import { AiKeyChatMessage } from '../types/okr';

interface ChatMessageListProps {
  messages: AiKeyChatMessage[];
  proposalSelections: Record<string, {
    selectedIndices: number[];
    targetObjectiveId: string;
    newObjectiveTitle: string;
  }>;
  objectives: Array<{ id: string; title: string }>;
  onToggleKrSelection: (msgId: string, krIndex: number) => void;
  onUpdateProposalTarget: (msgId: string, patch: Partial<{
    selectedIndices: number[];
    targetObjectiveId: string;
    newObjectiveTitle: string;
  }>) => void;
  onAddProposedKrs: (msg: AiKeyChatMessage) => void;
  savingMessageId: string | null;
  period: string;
  scrollEndRef: React.RefObject<HTMLDivElement>;
}

export const ChatMessageList: React.FC<ChatMessageListProps> = ({
  messages,
  proposalSelections,
  objectives,
  onToggleKrSelection,
  onUpdateProposalTarget,
  onAddProposedKrs,
  savingMessageId,
  period,
  scrollEndRef,
}) => {
  const renderSources = (sources?: Array<{ title: string; uri: string }>) => (
    <details className="mt-2 group">
      <summary className="flex items-center gap-1.5 text-[11px] text-slate-400 hover:text-sky-300 cursor-pointer">
        <ExternalLink className="w-3.5 h-3.5" />
        <span>Kaynaklar ({sources?.length || 0})</span>
      </summary>
      <ul className="mt-1.5 ml-5 space-y-1 border-l border-slate-700 pl-2">
        {sources?.map((src, i) => (
          <li key={i} className="text-[11px] text-slate-300">
            <a
              href={src.uri}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-sky-300 underline truncate block"
            >
              {src.title}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );

  const renderProposedKrs = (
    msg: AiKeyChatMessage,
    selection: { selectedIndices: number[]; targetObjectiveId: string; newObjectiveTitle: string } | undefined,
  ) => {
    const krs = msg.proposedKeyResults ?? [];
    if (krs.length === 0) return null;
    if (!selection) return null;

    return (
      <div className="mt-3 p-3 bg-slate-950/60 border border-slate-700 rounded-lg space-y-2">
        <div className="flex items-center gap-2 text-xs font-medium text-sky-300">
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span>Önerilen Key Result'ler ({krs.length})</span>
        </div>

        <div className="space-y-1.5">
          {krs.map((kr, idx) => {
            const isSelected = selection.selectedIndices.includes(idx);
            return (
              <label
                key={idx}
                className={`flex items-center gap-2 p-2 rounded border transition ${
                  isSelected
                    ? 'bg-sky-950/50 border-sky-500/50'
                    : 'bg-slate-900 border-slate-700 hover:border-sky-500/30'
                }`}
              >
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => onToggleKrSelection(msg.id, idx)}
                  className="w-4 h-4 rounded border-slate-600 text-sky-500 focus:ring-sky-500 shrink-0"
                />
                <div className="flex-1 min-w-0 text-left">
                  <div className="font-medium text-slate-100 truncate">{kr.title}</div>
                  <div className="text-[11px] text-slate-400 flex items-center gap-2">
                    <span>{kr.start_value} → {kr.target_value} {kr.unit}</span>
                    <span>•</span>
                    <span>Ağırlık: {kr.weight}</span>
                  </div>
                  {kr.rationale && (
                    <div className="text-[11px] text-indigo-300/90 mt-0.5">
                      {kr.rationale}
                    </div>
                  )}
                </div>
              </label>
            );
          })}
        </div>

        <div className="pt-2 border-t border-slate-700 space-y-2">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              Hedef Objective
            </label>
            <select
              value={selection.targetObjectiveId}
              onChange={(e) => onUpdateProposalTarget(msg.id, { targetObjectiveId: e.target.value })}
              className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100"
            >
              {objectives.map((obj) => (
                <option key={obj.id} value={obj.id}>
                  {obj.title}
                </option>
              ))}
              <option value="__NEW__">
                + Yeni Hedef Oluştur
              </option>
            </select>
          </div>

          {selection.targetObjectiveId === '__NEW__' && (
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Yeni Hedef Başlığı
              </label>
              <input
                type="text"
                value={selection.newObjectiveTitle}
                onChange={(e) => onUpdateProposalTarget(msg.id, { newObjectiveTitle: e.target.value })}
                placeholder={`${period} Stratejik Hedefi`}
                className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100"
              />
            </div>
          )}

          <button
            type="button"
            onClick={() => onAddProposedKrs(msg)}
            disabled={savingMessageId === msg.id}
            className="w-full px-3 py-2 bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition"
          >
            {savingMessageId === msg.id ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <PlusCircle className="w-4 h-4" />
                <span>Seçili KR'leri Tuvale Ekle</span>
              </>
            )}
          </button>
        </div>
      </div>
    );
  };

  if (messages.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-slate-500">
        <Bot className="w-12 h-12 mb-3 opacity-50" />
        <p className="text-sm text-center px-4">
          Merhaba! Bu dönem için Key Result önerisi almak,
          referans belgelerinizi analiz ettirmek veya web aramasıyla
          ölçülebilir hedefler keşfetmek için yazmaya başlayın.
        </p>
        <div className="mt-4 flex flex-wrap gap-2 justify-center px-4">
          <span className="text-[11px] px-2.5 py-1 bg-slate-800 border border-slate-700 rounded text-slate-400">
            "NPS 65'e çıkarmak için KR öner"
          </span>
          <span className="text-[11px] px-2.5 py-1 bg-slate-800 border border-slate-700 rounded text-slate-400">
            "Destek yanıt süresi KR'ları"
          </span>
          <span className="text-[11px] px-2.5 py-1 bg-slate-800 border border-slate-700 rounded text-slate-400">
            "PDF belgemden KR çıkar"
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4" ref={scrollEndRef}>
      {messages.map((msg, _msgIndex) => (
        <div
          key={msg.id}
          className={`flex gap-3 animate-fade-in ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
        >
          <div
            className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
              msg.role === 'user'
                ? 'bg-slate-800 text-slate-300'
                : 'bg-sky-950/50 text-sky-400'
            }`}
          >
            {msg.role === 'user' ? (
              <span className="text-[11px] font-medium">S</span>
            ) : (
              <Bot className="w-4 h-4" />
            )}
          </div>

          <div
            className={`flex-1 max-w-[calc(100%-2.5rem)] ${
              msg.role === 'user' ? 'text-right' : ''
            }`}
          >
            <div
              className={`inline-block max-w-[85%] p-3 rounded-2xl ${
                msg.role === 'user'
                  ? 'bg-sky-950/50 border border-sky-500/30 text-slate-100 rounded-tr-none'
                  : 'bg-slate-950 border border-slate-700 text-slate-100 rounded-tl-none'
              }`}
            >
              <p className="whitespace-pre-wrap text-sm">{msg.text}</p>

              {msg.attachmentNames && msg.attachmentNames.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {msg.attachmentNames.map((name, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] bg-slate-900 border border-slate-700 text-slate-300"
                    >
                      <FileText className="w-3 h-3" />
                      <span className="truncate max-w-[120px]">{name}</span>
                    </span>
                  ))}
                </div>
              )}

              {msg.sources && renderSources(msg.sources)}

              {renderProposedKrs(msg, proposalSelections[msg.id])}
            </div>

            <div className="mt-1 flex items-center gap-1.5 justify-end">
              {msg.addedToCanvas && (
                <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950/50 border border-emerald-500/30 text-emerald-300 flex items-center gap-1">
                  <Check className="w-3 h-3" />
                  Tuvale eklendi
                </span>
              )}
            </div>
          </div>
        </div>
      ))}
      <div ref={scrollEndRef} />
    </div>
  );
};