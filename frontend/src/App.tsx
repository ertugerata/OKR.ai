import React, { useState } from 'react';
import { OkrCanvas } from './components/OkrCanvas';
import { NewObjectiveModal } from './components/NewObjectiveModal';

export function App() {
  const [period, setPeriod] = useState('2026-Q1');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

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
            onClick={() => setIsModalOpen(true)}
            className="px-3.5 py-1.5 text-sm bg-sky-600 hover:bg-sky-500 rounded-lg font-medium transition"
          >
            + Yeni Hedef (AI)
          </button>
        </div>
      </header>

      <main className="flex-1">
        <OkrCanvas key={`${period}-${refreshKey}`} period={period} />
      </main>

      <NewObjectiveModal
        isOpen={isModalOpen}
        period={period}
        onClose={() => setIsModalOpen(false)}
        onCreated={() => setRefreshKey((k) => k + 1)}
      />
    </div>
  );
}

export default App;
