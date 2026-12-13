import { Eye, EyeOff } from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";

import { Logo } from "../components/Logo";
import { Button, Field, Input, Notice } from "../components/ui";
import { ApiError, api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { isNativeApp } from "../lib/native";

/** The free API host sleeps when idle; tell people why the first request is slow instead of looking broken. */
function useServerWaking() {
  const [waking, setWaking] = useState(false);
  useEffect(() => {
    let done = false;
    const timer = setTimeout(() => !done && setWaking(true), 2500);
    api("/health")
      .catch(() => undefined)
      .finally(() => {
        done = true;
        clearTimeout(timer);
        setWaking(false);
      });
    return () => clearTimeout(timer);
  }, []);
  return waking;
}

function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  const waking = useServerWaking();
  return (
    <div className="flex min-h-safe flex-col items-center justify-center bg-canvas px-4 py-10">
      <Link to="/" aria-label="SmartSpend AI home" className="mb-8">
        <Logo />
      </Link>
      <main className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6 sm:p-8">
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-muted">{subtitle}</p>
        {waking && (
          <div className="mt-4">
            <Notice tone="info">Starting up the server. This can take up to a minute after a quiet spell.</Notice>
          </div>
        )}
        <div className="mt-6">{children}</div>
      </main>
      <p className="mt-6 text-sm text-ink-2">{footer}</p>
    </div>
  );
}

function PasswordInput({ id, value, onChange, invalid, autoComplete }: { id: string; value: string; onChange: (v: string) => void; invalid?: boolean; autoComplete: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input id={id} type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} invalid={invalid} autoComplete={autoComplete} className="pr-10" />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute inset-y-0 right-0 grid w-10 place-items-center text-muted hover:text-ink"
        aria-label={show ? "Hide password" : "Show password"}
      >
        {show ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
      </button>
    </div>
  );
}

export function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { from?: string; message?: string; email?: string } | null;
  const from = state?.from ?? "/app";
  const [email, setEmail] = useState(state?.email ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={from} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!email || !password) return setError("Enter your email and password.");
    setBusy(true);
    setError(null);
    try {
      const u = await login(email, password);
      navigate(u.onboarded ? from : "/onboarding", { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't log in. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Log in"
      subtitle="Welcome back to SmartSpend AI."
      footer={
        <>
          New here?{" "}
          <Link to="/register" className="font-medium text-brand hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        {error ? <Notice tone="error">{error}</Notice> : state?.message && <Notice tone="success">{state.message}</Notice>}
        <Field label="Email" htmlFor="email">
          <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <div>
          <Field label="Password" htmlFor="password">
            <PasswordInput id="password" value={password} onChange={setPassword} autoComplete="current-password" />
          </Field>
          <Link to="/forgot-password" state={{ email }} className="mt-2 inline-block text-sm font-medium text-brand hover:underline">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" loading={busy} className="mt-2 w-full">
          Log in
        </Button>
      </form>
    </AuthLayout>
  );
}

export function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={user.onboarded ? "/app" : "/onboarding"} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!name.trim()) found.name = "Enter your name.";
    if (!/^\S+@\S+\.\S+$/.test(email)) found.email = "Enter a valid email address.";
    if (password.length < 8) found.password = "Use at least 8 characters.";
    setErrors(found);
    setError(null);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await register(name.trim(), email.trim(), password);
      navigate("/onboarding", { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fieldErrors());
        setError(err.message);
      } else setError("Couldn't create your account. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="It takes under a minute."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-brand hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        {error && !Object.keys(errors).length && <Notice tone="error">{error}</Notice>}
        <Field label="Name" htmlFor="name" error={errors.name}>
          <Input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} invalid={Boolean(errors.name)} maxLength={80} />
        </Field>
        <Field label="Email" htmlFor="email" error={errors.email}>
          <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} invalid={Boolean(errors.email)} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password} hint="At least 8 characters.">
          <PasswordInput id="password" value={password} onChange={setPassword} invalid={Boolean(errors.password)} autoComplete="new-password" />
        </Field>
        <Button type="submit" loading={busy} className="mt-2 w-full">
          Create account
        </Button>
        <p className="text-xs leading-relaxed text-muted">
          Your records are private to your account. When you use AI features, the text you type and relevant spending
          summaries are sent to an AI provider to produce an answer. SmartSpend gives general budgeting help, not
          financial advice.
        </p>
      </form>
    </AuthLayout>
  );
}

