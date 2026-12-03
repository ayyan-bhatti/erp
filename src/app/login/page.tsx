"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { useStore } from "@/lib/store";
import { AuthFrame } from "@/components/AuthFrame";
import { Button, Field, Input } from "@/components/ui";

export default function LoginPage() {
  const signIn = useStore((s) => s.signIn);
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password: pw }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || !out.ok) {
        setErr(out.error ?? "Couldn't sign in. Try again.");
        setPw("");
        return;
      }
      signIn({ name: "Administrator", email: out.email });
      router.replace("/dashboard");
      router.refresh();
    } catch {
      setErr("Couldn't reach the server. Check your connection.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFrame>
      <h1 className="text-[30px] font-bold leading-none tracking-[-0.03em]">Sign in</h1>
      <p className="mt-2.5 text-[14px] text-ink-3">Use the account your administrator gave you.</p>
      <form onSubmit={submit} className="mt-9 space-y-4">
        <Field label="Email">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" autoFocus required className="h-10" />
        </Field>
        <Field label="Password">
          <Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" required className="h-10" />
        </Field>
        {err && <p role="alert" className="rounded-md bg-bad-soft px-3 py-2 text-[13px] text-bad">{err}</p>}
        <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      <p className="mt-8 flex items-center gap-1.5 text-[12.5px] text-ink-3">
        <Lock size={13} /> Private system. Access is limited to authorised staff.
      </p>
    </AuthFrame>
  );
}
