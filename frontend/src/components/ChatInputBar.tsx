import React, { useRef } from 'react';
import {
  Paperclip,
  Send,
  Loader2,
  X,
  FileText,
  RotateCcw,
  Globe,
  Upload,
  Bot,
} from 'lucide-react';
import { ChatAttachment } from '../types/okr';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface ChatInputBarProps {
  input: string;
  setInput: (v: string) => void;
  useWebSearch: boolean;
  setUseWebSearch: React.Dispatch<React.SetStateAction<boolean>>;
  attachments: ChatAttachment[];
  setAttachments: React.Dispatch<React.SetStateAction<ChatAttachment[]>>;
  isSending: boolean;
  isDragging: boolean;
  errorMsg: string | null;
  setErrorMsg: (msg: string | null) => void;
  onSend: () => void;
  onResetChat: () => void;
  onClose: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent) => void;
  processFiles: (files: FileList | null) => Promise<void>;
  period: string;
}

export const ChatInputBar: React.FC<ChatInputBarProps> = ({
  input,
  setInput,
  useWebSearch,
  setUseWebSearch,
  attachments,
  setAttachments,
  isSending,
  isDragging,
  errorMsg,
  setErrorMsg,
  onSend,
  onResetChat,
  onClose,
  onDragOver,
  onDragLeave,
  onDrop,
  processFiles,
  period,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleRemoveAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  return (
    <div
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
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
            onClick={() => setUseWebSearch((prev: boolean) => !prev)}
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
            onClick={onResetChat}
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
                onSend();
              }
            }}
            placeholder="AI ile Key Result oluşturun veya eklediğiniz belgeden çıkarın..."
            className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500 resize-none"
          />
          <button
            type="button"
            disabled={isSending || (!input.trim() && attachments.length === 0)}
            onClick={onSend}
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
    </div>
  );
};