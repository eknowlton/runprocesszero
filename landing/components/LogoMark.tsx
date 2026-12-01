export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
    >
      <rect width="64" height="64" fill="#0B0F17" />
      <circle cx="32" cy="18" r="8.5" stroke="#00E5FF" strokeWidth="4.5" />
      <path
        d="M32 27.5V46"
        stroke="#00E5FF"
        strokeWidth="3.2"
        strokeLinecap="square"
      />
      <path
        d="M32 31L16 42.5V46"
        stroke="#00E5FF"
        strokeWidth="3.2"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
      <path
        d="M32 31L48 42.5V46"
        stroke="#00E5FF"
        strokeWidth="3.2"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
      <rect x="11.5" y="46" width="9" height="9" fill="#00E5FF" />
      <rect x="27.5" y="46" width="9" height="9" fill="#00E5FF" />
      <rect x="43.5" y="46" width="9" height="9" fill="#00E5FF" />
    </svg>
  );
}
