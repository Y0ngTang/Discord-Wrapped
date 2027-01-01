import { useMemo, useState } from 'react';
import { BarChart3, Sparkles, User } from 'lucide-react';
import rawStats from './data/stats.json';
import type { WrappedStats } from './types/stats';
import { ServerWrapped } from './views/ServerWrapped';
import { MemberWrapped } from './views/MemberWrapped';
import { formatYearLabel } from './utils/format';

const statsData = rawStats as unknown as WrappedStats;

export function App() {
  const { meta, years } = statsData;
  const [selectedYear, setSelectedYear] = useState<string>(meta.availableYears[0] ?? 'all');
  const [view, setView] = useState<'server' | 'member'>('server');
  const currentYearStats = years[selectedYear];

  const [selectedMemberId, setSelectedMemberId] = useState<string>(
    currentYearStats?.members[0]?.id ?? '',
  );

  const effectiveMemberId = useMemo(() => {
    if (!currentYearStats) return '';
    const exists = currentYearStats.members.some((m) => m.id === selectedMemberId);
    return exists ? selectedMemberId : (currentYearStats.members[0]?.id ?? '');
  }, [currentYearStats, selectedMemberId]);

  const handleOpenMember = (memberId: string) => {
    setSelectedMemberId(memberId);
    setView('member');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!currentYearStats) {
    return (
      <main className="mx-auto flex min-h-screen max-w-3xl items-center justify-center p-6 text-center">
        <div className="glass-card rounded-2xl p-8">
          <h1 className="text-xl font-bold text-white">집계 데이터가 없습니다</h1>
          <p className="mt-2 text-sm text-zinc-400">
            <code className="rounded bg-white/10 px-1.5 py-0.5">python scripts/aggregate.py</code>를
            실행해 <code className="rounded bg-white/10 px-1.5 py-0.5">src/data/stats.json</code>을
            생성해 주세요.
          </p>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen">
      {/* Top Sticky Bar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0b0d14]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => setView('server')}
            className="flex items-center gap-2.5 text-left"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-pink-500 text-white shadow-lg shadow-indigo-500/25">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-bold leading-none text-white">Discord Wrapped</p>
              <p className="mt-0.5 text-[11px] leading-none text-zinc-400">{meta.serverName}</p>
            </div>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {/* Year Switcher */}
            <div className="inline-flex rounded-xl border border-white/10 bg-white/[0.04] p-1">
              {meta.availableYears.map((yk) => {
                const active = yk === selectedYear;
                return (
                  <button
                    type="button"
                    key={yk}
                    onClick={() => setSelectedYear(yk)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      active
                        ? 'bg-indigo-500 text-white shadow-sm'
                        : 'text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    {formatYearLabel(yk)}
                  </button>
                );
              })}
            </div>

            {/* View Switcher */}
            <div className="inline-flex rounded-xl border border-white/10 bg-white/[0.04] p-1">
              <button
                type="button"
                onClick={() => setView('server')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition ${
                  view === 'server'
                    ? 'bg-white/15 text-white'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                서버 결산
              </button>
              <button
                type="button"
                onClick={() => setView('member')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition ${
                  view === 'member'
                    ? 'bg-white/15 text-white'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <User className="h-3.5 w-3.5" />
                멤버 Wrapped
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 sm:pt-8">
        {view === 'server' ? (
          <ServerWrapped
            serverName={meta.serverName}
            yearKey={selectedYear}
            stats={currentYearStats}
            onSelectMember={handleOpenMember}
          />
        ) : (
          <MemberWrapped
            serverName={meta.serverName}
            yearKey={selectedYear}
            members={currentYearStats.members}
            selectedMemberId={effectiveMemberId}
            onSelectMember={setSelectedMemberId}
          />
        )}
      </main>

      <footer className="border-t border-white/[0.06] py-6 text-center text-[11px] text-zinc-500">
        시간 기준: KST (UTC+9) · 토큰화: {meta.tokenizer} · 생성:{' '}
        {meta.generatedAt.slice(0, 16).replace('T', ' ')}
      </footer>
    </div>
  );
}

export default App;
