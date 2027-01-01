import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Calendar,
  ChevronRight,
  Flame,
  Hash,
  Heart,
  Image as ImageIcon,
  MessageSquare,
  Reply,
  Smile,
  Users,
} from 'lucide-react';
import type { YearStats } from '../types/stats';
import { EmojiBadge } from '../components/EmojiBadge';
import { Heatmap } from '../components/Heatmap';
import { MemberAvatar } from '../components/MemberAvatar';
import {
  WEEKDAY_LABELS,
  formatDateKorean,
  formatHourKST,
  formatNumber,
  formatYearLabel,
  getPeakSlot,
} from '../utils/format';

interface ServerWrappedProps {
  serverName: string;
  yearKey: string;
  stats: YearStats;
  onSelectMember: (memberId: string) => void;
}

export function ServerWrapped({
  serverName,
  yearKey,
  stats,
  onSelectMember,
}: ServerWrappedProps) {
  const { summary, monthly, daily, heatmap, channels, topWords, topEmojis, members } = stats;
  const peak = getPeakSlot(heatmap);
  const maxChannelMsg = Math.max(1, ...channels.map((c) => c.messages));
  const maxWordCount = Math.max(1, ...topWords.map((w) => w.count));
  const maxMemberMsg = Math.max(1, ...members.map((m) => m.summary.messages));

  const dailyTickInterval = Math.max(1, Math.floor(daily.length / 8));

  const kpis = [
    {
      label: '총 메시지',
      value: formatNumber(summary.totalMessages),
      sub: `평균 ${summary.avgMessageLength}자 / 건`,
      icon: MessageSquare,
      accent: 'text-indigo-300',
    },
    {
      label: '활성 멤버',
      value: `${formatNumber(summary.activeMembers)}명`,
      sub: `활성일 ${formatNumber(summary.activeDays)}일`,
      icon: Users,
      accent: 'text-pink-300',
    },
    {
      label: '일평균 메시지',
      value: formatNumber(summary.avgMessagesPerActiveDay),
      sub: `최장 연속 ${formatNumber(summary.longestStreakDays)}일`,
      icon: Flame,
      accent: 'text-amber-300',
    },
    {
      label: '답장 / 첨부 / 리액션',
      value: formatNumber(summary.totalReplies),
      sub: `첨부 ${formatNumber(summary.totalAttachments)} · 리액션 ${formatNumber(summary.totalReactions)}`,
      icon: Reply,
      accent: 'text-emerald-300',
    },
  ];

  return (
    <div className="animate-card-in space-y-6 pb-16">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-indigo-500/20 via-purple-500/10 to-pink-500/15 p-6 sm:p-10">
        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-indigo-100">
              <Calendar className="h-3.5 w-3.5" />
              {formatYearLabel(yearKey)} 서버 결산 · KST 기준
            </span>
            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
              {serverName}
            </h1>
            <p className="max-w-xl text-sm text-zinc-300 sm:text-base">
              총 <strong className="tabular-nums text-white">{formatNumber(summary.totalMessages)}건</strong>의
              메시지와{' '}
              <strong className="tabular-nums text-white">{formatNumber(summary.totalReactions)}개</strong>의
              리액션이 오갔어요.
            </p>
          </div>

          {summary.mostActiveDate && (
            <div className="rounded-2xl border border-white/10 bg-black/25 px-5 py-4 backdrop-blur">
              <p className="text-xs font-medium text-zinc-400">가장 활발했던 날</p>
              <p className="mt-1 text-lg font-bold text-white">
                {formatDateKorean(summary.mostActiveDate.date)}
              </p>
              <p className="text-sm font-semibold text-indigo-300 tabular-nums">
                하루 {formatNumber(summary.mostActiveDate.count)}건
              </p>
            </div>
          )}
        </div>
      </section>

      {/* KPI Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map(({ label, value, sub, icon: Icon, accent }) => (
          <div key={label} className="glass-card rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-400">{label}</span>
              <Icon className={`h-4 w-4 ${accent}`} />
            </div>
            <p className="mt-3 text-2xl font-bold tracking-tight text-white tabular-nums sm:text-3xl">
              {value}
            </p>
            <p className="mt-1 text-xs text-zinc-400 tabular-nums">{sub}</p>
          </div>
        ))}
      </section>

      {/* Monthly + Daily Charts */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="glass-card rounded-2xl p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-white">월별 메시지 추이</h2>
              <p className="text-xs text-zinc-400">1월 ~ 12월 합계 (KST)</p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis
                  dataKey="month"
                  tickFormatter={(m) => `${m}월`}
                  tick={{ fill: '#a1a1aa', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#a1a1aa', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                  labelFormatter={(m) => `${m}월`}
                  formatter={(value, name) => [
                    name === 'messages'
                      ? `${formatNumber(Number(value))}건`
                      : `${formatNumber(Number(value))}명`,
                    name === 'messages' ? '메시지' : '활성 멤버',
                  ]}
                  itemStyle={{ color: '#e4e4e7' }}
                  labelStyle={{ color: '#a5b4fc', fontWeight: 600 }}
                />
                <Bar dataKey="messages" fill="#818cf8" radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5 sm:p-6">
          <div className="mb-4">
            <h2 className="text-base font-bold text-white">일별 활동 추이</h2>
            <p className="text-xs text-zinc-400">기간 내 날짜별 메시지 밀도</p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={daily} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="dailyAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ec4899" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#ec4899" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis
                  dataKey="date"
                  interval={dailyTickInterval}
                  tickFormatter={(d: string) => d.slice(5)}
                  tick={{ fill: '#a1a1aa', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#a1a1aa', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  labelFormatter={(d) => formatDateKorean(String(d))}
                  formatter={(value) => [`${formatNumber(Number(value))}건`, '메시지']}
                  itemStyle={{ color: '#e4e4e7' }}
                  labelStyle={{ color: '#f9a8d4', fontWeight: 600 }}
                />
                <Area
                  type="monotone"
                  dataKey="messages"
                  stroke="#ec4899"
                  strokeWidth={2}
                  fill="url(#dailyAreaGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Heatmap */}
      <section className="glass-card rounded-2xl p-5 sm:p-6">
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-white">요일 × 시간대 활동 히트맵</h2>
            <p className="text-xs text-zinc-400">한국 시간(KST, UTC+9) 기준으로 변환된 활동 분포</p>
          </div>
          {peak.count > 0 && (
            <div className="inline-flex items-center gap-2 rounded-xl border border-indigo-400/20 bg-indigo-500/10 px-3 py-1.5 text-xs text-indigo-200 tabular-nums">
              피크 타임:{' '}
              <strong className="text-white">
                {WEEKDAY_LABELS[peak.weekday]}요일 {formatHourKST(peak.hour)}
              </strong>{' '}
              ({formatNumber(peak.count)}건)
            </div>
          )}
        </div>
        <Heatmap heatmap={heatmap} />
      </section>

      {/* Channels + Member Ranking */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="glass-card rounded-2xl p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <Hash className="h-4 w-4 text-indigo-300" />
            <h2 className="text-base font-bold text-white">채널별 활동량</h2>
          </div>
          <div className="space-y-4">
            {channels.map((ch) => {
              const widthPct = Math.max(4, (ch.messages / maxChannelMsg) * 100);
              const share = summary.totalMessages
                ? ((ch.messages / summary.totalMessages) * 100).toFixed(1)
                : '0.0';
              return (
                <div key={ch.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="truncate font-semibold text-zinc-100">#{ch.name}</span>
                      {ch.category && (
                        <span className="hidden truncate rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-zinc-400 sm:inline">
                          {ch.category}
                        </span>
                      )}
                    </div>
                    <span className="shrink-0 text-xs text-zinc-300 tabular-nums">
                      <strong className="text-white">{formatNumber(ch.messages)}</strong>건 ({share}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-sky-400"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-zinc-400 tabular-nums">
                    <span>멤버 {ch.activeMembers}명</span>
                    <span>답장 {formatNumber(ch.replies)}</span>
                    <span>첨부 {formatNumber(ch.attachments)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-pink-300" />
              <h2 className="text-base font-bold text-white">멤버별 활동량 랭킹</h2>
            </div>
            <span className="text-[11px] text-zinc-400">클릭해서 Wrapped 보기</span>
          </div>
          <div className="space-y-2">
            {members.map((m) => {
              const barPct = Math.max(4, (m.summary.messages / maxMemberMsg) * 100);
              return (
                <button
                  type="button"
                  key={m.id}
                  onClick={() => onSelectMember(m.id)}
                  className="group flex w-full items-center gap-3 rounded-xl border border-transparent bg-white/[0.025] px-3 py-2.5 text-left transition hover:border-white/15 hover:bg-white/[0.07]"
                >
                  <span className="w-6 text-center text-xs font-bold text-zinc-400 tabular-nums">
                    {m.rank}
                  </span>
                  <MemberAvatar name={m.name} color={m.avatarColor} size="md" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-zinc-100">{m.name}</span>
                      <span className="shrink-0 text-xs text-zinc-300 tabular-nums">
                        <strong className="text-white">{formatNumber(m.summary.messages)}</strong>건 ·{' '}
                        {m.sharePercent}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${barPct}%`,
                          backgroundColor: m.avatarColor,
                        }}
                      />
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500 transition group-hover:translate-x-0.5 group-hover:text-white" />
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Words + Emojis */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="glass-card rounded-2xl p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-white">가장 많이 쓴 단어</h2>
            <span className="text-[11px] text-zinc-400">불용어 제외 상위 {topWords.length}개</span>
          </div>
          {topWords.length === 0 ? (
            <p className="text-sm text-zinc-400">추출된 단어가 없습니다.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {topWords.map((item, idx) => {
                const weight = item.count / maxWordCount;
                const isTop3 = idx < 3;
                return (
                  <span
                    key={item.word}
                    className={`inline-flex items-baseline gap-1.5 rounded-xl border px-3 py-1.5 transition ${
                      isTop3
                        ? 'border-indigo-400/35 bg-indigo-500/20 text-white'
                        : 'border-white/10 bg-white/[0.04] text-zinc-200'
                    }`}
                    style={{
                      fontSize: `${(0.78 + weight * 0.48).toFixed(2)}rem`,
                    }}
                  >
                    <span className="font-semibold">{item.word}</span>
                    <span className="text-[11px] text-zinc-400 tabular-nums">
                      {formatNumber(item.count)}
                    </span>
                  </span>
                );
              })}
            </div>
          )}
        </div>

        <div className="glass-card rounded-2xl p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Smile className="h-4 w-4 text-amber-300" />
              <h2 className="text-base font-bold text-white">인기 이모지</h2>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-zinc-400">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-indigo-400" /> 본문
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-pink-400" /> 리액션
              </span>
              {(summary.relayEmojiCount ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-amber-400" /> 봇 확대
                </span>
              )}
            </div>
          </div>

          {topEmojis.length === 0 ? (
            <p className="text-sm text-zinc-400">집계된 이모지가 없습니다.</p>
          ) : (
            <div className="space-y-3">
              {topEmojis.slice(0, 10).map((em) => {
                const relayCount = em.relayCount ?? 0;
                const textPct = em.count > 0 ? (em.inTextCount / em.count) * 100 : 0;
                const reactPct = em.count > 0 ? (em.reactionCount / em.count) * 100 : 0;
                const relayPct = em.count > 0 ? (relayCount / em.count) * 100 : 0;
                return (
                  <div key={em.key} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        <EmojiBadge name={em.name} isCustom={em.isCustom} size="sm" />
                        <span className="truncate text-zinc-400 tabular-nums">
                          본문 {formatNumber(em.inTextCount)} · 리액션 {formatNumber(em.reactionCount)}
                          {relayCount > 0 ? ` · 봇 확대 ${formatNumber(relayCount)}` : ''}
                        </span>
                      </div>
                      <span className="shrink-0 font-semibold text-white tabular-nums">
                        {formatNumber(em.count)}
                      </span>
                    </div>
                    <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                      <div className="h-full bg-indigo-400" style={{ width: `${textPct}%` }} />
                      <div className="h-full bg-pink-400" style={{ width: `${reactPct}%` }} />
                      {relayCount > 0 && (
                        <div className="h-full bg-amber-400" style={{ width: `${relayPct}%` }} />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Compact Meta Counts Footer */}
      <section className="glass-card flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4 text-xs text-zinc-400 tabular-nums">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <span className="inline-flex items-center gap-1.5">
            <Reply className="h-3.5 w-3.5 text-emerald-300" />
            총 답장 {formatNumber(summary.totalReplies)}건
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ImageIcon className="h-3.5 w-3.5 text-sky-300" />
            총 첨부파일 {formatNumber(summary.totalAttachments)}개
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Heart className="h-3.5 w-3.5 text-pink-300" />
            총 리액션 {formatNumber(summary.totalReactions)}개
          </span>
          {(summary.relayEmojiCount ?? 0) > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <Smile className="h-3.5 w-3.5 text-amber-300" />
              봇 이모지 확대 {formatNumber(summary.relayEmojiCount ?? 0)}회 (메시지 수 별도)
            </span>
          )}
        </div>
        <span>총 {formatNumber(summary.totalChars)}자 작성</span>
      </section>
    </div>
  );
}
