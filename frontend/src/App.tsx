import { useState } from 'react';
import { MessageSquarePlus, FileText } from 'lucide-react';
import { OkrCanvas } from './components/OkrCanvas';
import { LoginForm } from './components/LoginForm';
import { NewObjectiveModal } from './components/NewObjectiveModal';
import { AiKeyChatDrawer } from './components/AiKeyChatDrawer';
import { RulesPanel } from './components/RulesPanel';

export function App() {
  const [period, setPeriod] = useState('2026-Q1');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isRulesOpen, setIsRulesOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // Check auth state on mount and track changes
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const user = await pb.authStore.isValid;
        setIsLoggedIn(user);
      } catch {
        setIsLoggedIn(false);
      }
    };
    checkAuth();
    const unsub = pb.authStore.onChange((valid) => {
      setIsLoggedIn(valid);
    });
    return () => unsub();
  }, [refreshKey]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      <header className="h-16 border-b border-slate-800 px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-sky-400 font-bold text-lg">OKR.ai</span>
          <span className="hidden sm:inline text-xs text-slate-400">
            Stratejik Karar & Darboğaz Simülatörü
          </span>
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="text-xs px-2.5 py-1 rounded bg-slate-800 text-slate-200 border border-slate-700 focus:outline-none"
          >
            <option value="2026-Q1">2026-Q1</option>
            <option value="2026-Q2">2026-Q2</option>
            <option value="2026-Q3">2026-Q3</option>
            <option value="2026-Q4">2026-Q4</option>
          </select>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsChatOpen((open) => !open)}
            className={`px-3.5 py-1.5 text-sm rounded-lg font-medium flex items-center gap-1.5 border transition ${
              isChatOpen
                ? 'bg-indigo-600 border-indigo-500 text-white'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-100'
            }`}
          >
            <MessageSquarePlus className="w-4 h-4 text-sky-400" />
            <span>AI & Web Key Chat</span>
          </button>
          <button
            onClick={() => setIsRulesOpen(true)}
            className="px-3.5 py-1.5 text-sm rounded-lg font-medium flex items-center gap-1.5 border transition bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-100"
          >
            <FileText className="w-4 h-4 text-emerald-400" />
            <span>Kanıt Kuralları</span>
          </button>
          <button
            onClick={() => setIsModalOpen(true)}
            className="px-3.5 py-1.5 text-sm bg-sky-600 hover:bg-sky-500 rounded-lg font-medium transition"
          >
            + Yeni Hedef (AI)
          </button>
        </div>
      </header>

      {isLoggedIn ? (
        <main className="flex-1">
          <OkrCanvas key={`${period}-${refreshKey}`} period={period} />
        </main>
      ) : (
        <LoginForm
          isOpen={!isLoggedIn}
          onClose={() => setIsLoggedIn(false)}
          onLogin={() => setIsLoggedIn(true)}
        />
      )}
      </main>

      <NewObjectiveModal
        isOpen={isModalOpen}
        period={period}
        onClose={() => setIsModalOpen(false)}
        onCreated={() => setRefreshKey((k) => k + 1)}
      />

      <AiKeyChatDrawer
        isOpen={isChatOpen}
        period={period}
        onClose={() => setIsChatOpen(false)}
        onCreated={() => setRefreshKey((k) => k + 1)}
      />

      <RulesPanel
        isOpen={isRulesOpen}
        period={period}
        onClose={() => setIsRulesOpen(false)}
      />
    </div>
  );
}

export default App;