export function ForgotPassword() {
  const location = useLocation();
  const [email, setEmail] = useState((location.state as { email?: string } | null)?.email ?? "");
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setFieldError("Enter the email you signed up with.");
    setFieldError(undefined);
    setError(null);
    setBusy(true);
    try {
      const r = await api<{ message: string }>("/auth/password/forgot", { method: "POST", body: { email: email.trim() } });
      setSent(r.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't send the email. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="We'll email you a link to choose a new one."
      footer={
        <Link to="/login" className="font-medium text-brand hover:underline">
          Back to log in
        </Link>
      }
    >
      {sent ? (
        <div className="flex flex-col gap-3">
          <Notice tone="success">{sent}</Notice>
          <p className="text-sm text-ink-2">
            The link works once and expires in 30 minutes. If it doesn't arrive in a few minutes, check your spam
            folder.
          </p>
          {isNativeApp && (
            <p className="text-sm text-ink-2">
              The link opens in your phone's browser. After you choose a new password there, come back to the app and
              log in with it.
            </p>
          )}
          <Button variant="secondary" onClick={() => setSent(null)} className="w-full">
            Send another link
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          {error && <Notice tone="error">{error}</Notice>}
          <Field label="Email" htmlFor="email" error={fieldError}>
            <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} invalid={Boolean(fieldError)} />
          </Field>
          <Button type="submit" loading={busy} className="mt-2 w-full">
            Email me a reset link
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}

/** Reads the one-time token from the link's #fragment, then removes it from the address bar and history. */
function useResetToken() {
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "");
  useEffect(() => {
    if (window.location.hash) {
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    }
  }, []);
  return token;
}

export function ResetPassword() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const token = useResetToken();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const footer = (
    <Link to="/login" className="font-medium text-brand hover:underline">
      Back to log in
    </Link>
  );

  if (!/^[A-Za-z0-9_-]{20,200}$/.test(token)) {
    return (
      <AuthLayout title="This link doesn't work" subtitle="It may be incomplete, used already or expired." footer={footer}>
        <Link to="/forgot-password" className="inline-flex w-full justify-center rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-hover">
          Request a new link
        </Link>
      </AuthLayout>
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (password.length < 8) found.password = "Use at least 8 characters.";
    else if (confirm !== password) found.confirm = "The two passwords don't match.";
    setErrors(found);
    setError(null);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await api("/auth/password/reset", { method: "POST", body: { token, password } });
      // Every session was signed out on the server; clear this device too.
      if (user) await logout().catch(() => undefined);
      navigate("/login", { replace: true, state: { message: "Password changed. Log in with your new password." } });
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fieldErrors());
        setError(err.message);
      } else setError("Couldn't change your password. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout title="Choose a new password" subtitle="You'll be signed out on every device." footer={footer}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        {error && !errors.password && (
          <Notice tone="error">
            {error}{" "}
            {/expired|invalid/i.test(error) && (
              <Link to="/forgot-password" className="font-medium underline">
                Request a new link
              </Link>
            )}
          </Notice>
        )}
        <Field label="New password" htmlFor="password" error={errors.password} hint="At least 8 characters.">
          <PasswordInput id="password" value={password} onChange={setPassword} invalid={Boolean(errors.password)} autoComplete="new-password" />
        </Field>
        <Field label="Confirm new password" htmlFor="confirm" error={errors.confirm}>
          <PasswordInput id="confirm" value={confirm} onChange={setConfirm} invalid={Boolean(errors.confirm)} autoComplete="new-password" />
        </Field>
        <Button type="submit" loading={busy} className="mt-2 w-full">
          Change password
        </Button>
      </form>
    </AuthLayout>
  );
}
