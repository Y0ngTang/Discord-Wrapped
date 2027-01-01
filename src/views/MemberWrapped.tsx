import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Hash,
  Heart,
  Image as ImageIcon,
  LayoutGrid,
  Layers,
  MessageSquare,
  Reply,
  Smile,
} from 'lucide-react';
import type { MemberYearStats } from '../types/stats';
import { EmojiBadge } from '../components/EmojiBadge';
import { Heatmap } from '../components/Heatmap';
import { MemberAvatar } from '../components/MemberAvatar';
import {
  WEEKDAY_LABELS,
  formatDateKorean,
  formatHourKST,
  formatNumber,
  formatYearLabel,
} from '../utils/format';

interface MemberWrappedProps {
  serverName: string;
  yearKey: string;
  members: MemberYearStats[];
  selectedMemberId: string;
  onSelectMember: (memberId: string) => void;
}

const SLIDE_TITLES = [
  '오프닝',
  '활동 리듬',
  '단골 채널',
  '단어 & 이모지',
  '소통 & 반응',
  '요약',
] as const;

export function MemberWrapped({
  serverName,
  yearKey,
  members,
  selectedMemberId,
  onSelectMember,
}: MemberWrappedProps) {
  const [mode, setMode] = useState<'cards' | 'scroll'>('cards');
  const [slideIndex, setSlideIndex] = useState(0);

  const member = members.find((m) => m.id === selectedMemberId) ?? members[0];

  useEffect(() => {
    setSlideIndex(0);
  }, [selectedMemberId, yearKey]);

  useEffect(() => {
    if (mode !== 'cards') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (e.key === 'ArrowRight') {
        setSlideIndex((prev) => Math.min(SLIDE_TITLES.length - 1, prev + 1));
      } else if (e.key === 'ArrowLeft') {
        setSlideIndex((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode]);

  if (!member) {
    return (
      <div className="glass-card rounded-2xl p-10 text-center text-sm text-zinc-400">
        표시할 멤버 데이터가 없습니다.
      </div>
    );
  }

  const monthlyData = member.monthly.map((count, idx) => ({
    month: idx + 1,
    messages: count,
  }));
  const maxFavCh = Math.max(1, ...member.favoriteChannels.map((c) => c.messages));
  const maxWord = Math.max(1, ...member.topWords.map((w) => w.count));

  const cardSections: React.ReactNode[] = [
    // 0: Intro
    <div
      key="intro"
      className="relative flex min-h-[380px] flex-col items-center justify-center overflow-hidden rounded-3xl border border-white/10 p-8 text-center sm:p-12"
      style={{
        background: `radial-gradient(circle at 50% 0%, color-mix(in srgb, ${member.avatarColor} 32%, transparent), transparent 68%), rgba(255,255,255,0.03)`,
      }}
    >
      <span className="mb-5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-zinc-200">
        {serverName} · {formatYearLabel(yearKey)}
      </span>
      <MemberAvatar name={member.name} color={member.avatarColor} size="xl" />
      <h2 className="mt-5 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
        {member.name}님의 Wrapped
      </h2>
      <p className="mt-3 text-sm text-zinc-300">
        한 해 동안 작성한 메시지
      </p>
      <p
        className="mt-1 text-5xl font-black tracking-tight tabular-nums sm:text-6xl"
        style={{ color: member.avatarColor }}
      >
        {formatNumber(member.summary.messages)}
        <span className="ml-1 text-xl font-bold text-zinc-300">건</span>
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-xs tabular-nums">
        <span className="rounded-xl border border-white/10 bg-black/25 px-3.5 py-2 text-zinc-200">
          서버 활동량 <strong className="text-white">{member.rank}위</strong>
        </span>
        <span className="rounded-xl border border-white/10 bg-black/25 px-3.5 py-2 text-zinc-200">
          전체 대비 <strong className="text-white">{member.sharePercent}%</strong>
        </span>
        <span className="rounded-xl border border-white/10 bg-black/25 px-3.5 py-2 text-zinc-200">
          평균 <strong className="text-white">{member.summary.avgMessageLength}자</strong> / 건
        </span>
      </div>
    </div>,

    // 1: Activity Rhythm
    <div key="rhythm" className="glass-card min-h-[380px] space-y-6 rounded-3xl p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">활동 리듬 (KST)</p>
          <h3 className="mt-1 text-2xl font-bold text-white">
            주로{' '}
            <span style={{ color: member.avatarColor }}>
              {WEEKDAY_LABELS[member.summary.peakWeekday]}요일 {formatHourKST(member.summary.peakHour)}
            </span>
            에 활발했어요
          </h3>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-zinc-300 tabular-nums">
          <Clock className="h-3.5 w-3.5" style={{ color: member.avatarColor }} />
          활동일 {member.summary.activeDays}일 · 최장 연속 {member.summary.longestStreakDays}일
        </div>
      </div>

      <div className="h-44 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={monthlyData} margin={{ top: 6, right: 4, left: -20, bottom: 0 }}>
            <XAxis
              dataKey="month"
              tickFormatter={(m) => `${m}월`}
              tick={{ fill: '#a1a1aa', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis tick={{ fill: '#a1a1aa', fontSize: 10 }} axisLine={false} tickLine={false} />
            <Tooltip
              cursor={{ fill: 'rgba(255,255,255,0.05)' }}
              labelFormatter={(m) => `${m}월`}
              formatter={(v) => [`${formatNumber(Number(v))}건`, '메시지']}
              itemStyle={{ color: '#e4e4e7' }}
            />
            <Bar dataKey="messages" fill={member.avatarColor} radius={[5, 5, 0, 0]} maxBarSize={32} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <Heatmap heatmap={member.heatmap} accent="custom" accentColor={member.avatarColor} compact />
    </div>,

    // 2: Favorite Channels
    <div key="channels" className="glass-card flex min-h-[380px] flex-col justify-center rounded-3xl p-6 sm:p-8">
      <div className="mb-6 flex items-center gap-2">
        <Hash className="h-5 w-5" style={{ color: member.avatarColor }} />
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">자주 머문 채널</p>
          <h3 className="text-2xl font-bold text-white">
            {member.favoriteChannels[0]
              ? `#${member.favoriteChannels[0].name}에서 가장 많이 대화했어요`
              : '채널 기록이 없어요'}
          </h3>
        </div>
      </div>

      <div className="space-y-4">
        {member.favoriteChannels.slice(0, 6).map((ch, idx) => {
          const pct = Math.max(5, (ch.messages / maxFavCh) * 100);
          const share = member.summary.messages
            ? ((ch.messages / member.summary.messages) * 100).toFixed(1)
            : '0.0';
          return (
            <div key={ch.id} className="space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-zinc-100">
                  <span className="mr-2 text-xs text-zinc-500 tabular-nums">0{idx + 1}</span>
                  #{ch.name}
                </span>
                <span className="text-xs text-zinc-300 tabular-nums">
                  <strong className="text-white">{formatNumber(ch.messages)}</strong>건 ({share}%)
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: member.avatarColor,
                    opacity: Math.max(0.45, 1 - idx * 0.12),
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>,

    // 3: Words & Emojis
    <div key="words" className="glass-card min-h-[380px] space-y-6 rounded-3xl p-6 sm:p-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">나의 언어</p>
        <h3 className="mt-1 text-2xl font-bold text-white">자주 쓴 단어와 이모지</h3>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="space-y-3">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-zinc-200">
            <MessageSquare className="h-4 w-4" style={{ color: member.avatarColor }} />
            Top 단어
          </div>
          {member.topWords.length === 0 ? (
            <p className="text-xs text-zinc-400">추출된 단어가 없습니다.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {member.topWords.map((w, idx) => {
                const ratio = w.count / maxWord;
                return (
                  <span
                    key={w.word}
                    className={`inline-flex items-baseline gap-1 rounded-xl border px-2.5 py-1 ${
                      idx < 3
                        ? 'border-white/25 bg-white/10 text-white'
                        : 'border-white/10 bg-white/[0.04] text-zinc-300'
                    }`}
                    style={{ fontSize: `${(0.78 + ratio * 0.36).toFixed(2)}rem` }}
                  >
                    <span className="font-semibold">{w.word}</span>
                    <span className="text-[11px] text-zinc-400 tabular-nums">{w.count}</span>
                  </span>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-zinc-200">
            <Smile className="h-4 w-4 text-amber-300" />
            Top 이모지
          </div>
          {member.topEmojis.length === 0 ? (
            <p className="text-xs text-zinc-400">집계된 이모지가 없습니다.</p>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {member.topEmojis.slice(0, 8).map((em) => (
                <div
                  key={em.key}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5"
                >
                  <EmojiBadge name={em.name} isCustom={em.isCustom} size="md" />
                  <span className="text-xs font-semibold text-zinc-200 tabular-nums">
                    {formatNumber(em.count)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>,

    // 4: Interactions / Replies / Attachments / Reactions
    <div key="interactions" className="glass-card min-h-[380px] space-y-6 rounded-3xl p-6 sm:p-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">소통과 반응</p>
        <h3 className="mt-1 text-2xl font-bold text-white">답장, 첨부파일, 리액션 통계</h3>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <Reply className="h-4 w-4 text-emerald-300" />
          <p className="mt-2 text-2xl font-bold text-white tabular-nums">
            {formatNumber(member.summary.repliesSent)}
          </p>
          <p className="text-xs text-zinc-400">보낸 답장</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <Reply className="h-4 w-4 rotate-180 text-sky-300" />
          <p className="mt-2 text-2xl font-bold text-white tabular-nums">
            {formatNumber(member.summary.repliesReceived)}
          </p>
          <p className="text-xs text-zinc-400">받은 답장</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <ImageIcon className="h-4 w-4 text-amber-300" />
          <p className="mt-2 text-2xl font-bold text-white tabular-nums">
            {formatNumber(member.summary.attachments)}
          </p>
          <p className="text-xs text-zinc-400">첨부파일</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <Heart className="h-4 w-4 text-pink-300" />
          <p className="mt-2 text-2xl font-bold text-white tabular-nums">
            {formatNumber(member.summary.reactionsReceived)}
          </p>
          <p className="text-xs text-zinc-400 tabular-nums">
            받은 리액션 (준 {formatNumber(member.summary.reactionsGiven)})
          </p>
        </div>
      </div>

      {(member.summary.relayEmojiCount ?? 0) > 0 && (
        <div className="flex items-center justify-between rounded-2xl border border-amber-400/20 bg-amber-500/10 px-4 py-3 text-xs text-amber-100 tabular-nums">
          <span className="inline-flex items-center gap-2 font-medium">
            <Smile className="h-4 w-4 text-amber-300" />
            미니쿠다 이모지 확대 사용
          </span>
          <span className="font-bold text-white">
            {formatNumber(member.summary.relayEmojiCount ?? 0)}회{' '}
            <span className="font-normal text-amber-200/80">(메시지 수 미포함)</span>
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="space-y-2.5">
          <h4 className="text-xs font-semibold text-zinc-300">내가 가장 많이 답장한 멤버</h4>
          {member.interactions.topRepliedTo.length === 0 ? (
            <p className="text-xs text-zinc-500">답장 기록이 없습니다.</p>
          ) : (
            member.interactions.topRepliedTo.map((item) => (
              <div
                key={item.memberId}
                className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-white/[0.025] px-3.5 py-2 text-sm"
              >
                <span className="font-medium text-zinc-100">{item.name}</span>
                <span className="text-xs font-semibold text-zinc-300 tabular-nums">
                  {formatNumber(item.count)}회
                </span>
              </div>
            ))
          )}
        </div>

        <div className="space-y-2.5">
          <h4 className="text-xs font-semibold text-zinc-300">나에게 가장 많이 답장한 멤버</h4>
          {member.interactions.topRepliedBy.length === 0 ? (
            <p className="text-xs text-zinc-500">받은 답장 기록이 없습니다.</p>
          ) : (
            member.interactions.topRepliedBy.map((item) => (
              <div
                key={item.memberId}
                className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-white/[0.025] px-3.5 py-2 text-sm"
              >
                <span className="font-medium text-zinc-100">{item.name}</span>
                <span className="text-xs font-semibold text-zinc-300 tabular-nums">
                  {formatNumber(item.count)}회
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>,

    // 5: Summary
    <div
      key="summary"
      className="flex min-h-[380px] flex-col justify-between rounded-3xl border border-white/15 p-6 sm:p-8"
      style={{
        background: `linear-gradient(145deg, color-mix(in srgb, ${member.avatarColor} 20%, rgba(15,18,29,0.95)), rgba(15,18,29,0.95))`,
      }}
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <MemberAvatar name={member.name} color={member.avatarColor} size="lg" />
          <div>
            <p className="text-xs text-zinc-400">
              {serverName} · {formatYearLabel(yearKey)}
            </p>
            <h3 className="text-2xl font-extrabold text-white">{member.name}</h3>
          </div>
        </div>
        <div className="text-right tabular-nums">
          <p className="text-xs text-zinc-400">서버 순위</p>
          <p className="text-2xl font-black" style={{ color: member.avatarColor }}>
            #{member.rank}
          </p>
        </div>
      </div>

      <div className="my-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[
          ['총 메시지', `${formatNumber(member.summary.messages)}건`],
          ['전체 비중', `${member.sharePercent}%`],
          ['활동 일수', `${formatNumber(member.summary.activeDays)}일`],
          ['최장 연속', `${formatNumber(member.summary.longestStreakDays)}일`],
          ['최애 채널', member.favoriteChannels[0] ? `#${member.favoriteChannels[0].name}` : '-'],
          ['최다 단어', member.topWords[0] ? member.topWords[0].word : '-'],
          ['피크 시간', `${WEEKDAY_LABELS[member.summary.peakWeekday]} ${formatHourKST(member.summary.peakHour)}`],
          ['보낸 답장', `${formatNumber(member.summary.repliesSent)}회`],
          ['받은 리액션', `${formatNumber(member.summary.reactionsReceived)}개`],
        ].map(([label, val]) => (
          <div key={label} className="rounded-xl border border-white/10 bg-black/25 p-3.5">
            <p className="text-[11px] text-zinc-400">{label}</p>
            <p className="mt-1 truncate text-base font-bold text-white tabular-nums">{val}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400 tabular-nums">
        <span>
          가장 활발했던 날:{' '}
          {member.summary.mostActiveDate
            ? `${formatDateKorean(member.summary.mostActiveDate.date)} (${formatNumber(member.summary.mostActiveDate.count)}건)`
            : '-'}
        </span>
        <span>
          총 {formatNumber(member.summary.totalChars)}자 작성
          {(member.summary.relayEmojiCount ?? 0) > 0
            ? ` · 이모지 확대 ${formatNumber(member.summary.relayEmojiCount ?? 0)}회`
            : ''}
        </span>
      </div>
    </div>,
  ];

  return (
    <div className="animate-card-in space-y-5 pb-16">
      {/* Member Selector + View Mode Toggle */}
      <div className="glass-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          {members.map((m) => {
            const active = m.id === member.id;
            return (
              <button
                type="button"
                key={m.id}
                onClick={() => onSelectMember(m.id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'border-white/30 bg-white/15 text-white'
                    : 'border-white/5 bg-white/[0.03] text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-100'
                }`}
              >
                <MemberAvatar name={m.name} color={m.avatarColor} size="sm" />
                <span>{m.name}</span>
              </button>
            );
          })}
        </div>

        <div className="inline-flex shrink-0 self-start rounded-xl border border-white/10 bg-black/25 p-1 sm:self-auto">
          <button
            type="button"
            onClick={() => setMode('cards')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              mode === 'cards' ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            카드 보기
          </button>
          <button
            type="button"
            onClick={() => setMode('scroll')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              mode === 'scroll' ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            한눈에
          </button>
        </div>
      </div>

      {mode === 'cards' ? (
        <div className="mx-auto max-w-3xl space-y-4">
          {/* Progress Segments */}
          <div className="grid grid-cols-6 gap-1.5">
            {SLIDE_TITLES.map((title, idx) => (
              <button
                type="button"
                key={title}
                onClick={() => setSlideIndex(idx)}
                className="group space-y-1.5 text-left"
                aria-label={`${title} 카드로 이동`}
              >
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: idx <= slideIndex ? '100%' : '0%',
                      backgroundColor: member.avatarColor,
                    }}
                  />
                </div>
                <span
                  className={`hidden truncate text-[11px] sm:block ${
                    idx === slideIndex ? 'font-semibold text-white' : 'text-zinc-500 group-hover:text-zinc-300'
                  }`}
                >
                  {title}
                </span>
              </button>
            ))}
          </div>

          <div key={`${member.id}-${yearKey}-${slideIndex}`} className="animate-card-in">
            {cardSections[slideIndex]}
          </div>

          {/* Prev / Next Controls */}
          <div className="flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              disabled={slideIndex === 0}
              onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-zinc-200 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" />
              이전
            </button>

            <span className="text-xs text-zinc-400 tabular-nums">
              {slideIndex + 1} / {SLIDE_TITLES.length} · {SLIDE_TITLES[slideIndex]}
              <span className="ml-2 hidden text-zinc-500 sm:inline">(← / → 키 이동)</span>
            </span>

            <button
              type="button"
              disabled={slideIndex === SLIDE_TITLES.length - 1}
              onClick={() => setSlideIndex((i) => Math.min(SLIDE_TITLES.length - 1, i + 1))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/15 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/25 disabled:cursor-not-allowed disabled:opacity-35"
            >
              다음
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="mx-auto max-w-4xl space-y-6">{cardSections}</div>
      )}
    </div>
  );
}
