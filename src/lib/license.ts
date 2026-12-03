// Per-installation settings, fixed at build time from environment variables.
// Each client gets their own deployment, so one installation = one company.
//
//   NEXT_PUBLIC_MIZAN_LICENSED_TO  Legal name of the client. Locks the company name in Settings
//                                  and on every printed document.
//   NEXT_PUBLIC_MIZAN_DEMO=true    First login loads the demo company (for sales demos).

export const LICENSE = {
  company: (process.env.NEXT_PUBLIC_MIZAN_LICENSED_TO ?? "").trim(),
  demo: process.env.NEXT_PUBLIC_MIZAN_DEMO === "true",
};

export const isLocked = () => !LICENSE.demo && LICENSE.company.length > 0;
