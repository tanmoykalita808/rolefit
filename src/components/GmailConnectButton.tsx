import { ChevronDown, Loader2, LogOut } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface GoogleSignInButtonProps {
  onClick: () => void;
  loading?: boolean;
  label?: string;
  fullWidth?: boolean;
}

export function GoogleSignInButton({
  onClick,
  loading = false,
  label = 'Continue with Google',
  fullWidth = false,
}: GoogleSignInButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      className={`inline-flex items-center justify-center gap-2.5 rounded-full border border-[#E4E4E7] bg-white px-4 py-2 text-[13px] font-medium text-[#18181B] shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:bg-[#F4F4F5] hover:border-[#D4D4D8] disabled:opacity-60 disabled:cursor-not-allowed transition-colors ${
        fullWidth ? 'w-full' : ''
      }`}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin text-[#71717A]" />
      ) : (
        <svg
          width="16"
          height="16"
          viewBox="0 0 18 18"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          <path
            d="M17.64 9.20455C17.64 8.56636 17.5827 7.95273 17.4764 7.36364H9V10.845H13.8436C13.635 11.97 13.0009 12.9232 12.0477 13.5614V15.8195H14.9564C16.6582 14.2527 17.64 11.9455 17.64 9.20455Z"
            fill="#4285F4"
          />
          <path
            d="M9 18C11.43 18 13.4673 17.1941 14.9564 15.8195L12.0477 13.5614C11.2418 14.1014 10.2109 14.4205 9 14.4205C6.65591 14.4205 4.67182 12.8373 3.96409 10.71H0.957275V13.0418C2.43818 15.9832 5.48182 18 9 18Z"
            fill="#34A853"
          />
          <path
            d="M3.96409 10.71C3.78409 10.17 3.68182 9.59318 3.68182 9C3.68182 8.40682 3.78409 7.83 3.96409 7.29V4.95818H0.957275C0.347727 6.17318 0 7.54773 0 9C0 10.4523 0.347727 11.8268 0.957275 13.0418L3.96409 10.71Z"
            fill="#FBBC05"
          />
          <path
            d="M9 3.57955C10.3214 3.57955 11.5077 4.03364 12.4405 4.92545L15.0218 2.34409C13.4632 0.891818 11.4259 0 9 0C5.48182 0 2.43818 2.01682 0.957275 4.95818L3.96409 7.29C4.67182 5.16273 6.65591 3.57955 9 3.57955Z"
            fill="#EA4335"
          />
        </svg>
      )}
      <span>{label}</span>
    </button>
  );
}

interface TopBarGmailPillProps {
  userEmail: string | null;
  connecting: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
}

export function TopBarGmailPill({
  userEmail,
  connecting,
  onConnect,
  onDisconnect,
}: TopBarGmailPillProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  if (!userEmail) {
    return (
      <button
        type="button"
        onClick={onConnect}
        disabled={connecting}
        className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-2.5 py-1 text-[12px] font-medium text-[#18181B] hover:bg-[#F4F4F5] hover:border-[#D4D4D8] disabled:opacity-60 transition-colors"
      >
        {connecting ? (
          <Loader2 className="h-3 w-3 animate-spin text-[#71717A]" />
        ) : (
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full bg-[#D4D4D8]"
          />
        )}
        <span>Gmail</span>
      </button>
    );
  }

  const shortEmail =
    userEmail.length > 22 ? `${userEmail.slice(0, 19)}…` : userEmail;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-2.5 py-1 text-[12px] font-medium text-[#18181B] hover:bg-[#F4F4F5] transition-colors"
      >
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full bg-[#10B981]"
        />
        <span className="max-w-[130px] truncate">{shortEmail}</span>
        <ChevronDown className="h-3 w-3 text-[#71717A]" />
      </button>

      {menuOpen && (
        <div className="absolute right-0 mt-1.5 w-56 rounded-xl border border-[#E4E4E7] bg-white p-1.5 shadow-[0_8px_28px_rgba(0,0,0,0.08)] z-40">
          <div className="px-2.5 py-2 border-b border-[#F4F4F5]">
            <p className="text-[11px] text-[#71717A]">Connected (send-only)</p>
            <p className="text-[12px] font-medium text-[#18181B] truncate mt-0.5">
              {userEmail}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onDisconnect();
            }}
            className="mt-1 flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B] transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Disconnect Gmail</span>
          </button>
        </div>
      )}
    </div>
  );
}
