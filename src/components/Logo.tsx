interface LogoProps {
  variant?: 'dark' | 'light';
  size?: 'sm' | 'md';
}

export function Logo({ variant = 'dark', size = 'md' }: LogoProps) {
  const textColor = variant === 'light' ? 'text-white' : 'text-[#0F172A]';
  const boxBg = variant === 'light' ? 'bg-[#2563EB]' : 'bg-[#0F172A]';
  const iconSize = size === 'sm' ? 'h-8 w-8' : 'h-9 w-9';
  const textSize = size === 'sm' ? 'text-lg' : 'text-xl';

  return (
    <div className="inline-flex items-center gap-2.5 shrink-0 select-none">
      <div
        className={`${iconSize} ${boxBg} rounded-lg flex items-center justify-center shadow-sm`}
        aria-hidden="true"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M12 2.5L4.5 5.7V11.4C4.5 16.35 7.7 20.9 12 22C16.3 20.9 19.5 16.35 19.5 11.4V5.7L12 2.5Z"
            stroke="#FFFFFF"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M8.8 12.2L11 14.4L15.4 9.8"
            stroke="#60A5FA"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <span className={`${textSize} font-bold tracking-tight ${textColor} whitespace-nowrap`}>
        FIXORA
      </span>
    </div>
  );
}
