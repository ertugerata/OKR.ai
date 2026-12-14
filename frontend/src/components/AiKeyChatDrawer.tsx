import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Check,
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  Paperclip,
  PlusCircle,
  RotateCcw,
  Send,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  AiKeyChatMessage,
  ChatAttachment,
  OkrNodeRecord,
  SuggestedKeyResult,
} from '../types/okr';
import {
  addKeyResultsToObjective,
  createObjectiveWithKrs,
  fetchObjectivesByPeriod,
  sendAiKeyChat,
} from '../services/okrService';

interface AiKeyChatDrawerProps {
  isOpen: boolean;
  period: string;
  onClose: () => void;
  onCreated: () => void;
}

const MAX_ATTACHMENT_BYTES = 12 * 1024 * 1024;
const TEXT_EXTENSIONS = ['.txt', '.md', '.csv', '.json', '.tsv', '.xml', '.yaml', '.yml'];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isTextFile(file: File): boolean {
  if (file.type.startsWith('text/') || file.type === 'application/json') {
    return true;
  }
  const lower = file.name.toLowerCase();
  return TEXT_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error(`${file.name} okunamadı.`));
    reader.readAsDataURL(file);
  });
}

interface ProposalSelectionState {
  selectedIndices: number[];
  targetObjectiveId: string;
  newObjectiveTitle: string;
}

