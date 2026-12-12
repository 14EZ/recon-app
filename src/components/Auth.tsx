"use client";
import { Loader2, Lock } from "lucide-react";
import { useState } from "react";
import { cloud } from "@/lib/data";
import { Button, ErrorText, FloatInput } from "./ui";

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-bg px-4 py-10">
      <div className="w-full max-w-sm rounded-[28px] bg-card p-7">
        <div className="mb-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/wordmark.svg" alt="recon" width={138} height={32} className="h-8 w-auto" />
          <p className="mt-3 flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.12em] text-muted"><Lock size={13} /> Private workspace</p>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Splash({ text = "Loading…" }: { text?: string }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-bg text-muted">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/symbol.svg" alt="recon" width={43} height={48} className="h-12 w-auto" />
      <span className="flex items-center gap-2 text-sm"><Loader2 size={16} className="animate-spin" />{text}</span>
    </div>
  );
}

export function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(""); setMsg("");
    const { error } = await cloud!.sb.auth.signInWithPassword({ email: email.trim(), password });
    if (error) setErr(error.message === "Invalid login credentials" ? "Wrong email or password." : error.message);
    setBusy(false);
  };
  const reset = async () => {
    if (!email.trim()) { setErr("Enter your email first."); return; }
    setErr("");
    const { error } = await cloud!.sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin + location.pathname });
    if (error) setErr(error.message); else setMsg("Check your email for a reset link.");
  };
  return (
    <Frame>
      <form onSubmit={submit} className="grid gap-4">
        <FloatInput label="Email" type="email" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} autoFocus required />
        <FloatInput label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <ErrorText>{err}</ErrorText>
        {msg && <p className="rounded-2xl bg-fill px-4 py-2.5 text-[14px] font-semibold text-ink">{msg}</p>}
        <Button type="submit" variant="primary" className="h-12" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</Button>
        <button type="button" onClick={reset} className="text-sm font-semibold text-muted hover:text-ink">Forgot password?</button>
      </form>
    </Frame>
  );
}

export function SetNewPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) { setErr("Use at least 8 characters."); return; }
    const { error } = await cloud!.sb.auth.updateUser({ password });
    if (error) setErr(error.message); else onDone();
  };
  return (
    <Frame>
      <form onSubmit={submit} className="grid gap-4">
        <p className="font-semibold">Choose a new password</p>
        <FloatInput label="New password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
        <ErrorText>{err}</ErrorText>
        <Button type="submit" variant="primary">Save password</Button>
      </form>
    </Frame>
  );
}

export function SyncError({ message, onRetry, onSignOut }: { message: string; onRetry: () => void; onSignOut: () => void }) {
  return (
    <Frame>
      <p className="mb-2 font-semibold">Couldn&apos;t load your data</p>
      <p className="mb-4 text-sm text-ink-2">{message}</p>
      <div className="flex gap-2"><Button variant="primary" className="flex-1" onClick={onRetry}>Try again</Button><Button onClick={onSignOut}>Sign out</Button></div>
    </Frame>
  );
}

/** Signs out. Local data on this device is erased so the next person can't see it. */
export async function signOut(): Promise<boolean> {
  if (!cloud) return false;
  const pending = await cloud.sync.pendingCount();
  if (pending > 0) {
    await cloud.sync.syncNow();
    const still = await cloud.sync.pendingCount();
    if (still > 0 && !confirm(`${still} change${still > 1 ? "s haven't" : " hasn't"} reached the cloud yet (you may be offline). Signing out will lose ${still > 1 ? "them" : "it"}. Sign out anyway?`)) return false;
  } else if (!confirm("Sign out? This device's copy of your data is removed; it downloads again when you sign back in.")) return false;
  cloud.sync.stop();
  await cloud.sync.clearAll();
  await cloud.sb.auth.signOut();
  return true;
}
