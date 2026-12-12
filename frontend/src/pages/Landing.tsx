import {
  ArrowRight,
  BellRing,
  Calculator,
  CalendarRange,
  ChartPie,
  Download,
  FileSpreadsheet,
  MessageSquareText,
  PencilLine,
  PiggyBank,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { Logo } from "../components/Logo";
import { useAuth } from "../lib/auth";

// Always the newest signed release (see .github/workflows/mobile.yml).
const ANDROID_APK_URL = "https://github.com/sanchitks/smartspend-ai/releases/latest/download/SmartSpend-AI.apk";

const FEATURES: { icon: ReactNode; title: string; text: string }[] = [
  {
    icon: <PencilLine className="size-5" aria-hidden />,
    title: "Add expenses the way you'd say them",
    text: "Type “paid ₹1,200 for groceries yesterday” and SmartSpend fills in the amount, category and date. You check it before anything is saved.",
  },
  {
    icon: <BellRing className="size-5" aria-hidden />,
    title: "Monthly budgets with early warnings",
    text: "Set a total budget and limits per category. You get an alert at 75%, at 90%, and if you go over.",
  },
  {
    icon: <ChartPie className="size-5" aria-hidden />,
    title: "See where your money goes",
    text: "Spending by category, this month against last month, and income against expenses over 6 or 12 months.",
  },
  {
    icon: <MessageSquareText className="size-5" aria-hidden />,
    title: "Ask about your own spending",
    text: "“How much did I spend on food this month?” The answer is worked out from your records, with the numbers shown.",
  },
  {
    icon: <PiggyBank className="size-5" aria-hidden />,
    title: "Savings goals",
    text: "Set a target and a date, and see how much you need to put aside each month to get there.",
  },
  {
    icon: <FileSpreadsheet className="size-5" aria-hidden />,
    title: "Bring your history with you",
    text: "Import past transactions from a CSV file with a preview first, and export everything whenever you like.",
  },
];

const FAQ: { q: string; a: string }[] = [
  {
    q: "Is SmartSpend AI free?",
    a: "Yes. You can create an account and use every feature for free, on the website and in the Android app.",
  },
  {
    q: "Does it connect to my bank account?",
    a: "No. SmartSpend never asks for bank logins and can't move money. You add transactions yourself, by typing a sentence, using the form, or importing a CSV file.",
  },
  {
    q: "Can the AI get my numbers wrong?",
    a: "Totals, budgets and comparisons are calculated directly from your records, not guessed by AI. The AI only helps read what you type and puts the calculated answer into words.",
  },
  {
    q: "Which currencies are supported?",
    a: "Indian rupees by default, and seven other currencies you can choose when you set up your account.",
  },
  {
    q: "Is there an app for my phone?",
    a: "There is an Android app you can download below. On iPhone, open the website in Safari; it's made to work well on small screens.",
  },
  {
    q: "Is this financial advice?",
    a: "No. SmartSpend helps you track and understand your spending. It doesn't give regulated financial, tax or investment advice.",
  },
];

export function Landing() {
  const { user } = useAuth();
  return (
    <div className="min-h-safe bg-surface">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Logo />
        <nav className="flex items-center gap-2 text-sm">
          {user ? (
            <Link to="/app" className="rounded-lg bg-brand px-4 py-2 font-medium text-white hover:bg-brand-hover">
              Open dashboard
            </Link>
          ) : (
            <>
              <Link to="/login" className="rounded-lg px-3 py-2 font-medium text-ink-2 hover:bg-canvas">
                Log in
              </Link>
              <Link to="/register" className="rounded-lg bg-brand px-4 py-2 font-medium text-white hover:bg-brand-hover">
                Create account
              </Link>
            </>
          )}
        </nav>
      </header>

      <main>
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-10 pb-20 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pt-16">
          <section>
            <p className="text-sm font-medium text-brand">Free expense tracker and budget planner</p>
            <h1 className="mt-3 text-4xl leading-[1.1] font-semibold tracking-tight text-ink sm:text-5xl">
              Understand your money. Control your spending. Build better habits.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-ink-2">
              Write “spent ₹450 on dinner” and SmartSpend fills in the details for you to check. Set monthly limits, see
              where your money goes, and ask questions about your own spending in plain language.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to={user ? "/app" : "/register"}
                className="inline-flex items-center gap-2 rounded-lg bg-brand px-5 py-3 font-medium text-white hover:bg-brand-hover"
              >
                {user ? "Go to your dashboard" : "Start for free"} <ArrowRight className="size-4" aria-hidden />
              </Link>
              <a
                href={ANDROID_APK_URL}
                className="inline-flex items-center gap-2 rounded-lg border border-line px-5 py-3 font-medium text-ink hover:bg-canvas"
              >
                <Download className="size-4" aria-hidden /> Get the Android app
              </a>
            </div>
            <ul className="mt-10 grid gap-4 text-sm text-ink-2 sm:grid-cols-3">
              <li className="flex gap-2">
                <Calculator className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
                Totals are calculated from your records, never guessed by AI.
              </li>
              <li className="flex gap-2">
                <CalendarRange className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
                Alerts at 75%, 90% and over 100% of each budget.
              </li>
              <li className="flex gap-2">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
                Your records stay private to your account.
              </li>
            </ul>
          </section>

          {/* A static example of an assistant answer, to show what "grounded" means. */}
          <section aria-label="Example" className="rounded-2xl border border-line bg-canvas p-4 sm:p-6">
            <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-brand px-4 py-2.5 text-sm text-white">
              How much did I spend on transport this month?
            </div>
            <div className="mt-4 rounded-2xl rounded-bl-md border border-line bg-surface p-4 text-sm">
              <p className="text-ink">
                You spent <strong className="font-semibold">₹2,340</strong> on Transportation in November 2026 so far
                (1–20 Nov), across 14 transactions.
              </p>
              <dl className="tnum mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3 text-xs">
                <div>
                  <dt className="text-muted">Spent on Transportation</dt>
                  <dd className="font-medium text-ink">₹2,340</dd>
                </div>
                <div>
                  <dt className="text-muted">Transactions</dt>
                  <dd className="font-medium text-ink">14</dd>
                </div>
              </dl>
              <p className="mt-3 text-xs text-muted">Calculated from your records · 1–20 Nov 2026</p>
            </div>
            <p className="mt-4 text-center text-xs text-muted">Example answer</p>
          </section>
        </div>

        <section aria-labelledby="features" className="border-t border-line bg-canvas">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <h2 id="features" className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              Everything you need to stay on budget
            </h2>
            <p className="mt-3 max-w-2xl text-ink-2">
              A simple expense tracker for everyday spending, with budgets, reports and an assistant that answers from
              your own data.
            </p>
            <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f) => (
                <li key={f.title} className="rounded-2xl border border-line bg-surface p-5">
                  <span className="inline-flex size-10 items-center justify-center rounded-lg bg-brand-soft text-brand">
                    {f.icon}
                  </span>
                  <h3 className="mt-4 font-semibold text-ink">{f.title}</h3>
                  <p className="mt-2 text-sm text-ink-2">{f.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="get-the-app" className="border-t border-line">
          <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-16 sm:px-6 md:flex-row md:items-center md:justify-between">
            <div className="flex gap-4">
              <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
                <Smartphone className="size-6" aria-hidden />
              </span>
              <div>
                <h2 id="get-the-app" className="text-2xl font-semibold tracking-tight text-ink">
                  Take SmartSpend with you
                </h2>
                <p className="mt-2 max-w-xl text-ink-2">
                  Download the Android app and log in with the same account. Android may ask you to allow installs
                  from your browser the first time. On iPhone, use the website in Safari.
                </p>
              </div>
            </div>
            <a
              href={ANDROID_APK_URL}
              className="inline-flex w-fit items-center gap-2 rounded-lg bg-brand px-5 py-3 font-medium text-white hover:bg-brand-hover"
            >
              <Download className="size-4" aria-hidden /> Download for Android
            </a>
          </div>
        </section>

        <section aria-labelledby="faq" className="border-t border-line bg-canvas">
          <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
            <h2 id="faq" className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              Questions
            </h2>
            <div className="mt-8 divide-y divide-line rounded-2xl border border-line bg-surface">
              {FAQ.map((item) => (
                <details key={item.q} className="group px-5 py-4">
                  <summary className="cursor-pointer list-none font-medium text-ink marker:hidden">
                    <span className="flex items-center justify-between gap-4">
                      {item.q}
                      <span aria-hidden className="text-muted transition-transform group-open:rotate-45">
                        +
                      </span>
                    </span>
                  </summary>
                  <p className="mt-3 text-sm text-ink-2">{item.a}</p>
                </details>
              ))}
            </div>
            <div className="mt-10 text-center">
              <Link
                to={user ? "/app" : "/register"}
                className="inline-flex items-center gap-2 rounded-lg bg-brand px-5 py-3 font-medium text-white hover:bg-brand-hover"
              >
                {user ? "Go to your dashboard" : "Create your free account"} <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <p className="mx-auto max-w-6xl px-4 py-6 text-xs text-muted sm:px-6">
          SmartSpend AI provides general budgeting assistance, not regulated financial advice. It doesn't connect to
          your bank or move money.
        </p>
      </footer>
    </div>
  );
}
