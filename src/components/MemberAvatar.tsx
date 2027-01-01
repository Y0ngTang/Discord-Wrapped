interface MemberAvatarProps {
  name: string;
  color: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const SIZE_CLASSES: Record<NonNullable<MemberAvatarProps['size']>, string> = {
  sm: 'h-7 w-7 text-xs',
  md: 'h-9 w-9 text-sm',
  lg: 'h-14 w-14 text-xl',
  xl: 'h-20 w-20 text-3xl',
};

export function MemberAvatar({ name, color, size = 'md' }: MemberAvatarProps) {
  const initial = Array.from(name.trim())[0]?.toUpperCase() ?? '?';
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold text-zinc-950 shadow-inner ${SIZE_CLASSES[size]}`}
      style={{
        background: `linear-gradient(135deg, ${color}, color-mix(in srgb, ${color} 68%, #ffffff))`,
      }}
      aria-hidden="true"
    >
      {initial}
    </span>
  );
}