export const AiKeyChatDrawer: React.FC<AiKeyChatDrawerProps> = ({
  isOpen,
  period,
  onClose,
  onCreated,
}) => {
  const [messages, setMessages] = useState<AiKeyChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [useWebSearch, setUseWebSearch] = useState(true);
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [objectives, setObjectives] = useState<OkrNodeRecord[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [savingMessageId, setSavingMessageId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [proposalSelections, setProposalSelections] = useState<
    Record<string, ProposalSelectionState>
  >({});

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    fetchObjectivesByPeriod(period)
      .then(setObjectives)
      .catch(() => setObjectives([]));
  }, [isOpen, period]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  if (!isOpen) return null;

  const processFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);
    const nextAttachments: ChatAttachment[] = [];

    for (const file of Array.from(fileList)) {
      if (file.size > MAX_ATTACHMENT_BYTES) {
        setErrorMsg(`"${file.name}" dosyası 12 MB sınırını aşıyor.`);
        continue;
      }
      try {
        if (isTextFile(file)) {
          const textContent = (await file.text()).slice(0, 120000);
          nextAttachments.push({
            id: `${file.name}-${Date.now()}-${Math.random()}`,
            name: file.name,
            mimeType: file.type || 'text/plain',
            size: file.size,
            textContent,
          });
        } else {
          const mimeType = file.type || 'application/pdf';
          const supportedBinary =
            mimeType === 'application/pdf' || mimeType.startsWith('image/');
          if (!supportedBinary) {
            setErrorMsg(
              `"${file.name}" formatı desteklenmiyor. PDF, görsel (PNG/JPG/WEBP) veya metin (TXT/MD/CSV/JSON) seçin.`
            );
            continue;
          }
          const dataBase64 = await readFileAsBase64(file);
          nextAttachments.push({
            id: `${file.name}-${Date.now()}-${Math.random()}`,
            name: file.name,
            mimeType,
            size: file.size,
            dataBase64,
          });
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Dosya okunurken hata oluştu.');
      }
    }

    if (nextAttachments.length > 0) {
      setAttachments((prev) => [...prev, ...nextAttachments]);
    }
  };

  const handleRemoveAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  const handleSend = async (overridePrompt?: string) => {
    const trimmed = (overridePrompt ?? input).trim();
    if (!trimmed && attachments.length === 0) return;
    if (isSending) return;

    const userText =
      trimmed ||
      'Eklediğim referans belgeleri inceleyip bu dönem için ölçülebilir Key Result önerileri çıkar.';

    const currentAttachments = [...attachments];
    const userMessage: AiKeyChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: userText,
      attachmentNames: currentAttachments.map((a) => a.name),
    };

    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    if (!overridePrompt) setInput('');
    setAttachments([]);
    setErrorMsg(null);
    setIsSending(true);

    try {
      const result = await sendAiKeyChat({
        messages: nextMessages.map((m) => ({ role: m.role, text: m.text })),
        period,
        useWebSearch,
        attachments: currentAttachments.map((a) => ({
          name: a.name,
          mimeType: a.mimeType,
          dataBase64: a.dataBase64,
          textContent: a.textContent,
        })),
      });

      const assistantId = `assistant-${Date.now()}`;
      const assistantMessage: AiKeyChatMessage = {
        id: assistantId,
        role: 'assistant',
        text: result.reply,
        sources: result.sources,
        proposedObjectiveId: result.proposedObjectiveId,
        proposedObjectiveTitle: result.proposedObjectiveTitle,
        proposedKeyResults: result.proposedKeyResults,
      };

      if (result.proposedKeyResults.length > 0) {
        const matchedObj = objectives.find((o) => o.id === result.proposedObjectiveId);
        const defaultTargetId = matchedObj
          ? matchedObj.id
          : objectives.length > 0
            ? objectives[0].id
            : '__NEW__';
        setProposalSelections((prev) => ({
          ...prev,
          [assistantId]: {
            selectedIndices: result.proposedKeyResults.map((_, idx) => idx),
            targetObjectiveId: defaultTargetId,
            newObjectiveTitle:
              result.proposedObjectiveTitle || `${period} Stratejik Hedefi`,
          },
        }));
      }

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'AI sohbet yanıtı alınırken hata oluştu.'
      );
    } finally {
      setIsSending(false);
    }
  };

  const toggleKrSelection = (msgId: string, krIndex: number) => {
    setProposalSelections((prev) => {
      const current = prev[msgId];
      if (!current) return prev;
      const exists = current.selectedIndices.includes(krIndex);
      const nextIndices = exists
        ? current.selectedIndices.filter((i) => i !== krIndex)
        : [...current.selectedIndices, krIndex];
      return {
        ...prev,
        [msgId]: { ...current, selectedIndices: nextIndices },
      };
    });
  };

  const updateProposalTarget = (
    msgId: string,
    patch: Partial<ProposalSelectionState>
  ) => {
    setProposalSelections((prev) => {
      const current = prev[msgId];
      if (!current) return prev;
      return {
        ...prev,
        [msgId]: { ...current, ...patch },
      };
    });
  };

  const handleAddProposedKrs = async (msg: AiKeyChatMessage) => {
    const krs = msg.proposedKeyResults ?? [];
    const selection = proposalSelections[msg.id];
    if (!selection || krs.length === 0) return;

    const chosenKrs: SuggestedKeyResult[] = krs.filter((_, idx) =>
      selection.selectedIndices.includes(idx)
    );
    if (chosenKrs.length === 0) {
      setErrorMsg('Lütfen tuvale eklemek için en az bir Key Result seçin.');
      return;
    }

    setErrorMsg(null);
    setSavingMessageId(msg.id);
    try {
      if (selection.targetObjectiveId === '__NEW__') {
        const title = selection.newObjectiveTitle.trim() || `${period} Yeni Hedef`;
        await createObjectiveWithKrs({
          title,
          description: 'AI & Web Key Asistanı üzerinden oluşturuldu.',
          period,
          keyResults: chosenKrs,
          conflicts: [],
        });
      } else {
        await addKeyResultsToObjective(
          selection.targetObjectiveId,
          period,
          chosenKrs
        );
      }

      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, addedToCanvas: true } : m))
      );
      const refreshedObjectives = await fetchObjectivesByPeriod(period);
      setObjectives(refreshedObjectives);
      onCreated();
    } catch {
      setErrorMsg('Key Result eklenirken bir hata oluştu.');
    } finally {
      setSavingMessageId(null);
    }
  };

  const handleResetChat = () => {
    setMessages([]);
    setAttachments([]);
    setErrorMsg(null);
    setProposalSelections({});
  };

  return (
    <aside
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        void processFiles(e.dataTransfer.files);
      }}
      className="fixed top-16 right-0 bottom-0 w-full sm:w-[480px] z-40 bg-slate-900 border-l border-slate-800 shadow-2xl flex flex-col"
    >
      {/* Üst Başlık */}
      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2 bg-slate-950/60">
        <div className="flex items-center gap-2 min-w-0">
          <Bot className="w-5 h-5 text-sky-400 shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-100 truncate">
                AI & Web Key Asistanı
              </h2>
              <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 shrink-0">
                {period}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">
              Web araması ve referans belgelerden SMART KR çıkarın
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setUseWebSearch((v) => !v)}
            title="Google Web Araması"
            className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 border transition ${
              useWebSearch
                ? 'bg-sky-950/70 border-sky-500/50 text-sky-300'
                : 'bg-slate-800 border-slate-700 text-slate-400'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Web {useWebSearch ? 'Açık' : 'Kapalı'}</span>
          </button>
          <button
            type="button"
            onClick={handleResetChat}
            title="Sohbeti Temizle"
            className="p-1.5 rounded text-slate-400 hover:text-slate-200 hover:bg-slate-800"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Kapat"
            className="p-1.5 rounded text-slate-400 hover:text-slate-200 hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Sürükle-Bırak Göstergesi */}
      {isDragging && (
        <div className="absolute inset-0 z-50 bg-slate-950/85 border-2 border-dashed border-sky-400 flex flex-col items-center justify-center gap-2 text-sky-300 pointer-events-none">
          <Upload className="w-8 h-8" />
          <span className="text-sm font-medium">
            Referans belgelerini buraya bırakın
          </span>
          <span className="text-xs text-slate-400">
            PDF, TXT, MD, CSV, JSON veya görsel
          </span>
        </div>
      )}

      {/* Mesaj Alanı */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
                <Sparkles className="w-4 h-4" />
                <span>Nasıl Kullanılır?</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Strateji dokümanlarınızı (PDF, Markdown, CSV, TXT veya görsel) seçerek
                yükleyin ya da sektör metriklerini web aramasıyla tarayıp doğrudan OKR
                tuvaline Key Result ekleyin.
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-2 px-3 rounded-lg border border-dashed border-slate-700 hover:border-sky-500 bg-slate-900/70 text-xs text-slate-200 flex items-center justify-center gap-2 transition"
              >
                <Upload className="w-4 h-4 text-sky-400" />
                <span>Referans Belge Seç (PDF, TXT, MD, CSV, Görsel)</span>
              </button>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-medium text-slate-400">
                Hızlı Başlangıç İstemleri
              </span>
              {[
                'Mevcut SaaS sektör benchmarklarına göre müşteri tutma (retention) KR’leri öner.',
                'Ekli referans belgeden ölçülebilir SMART Key Result’lar çıkar.',
                'Destek ve ürün ekipleri için 3 yeni Key Result öner.',
              ].map((promptText, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => void handleSend(promptText)}
                  className="w-full text-left p-2.5 rounded-lg bg-slate-950/60 hover:bg-slate-800/80 border border-slate-800 text-xs text-slate-300 transition"
                >
                  {promptText}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          const selection = proposalSelections[msg.id];
          const krs = msg.proposedKeyResults ?? [];

          return (
            <div
              key={msg.id}
              className={`flex flex-col gap-2 ${isUser ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[92%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                  isUser
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-950 border border-slate-800 text-slate-200'
                }`}
              >
                {msg.attachmentNames && msg.attachmentNames.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {msg.attachmentNames.map((fileName, idx) => (
                      <span
                        key={`${fileName}-${idx}`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-700/70 text-[11px] text-sky-100"
                      >
                        <FileText className="w-3 h-3" />
                        {fileName}
                      </span>
                    ))}
                  </div>
                )}
                <div className="whitespace-pre-wrap">{msg.text}</div>
              </div>

              {/* Web Kaynakları */}
              {!isUser && msg.sources && msg.sources.length > 0 && (
                <div className="max-w-[92%] w-full p-2.5 rounded-lg bg-slate-950/70 border border-slate-800 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-sky-300">
                    <Globe className="w-3.5 h-3.5" />
                    <span>Web Kaynakları</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {msg.sources.map((src, idx) => (
                      <a
                        key={`${src.uri}-${idx}`}
                        href={src.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-300 max-w-full"
                      >
                        <span className="truncate max-w-[200px]">{src.title}</span>
                        <ExternalLink className="w-3 h-3 shrink-0 text-sky-400" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Önerilen Key Result Ekleme Kartı */}
              {!isUser && krs.length > 0 && selection && (
                <div className="max-w-[95%] w-full p-3 rounded-xl bg-slate-950 border border-indigo-500/40 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-indigo-300 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      Önerilen Key Result'lar ({krs.length})
                    </span>
                    {msg.addedToCanvas && (
                      <span className="text-[11px] text-emerald-400 flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" />
                        Tuvale Eklendi
                      </span>
                    )}
                  </div>

                  {/* Hedef Objective Seçimi */}
                  <div className="space-y-1.5">
                    <label className="block text-[11px] text-slate-400">
                      Bağlanacak Hedef (Objective)
                    </label>
                    <select
                      value={selection.targetObjectiveId}
                      onChange={(e) =>
                        updateProposalTarget(msg.id, {
                          targetObjectiveId: e.target.value,
                        })
                      }
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
                    >
                      {objectives.map((obj) => (
                        <option key={obj.id} value={obj.id}>
                          {obj.title}
                        </option>
                      ))}
                      <option value="__NEW__">+ Yeni Hedef (Objective) Oluştur</option>
                    </select>

                    {selection.targetObjectiveId === '__NEW__' && (
                      <input
                        type="text"
                        value={selection.newObjectiveTitle}
                        onChange={(e) =>
                          updateProposalTarget(msg.id, {
                            newObjectiveTitle: e.target.value,
                          })
                        }
                        placeholder="Yeni Hedef başlığı"
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
                      />
                    )}
                  </div>

                  {/* KR Seçim Listesi */}
                  <div className="space-y-1.5">
                    {krs.map((kr, idx) => {
                      const checked = selection.selectedIndices.includes(idx);
                      return (
                        <label
                          key={idx}
                          className={`flex items-start gap-2 p-2 rounded-lg border cursor-pointer transition ${
                            checked
                              ? 'bg-slate-900 border-sky-500/40 text-slate-100'
                              : 'bg-slate-900/40 border-slate-800 text-slate-400'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleKrSelection(msg.id, idx)}
                            className="mt-0.5 accent-sky-500"
                          />
                          <div className="flex-1 min-w-0 text-xs space-y-0.5">
                            <div className="font-medium leading-snug">{kr.title}</div>
                            <div className="text-[11px] text-slate-400">
                              {kr.start_value} → {kr.target_value} {kr.unit} · Ağırlık:{' '}
                              {kr.weight}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    disabled={
                      savingMessageId === msg.id ||
                      selection.selectedIndices.length === 0
                    }
                    onClick={() => void handleAddProposedKrs(msg)}
                    className="w-full py-2 px-3 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                  >
                    {savingMessageId === msg.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <PlusCircle className="w-4 h-4" />
                    )}
                    <span>
                      Seçili Key'leri Tuvale Ekle ({selection.selectedIndices.length})
                    </span>
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {isSending && (
          <div className="flex items-center gap-2 text-xs text-slate-400 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 w-fit">
            <Loader2 className="w-4 h-4 animate-spin text-sky-400" />
            <span>
              {useWebSearch
                ? 'AI belgeleri ve web kaynaklarını analiz ediyor...'
                : 'AI yanıt hazırlıyor...'}
            </span>
          </div>
        )}

        <div ref={scrollEndRef} />
      </div>

      {/* Hata Alanı */}
      {errorMsg && (
        <div className="mx-4 mb-2 p-2.5 rounded-lg bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs flex items-start justify-between gap-2">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-rose-300 hover:text-white shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Seçili Referans Belgeleri */}
      {attachments.length > 0 && (
        <div className="px-4 py-2 border-t border-slate-800 bg-slate-950/60 flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
          {attachments.map((att) => (
            <span
              key={att.id}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-[11px] text-slate-200"
            >
              <FileText className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span className="truncate max-w-[160px]">{att.name}</span>
              <span className="text-slate-400">({formatBytes(att.size)})</span>
              <button
                type="button"
                onClick={() => handleRemoveAttachment(att.id)}
                className="text-slate-400 hover:text-rose-400"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Alt Mesaj ve Dosya Seçim Barı */}
      <div className="p-3 border-t border-slate-800 bg-slate-950/80 space-y-2">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".pdf,.txt,.md,.csv,.json,.tsv,.xml,.yaml,.yml,.png,.jpg,.jpeg,.webp"
          onChange={(e) => {
            void processFiles(e.target.files);
            e.target.value = '';
          }}
          className="hidden"
        />

        <div className="flex items-end gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Referans Belge Seç"
            className="px-2.5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs flex items-center gap-1.5 shrink-0 transition"
          >
            <Paperclip className="w-4 h-4 text-sky-400" />
            <span className="hidden sm:inline">Belge</span>
          </button>

          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSend();
              }
            }}
            placeholder="AI ile Key Result oluşturun veya eklediğiniz belgeden çıkarın..."
            className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500 resize-none"
          />

          <button
            type="button"
            disabled={isSending || (!input.trim() && attachments.length === 0)}
            onClick={() => void handleSend()}
            className="p-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white shrink-0 transition"
            title="Gönder"
          >
            {isSending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    </aside>
  );
};
