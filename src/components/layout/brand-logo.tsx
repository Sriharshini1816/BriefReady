import Link from "next/link";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  href?: string;
  className?: string;
  showTag?: boolean;
}

export function BrandLogo({
  href = "/",
  className,
  showTag = false,
}: BrandLogoProps) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-2.5 font-extrabold tracking-tight text-[#0f172a] hover:opacity-90 transition-opacity",
        className
      )}
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#4f46e5] text-white shadow-sm">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M5 4.5C5 3.67157 5.67157 3 6.5 3H13.5L19 8.5V19.5C19 20.3284 18.3284 21 17.5 21H6.5C5.67157 21 5 20.3284 5 19.5V4.5Z"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M13 3V8.5H18.5"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M8.5 14.2L10.8 16.5L15.6 11.7"
            stroke="#C7D2FE"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span className="text-lg font-extrabold tracking-[-0.025em]">
          Brief<span className="text-[#4f46e5]">Ready</span>
        </span>
        {showTag && (
          <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#64748b]">
            by TwinTech
          </span>
        )}
      </span>
    </Link>
  );
}
