import type { ReactNode } from "react";
import { Wordmark } from "./ui";

/** Sadu weave: rows of red and undyed-wool triangles with a diamond lattice between them. */
function SaduWeave() {
  return (
    <svg aria-hidden className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice">
      <defs>
        <pattern id="sadu" width="64" height="96" patternUnits="userSpaceOnUse">
          <rect width="64" height="96" fill="#191715" />
          {/* triangle border */}
          <path d="M0 16 L8 0 L16 16 L24 0 L32 16 L40 0 L48 16 L56 0 L64 16 Z" fill="#a3271c" />
          <path d="M0 16 L8 32 L16 16 L24 32 L32 16 L40 32 L48 16 L56 32 L64 16 Z" fill="#efe6d6" opacity="0.9" />
          {/* diamond field */}
          <path d="M32 40 L52 64 L32 88 L12 64 Z" fill="none" stroke="#a3271c" strokeWidth="3" />
          <path d="M32 54 L40 64 L32 74 L24 64 Z" fill="#efe6d6" opacity="0.85" />
          <path d="M0 40 L12 64 L0 88 Z M64 40 L52 64 L64 88 Z" fill="#2a2522" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#sadu)" />
    </svg>
  );
}

/** Two-panel frame for sign-in. */
export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="relative hidden overflow-hidden bg-side lg:block">
        <SaduWeave />
        {/* Black panel laid over the weave, like a label stitched onto the cloth */}
        <div className="absolute inset-x-10 bottom-10 top-10 flex flex-col bg-side px-10 py-10 text-side-ink shadow-[0_0_0_1px_rgba(239,230,214,0.12)]">
          <div className="flex items-end justify-between">
            <Wordmark light size="lg" />
            <span lang="ar" dir="rtl" className="text-[22px] text-side-ink/50">ميزان</span>
          </div>
          <div className="mt-auto">
            <p className="font-display text-[34px] font-bold leading-[1.08] tracking-[-0.03em] text-white">
              Your books, balanced
              <br />
              and ready for the FTA.
            </p>
            <p className="mt-4 max-w-sm text-[14.5px] leading-relaxed text-side-ink/75">
              Tax invoices, VAT returns, stock, the POS counter and WPS payroll for one UAE business, in one place.
            </p>
            <dl className="mt-9 grid grid-cols-3 border-t border-white/10 pt-5">
              {[
                ["VAT 201", "Boxes by emirate"],
                ["WPS", "SIF salary file"],
                ["AED", "Tax invoices with TRN"],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="font-display text-[17px] font-bold text-white">{k}</dt>
                  <dd className="mt-0.5 text-[12.5px] text-side-ink/60">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </aside>
      <main className="flex flex-col">
        <div className="sadu-band lg:hidden" aria-hidden />
        <div className="flex flex-1 items-center justify-center px-5 py-10">
          <div className="w-full max-w-[380px]">
            <div className="mb-10 lg:hidden"><Wordmark /></div>
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
