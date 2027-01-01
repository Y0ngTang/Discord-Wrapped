export const WEEKDAY_LABELS = ['월', '화', '수', '목', '금', '토', '일'] as const;

export function formatNumber(n: number): string {
  return n.toLocaleString('ko-KR');
}

export function formatHourKST(hour: number): string {
  const period = hour < 12 ? '오전' : '오후';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${period} ${h12}시`;
}

export function formatYearLabel(yearKey: string): string {
  return yearKey === 'all' ? '전체 누적' : `${yearKey}년`;
}

export function formatDateKorean(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[0]}년 ${Number(parts[1])}월 ${Number(parts[2])}일`;
}

export function getHourlyTotals(heatmap: number[][]): number[] {
  return Array.from({ length: 24 }, (_, hour) =>
    heatmap.reduce((sum, row) => sum + (row[hour] ?? 0), 0),
  );
}

export function getWeekdayTotals(heatmap: number[][]): number[] {
  return heatmap.map((row) => row.reduce((sum, v) => sum + v, 0));
}

export function getPeakSlot(heatmap: number[][]): { weekday: number; hour: number; count: number } {
  let best = { weekday: 0, hour: 0, count: 0 };
  heatmap.forEach((row, wd) => {
    row.forEach((count, hr) => {
      if (count > best.count) {
        best = { weekday: wd, hour: hr, count };
      }
    });
  });
  return best;
}
