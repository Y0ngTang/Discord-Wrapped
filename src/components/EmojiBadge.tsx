interface EmojiBadgeProps {
  name: string;
  isCustom: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function EmojiBadge({ name, isCustom, size = 'md' }: EmojiBadgeProps) {
  if (isCustom) {
    const textSize = size === 'lg' ? 'text-sm px-2.5 py-1' : size === 'sm' ? 'text-[11px] px-1.5 py-0.5' : 'text-xs px-2 py-0.5';
    return (
      <span
        className={`inline-flex max-w-[140px] items-center truncate rounded-md border border-indigo-400/25 bg-indigo-500/15 font-mono font-medium text-indigo-200 ${textSize}`}
        title={`:${name}:`}
      >
        :{name}:
      </span>
    );
  }
  const emojiSize = size === 'lg' ? 'text-3xl leading-none' : size === 'sm' ? 'text-base leading-none' : 'text-xl leading-none';
  return <span className={emojiSize}>{name}</span>;
}
