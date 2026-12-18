"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function DeskGate() {
  const router = useRouter();
  const [secret, setSecret] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/desk-login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ secret }),
      });
      if (!res.ok) {
        setError(res.status === 503 ? "서버에 COLLECT_SECRET이 없습니다." : "시크릿이 맞지 않습니다.");
        return;
      }
      setSecret("");
      router.refresh();
    } catch {
      setError("로그인 요청이 실패했습니다.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="mx-auto max-w-md px-3 py-16 sm:px-6">
      <h1 className="text-2xl font-bold text-head">편성 데스크</h1>
      <p className="mt-2 text-[14px] leading-relaxed text-muted">수집과 입고는 COLLECT_SECRET이 있어야 열립니다. 주소만 안다고 들어오지 않습니다.</p>
      <form onSubmit={onSubmit} className="mt-6 grid gap-3">
        <label className="font-mono-ts text-[11px] text-muted" htmlFor="desk-secret">COLLECT_SECRET</label>
        <input id="desk-secret" type="password" autoComplete="current-password" value={secret} onChange={(e) => setSecret(e.target.value)} className="rounded-lg border border-line-strong bg-elevated px-3 py-2 font-mono-ts text-[13px] text-fg outline-none focus:border-accent/50" />
        <button type="submit" disabled={busy || !secret} className="rounded bg-accent px-3 py-2 font-mono-ts text-[12px] font-medium text-bg hover:bg-accent-2 disabled:opacity-60">{busy ? "확인 중…" : "열기"}</button>
        {error ? <p className="text-[13px] text-muted">{error}</p> : null}
      </form>
    </main>
  );
}
