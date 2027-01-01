export interface WrappedStats {
  meta: {
    generatedAt: string;
    timezone: 'Asia/Seoul';
    serverName: string;
    availableYears: string[];
    channelCount: number;
    excludedBots: boolean;
    tokenizer: string;
    isSampleData?: boolean;
  };
  years: Record<string, YearStats>;
}

export interface DateCount {
  date: string;
  count: number;
}

export interface YearStats {
  summary: {
    totalMessages: number;
    totalChars: number;
    avgMessageLength: number;
    activeMembers: number;
    activeDays: number;
    avgMessagesPerActiveDay: number;
    longestStreakDays: number;
    mostActiveDate: DateCount | null;
    totalReplies: number;
    totalAttachments: number;
    totalReactions: number;
    relayEmojiCount?: number;
  };
  monthly: Array<{
    month: number;
    messages: number;
    activeMembers: number;
  }>;
  daily: Array<{
    date: string;
    messages: number;
  }>;
  /** [weekday 0=월..6=일][hour 0..23] KST */
  heatmap: number[][];
  channels: Array<{
    id: string;
    name: string;
    category: string | null;
    messages: number;
    activeMembers: number;
    replies: number;
    attachments: number;
  }>;
  topWords: Array<{ word: string; count: number }>;
  topEmojis: Array<{
    key: string;
    name: string;
    isCustom: boolean;
    count: number;
    inTextCount: number;
    reactionCount: number;
    relayCount?: number;
  }>;
  members: MemberYearStats[];
}

export interface MemberYearStats {
  id: string;
  name: string;
  avatarColor: string;
  rank: number;
  sharePercent: number;
  summary: {
    messages: number;
    activeDays: number;
    totalChars: number;
    avgMessageLength: number;
    longestStreakDays: number;
    repliesSent: number;
    repliesReceived: number;
    attachments: number;
    reactionsGiven: number;
    reactionsReceived: number;
    relayEmojiCount?: number;
    mostActiveDate: DateCount | null;
    peakHour: number;
    peakWeekday: number;
  };
  monthly: number[];
  heatmap: number[][];
  favoriteChannels: Array<{
    id: string;
    name: string;
    messages: number;
  }>;
  topWords: Array<{ word: string; count: number }>;
  topEmojis: Array<{
    key: string;
    name: string;
    isCustom: boolean;
    count: number;
  }>;
  interactions: {
    topRepliedTo: Array<{
      memberId: string;
      name: string;
      count: number;
    }>;
    topRepliedBy: Array<{
      memberId: string;
      name: string;
      count: number;
    }>;
  };
}
