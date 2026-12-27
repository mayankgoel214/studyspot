"use client";

import { useActionState, useState } from "react";
import { sendCode, verifyCode, type SignInState } from "./actions";

const initial: SignInState = { step: "email" };

export function SignInForm({ next }: { next: string }) {
  const [sent, onSend, sending] = useActionState(sendCode, initial);
  const [checked, onVerify, checking] = useActionState(verifyCode, initial);
  // The email whose code step was left with "Use a different email".
  const [left, setLeft] = useState<SignInState | null>(null);

  if (sent.step === "code" && left !== sent) {
    return (
      <CodeStep
        email={sent.email}
        next={next}
        error={checked.step === "code" && checked.email !== sent.email ? undefined : checked.error}
        action={onVerify}
        pending={checking}
        onBack={() => setLeft(sent)}
      />
    );
  }
  return <EmailStep action={onSend} pending={sending} error={sent.error} />;
}

function CodeStep({
  email,
  next,
  error,
  action,
  pending,
  onBack,
}: {
  email: string;
  next: string;
  error?: string;
  action: (formData: FormData) => void;
  pending: boolean;
  onBack: () => void;
}) {
  return (
    <div className="auth-card">
      <h1 className="font-display text-3xl text-bark-900 leading-[1.05] tracking-tight">
        Check your <em className="text-bark-700">inbox.</em>
      </h1>
      <p className="text-sm text-muted-fg mt-2 leading-relaxed">
        We sent a 6-digit code to <b className="text-bark-900">{email}</b>. It can take a minute, and it may land
        in spam.
      </p>

      <form action={action} className="mt-7 space-y-3">
        <input type="hidden" name="email" value={email} />
        <input type="hidden" name="next" value={next} />
        <label htmlFor="code" className="block text-[11px] uppercase tracking-wider text-muted-fg font-semibold mb-2">
          Code
        </label>
        <input
          id="code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          required
          autoFocus
          placeholder="123456"
          className="w-full bg-cream-50 border border-line rounded-2xl px-4 py-3.5 text-[20px] tracking-[0.3em] text-ink outline-none focus:border-bark-400 focus:bg-white transition-colors"
        />
        {error && <ErrorNote>{error}</ErrorNote>}
        <SubmitButton pending={pending} label="Sign in" pendingLabel="Checking…" />
      </form>

      <button type="button" onClick={onBack} className="w-full text-xs text-bark-500 mt-5 underline underline-offset-2">
        Send a new code or use a different email
      </button>
    </div>
  );
}

function EmailStep({
  action,
  pending,
  error,
}: {
  action: (formData: FormData) => void;
  pending: boolean;
  error?: string;
}) {
  return (
    <div className="auth-card">
      <div className="mb-5 inline-flex items-center gap-1.5 text-bark-500 text-xs font-medium tracking-wide uppercase">
        <span className="h-2 w-2 rounded-full bg-open" /> StudySpot · VT
      </div>
      <h1 className="font-display text-[34px] leading-[1.05] tracking-tight text-bark-900">
        Welcome back, <em className="text-bark-700">Hokie.</em>
      </h1>
      <p className="text-sm text-muted-fg mt-2 leading-relaxed">
        Enter your email and we&rsquo;ll send you a 6-digit code. New here?
        We&rsquo;ll set up your account at the same time.
      </p>

      <form action={action} className="mt-7 space-y-3">
        <div>
          <label htmlFor="email" className="block text-[11px] uppercase tracking-wider text-muted-fg font-semibold mb-2">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoFocus
            autoComplete="email"
            placeholder="you@vt.edu"
            className="w-full bg-cream-50 border border-line rounded-2xl px-4 py-3.5 text-[15px] text-ink outline-none focus:border-bark-400 focus:bg-white transition-colors"
          />
        </div>

        {error && <ErrorNote>{error}</ErrorNote>}

        <SubmitButton pending={pending} label="Send my code" pendingLabel="Sending…" />

        <p className="text-[11px] text-bark-500 text-center pt-3 leading-relaxed">
          By continuing you agree to our terms.<br />
          No password and no spam, just the code.
        </p>
      </form>
    </div>
  );
}

function ErrorNote({ children }: { children: React.ReactNode }) {
  return (
    <div role="alert" className="text-xs text-full bg-full-50 px-3 py-2 rounded-lg">
      {children}
    </div>
  );
}

function SubmitButton({
  pending,
  label,
  pendingLabel,
}: {
  pending: boolean;
  label: string;
  pendingLabel: string;
}) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full mt-2 inline-flex items-center justify-between bg-bark-900 hover:bg-bark-800 text-cream-50 rounded-2xl px-5 py-4 text-[15px] font-semibold transition-colors disabled:opacity-60"
    >
      <span>{pending ? pendingLabel : label}</span>
      <span className="h-7 w-7 rounded-full bg-white/10 grid place-items-center">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12h14M13 5l7 7-7 7" />
        </svg>
      </span>
    </button>
  );
}
