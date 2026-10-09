import { useNavigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { Button } from '../components/ui.tsx';
import {
  ShieldCheck,
  Receipt,
  Gavel,
  Users,
  Wallet,
  ArrowRight,
  LogIn,
  UserPlus,
  CalendarClock,
  Trophy,
  RefreshCw,
  FileText,
  BarChart3,
  Bell,
  Lock,
  Settings,
  Briefcase,
  UserCog,
  Phone,
} from 'lucide-react';

/**
 * Scroll-triggered fade wrapper. Fades (and lifts) its children in when they
 * enter the viewport, and fades them back out when they leave.
 */
function FadeIn({
  children,
  delay = 0,
  className = '',
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 24 }}
      viewport={{ once: false, amount: 0.2 }}
      transition={{ duration: 0.5, ease: 'easeOut', delay }}
    >
      {children}
    </motion.div>
  );
}

/** A single card that fades in on scroll, with an optional stagger delay. */
function FadeCard({
  children,
  delay = 0,
  className = '',
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      viewport={{ once: false, amount: 0.3 }}
      transition={{ duration: 0.45, ease: 'easeOut', delay }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Public landing (Home) page. Shown to visitors before they sign in.
 */
export default function Home() {
  const navigate = useNavigate();
  const year = new Date().getFullYear();

  const features = [
    {
      icon: <Users size={18} />,
      title: 'Members & groups',
      text: 'Keep every subscriber, their ticket number and KYC in one place. Start a new 20-month group in a couple of minutes.',
    },
    {
      icon: <Wallet size={18} />,
      title: 'Daily collections',
      text: 'Mark an installment paid, pick cash or UPI, and hand over a printed receipt before the member leaves the counter.',
    },
    {
      icon: <Gavel size={18} />,
      title: 'Auctions & dividend',
      text: 'Enter the winning bid and the prize, commission and each member’s dividend are worked out for you — no calculator.',
    },
    {
      icon: <ShieldCheck size={18} />,
      title: 'Who sees what',
      text: 'Your field agent only sees their own customers. Staff handle the counter. Only you touch settings and payouts.',
    },
    {
      icon: <BarChart3 size={18} />,
      title: 'Reports that reconcile',
      text: 'Day-book, collection summary and a balance sheet that actually ties out to the receipts you issued.',
    },
    {
      icon: <Bell size={18} />,
      title: 'Nothing slips',
      text: 'Due-soon and overdue reminders so you know who to call before the 5th, not after.',
    },
    {
      icon: <Lock size={18} />,
      title: 'Money adds up',
      text: 'A balance is never debited twice. Corrections are reversals with a reason — the original receipt is never quietly edited.',
    },
  ];

  const steps = [
    {
      icon: <UserPlus size={18} />,
      title: 'Open the group',
      text: 'Set the chit value, number of members and the monthly installment, then enroll your subscribers against ticket numbers.',
    },
    {
      icon: <CalendarClock size={18} />,
      title: 'Collect each month',
      text: 'Members pay their installment through the month. Agents can collect in the field; staff record it at the counter.',
    },
    {
      icon: <Gavel size={18} />,
      title: 'Hold the auction',
      text: 'On auction day, enter the winning bid. The prize, your commission and the dividend are calculated on the spot.',
    },
    {
      icon: <Trophy size={18} />,
      title: 'Pay the prize',
      text: 'The winner takes the chit value less their bid. Record the disbursement and it’s tracked till it’s fully paid.',
    },
    {
      icon: <RefreshCw size={18} />,
      title: 'Pass on the dividend',
      text: 'What’s left after commission is split among the other members and knocked off their next month’s due.',
    },
    {
      icon: <FileText size={18} />,
      title: 'Close the cycle',
      text: 'Receipts and balances are saved, the ledger updates, and you’re ready for next month.',
    },
  ];

  const roles = [
    {
      icon: <Settings size={20} />,
      title: 'Owner / Admin',
      text: 'You run the show — set up groups, approve prize payouts, manage staff and agents, and pull the reports.',
    },
    {
      icon: <Briefcase size={20} />,
      title: 'Office staff',
      text: 'The counter team — register members, take payments, print receipts and answer customer queries.',
    },
    {
      icon: <UserCog size={20} />,
      title: 'Field agent',
      text: 'On the road — a stripped-down screen to collect from assigned customers and chase pending dues.',
    },
  ];

  const faqs = [
    {
      q: 'Do I have to set up a database or a server?',
      a: 'No. Everything is kept in a single file on the machine you run it on. There’s no MySQL, no cloud account, no monthly bill — install Node, run the setup once and you’re ready.',
    },
    {
      q: 'Does the winner stop paying once they’ve taken the chit?',
      a: 'No, and the software keeps them on the hook. A member who has won still owes every remaining installment — that’s exactly what lets the others get their turn later.',
    },
    {
      q: 'How is the auction worked out?',
      a: 'The winner gets the chit value minus the discount they bid. Your commission comes off that discount, and whatever is left is the dividend shared among the members.',
    },
    {
      q: 'What if a payment is entered by mistake?',
      a: 'An admin reverses it with a reason. The wrong entry and the reversal both stay on record — you never silently delete a receipt, so the books always explain themselves.',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#f1f3f6]">
      {/* Top bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img src="/logo.png" alt="Chit Fund Management" className="h-9 w-auto" />
            <span className="font-semibold text-slate-800">Chit Fund Management</span>
          </div>
          <nav className="hidden md:flex items-center gap-6 text-sm text-slate-500">
            <a href="#how-it-works" className="hover:text-slate-800 transition-colors">How it works</a>
            <a href="#workspaces" className="hover:text-slate-800 transition-colors">Who uses it</a>
            <a href="#features" className="hover:text-slate-800 transition-colors">Features</a>
            <a href="#faq" className="hover:text-slate-800 transition-colors">FAQ</a>
          </nav>
          <Button onClick={() => navigate('/login')} className="flex items-center gap-2">
            <LogIn size={16} /> Sign in
          </Button>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="max-w-6xl mx-auto px-6 pt-16 pb-12 lg:pt-24 lg:pb-16">
          <FadeIn className="max-w-2xl">
            <span className="inline-block text-xs font-semibold uppercase tracking-wide text-[#1f5fd1] bg-blue-50 border border-blue-100 rounded px-2.5 py-1">
              For chit fund operators
            </span>
            <h1 className="mt-5 text-3xl lg:text-4xl font-semibold text-slate-800 leading-tight">
              Your chit books, finally off the register.
            </h1>
            <p className="mt-4 text-base text-slate-500 leading-relaxed max-w-xl">
              Members, monthly collections, auctions, dividends and payouts —
              handled in one place, so the month-end actually balances. Built
              for the way a chit office already works, not against it.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button onClick={() => navigate('/login')} className="flex items-center gap-2 px-5">
                Sign in to continue <ArrowRight size={16} />
              </Button>
              <a href="#how-it-works">
                <Button variant="secondary" className="px-5">See how it works</Button>
              </a>
            </div>
            <p className="mt-4 text-xs text-slate-400">
              Already set up at your office? Ask your admin for a login.
            </p>
          </FadeIn>
        </section>

        {/* Worked example instead of vague stat band */}
        <section className="border-y border-slate-200 bg-white">
          <div className="max-w-6xl mx-auto px-6 py-12">
            <FadeIn className="max-w-2xl">
              <h2 className="text-xl font-semibold text-slate-800">A quick example</h2>
              <p className="mt-2 text-sm text-slate-500 leading-relaxed">
                Say you run a ₹1,00,000 group with 20 members and 5% commission.
                A member bids ₹20,000 to win this month:
              </p>
            </FadeIn>
            <FadeIn delay={0.1} className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { k: 'Winner receives', v: '₹80,000', s: 'chit value − bid' },
                { k: 'Your commission', v: '₹5,000', s: '5% of ₹1,00,000' },
                { k: 'Dividend pool', v: '₹15,000', s: 'bid − commission' },
                { k: 'Off each member’s due', v: '₹750', s: 'shared across members' },
              ].map((c, i) => (
                <div key={i} className="rounded-lg border border-slate-200 p-4">
                  <div className="text-xs text-slate-500">{c.k}</div>
                  <div className="mt-1 text-xl font-semibold text-[#1f5fd1] tabular-nums">{c.v}</div>
                  <div className="mt-0.5 text-xs text-slate-400">{c.s}</div>
                </div>
              ))}
            </FadeIn>
            <FadeIn delay={0.15}>
              <p className="mt-5 text-xs text-slate-400">
                The system does this arithmetic every cycle so a slip of the pen
                never costs you — or a member — money.
              </p>
            </FadeIn>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="max-w-6xl mx-auto px-6 py-16">
          <FadeIn className="max-w-2xl">
            <h2 className="text-2xl font-semibold text-slate-800">From enrolment to payout</h2>
            <p className="mt-3 text-sm text-slate-500 leading-relaxed">
              If you’ve run a chit before, none of this will surprise you — it’s
              the same six steps you already do each month, just written down
              once so nothing gets missed.
            </p>
          </FadeIn>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {steps.map((s, i) => (
              <FadeCard key={i} delay={(i % 3) * 0.08} className="bg-white border border-slate-200 rounded-lg p-5">
                <span className="w-10 h-10 rounded bg-blue-50 text-[#1f5fd1] flex items-center justify-center">
                  {s.icon}
                </span>
                <h3 className="mt-4 text-sm font-semibold text-slate-800">{s.title}</h3>
                <p className="mt-1.5 text-sm text-slate-500 leading-relaxed">{s.text}</p>
              </FadeCard>
            ))}
          </div>
        </section>

        {/* Who uses it */}
        <section id="workspaces" className="bg-white border-y border-slate-200">
          <div className="max-w-6xl mx-auto px-6 py-16">
            <FadeIn className="max-w-2xl">
              <h2 className="text-2xl font-semibold text-slate-800">Three people, three screens</h2>
              <p className="mt-3 text-sm text-slate-500 leading-relaxed">
                Everyone logs into the same system but sees only their part of
                it. No one stumbles into a screen they shouldn’t be on.
              </p>
            </FadeIn>
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {roles.map((r, i) => (
                <FadeCard key={i} delay={i * 0.1} className="border border-slate-200 rounded-lg p-6 bg-[#f8fafc]">
                  <span className="w-11 h-11 rounded-md bg-[#1f5fd1] text-white flex items-center justify-center">
                    {r.icon}
                  </span>
                  <h3 className="mt-4 text-base font-semibold text-slate-800">{r.title}</h3>
                  <p className="mt-1.5 text-sm text-slate-500 leading-relaxed">{r.text}</p>
                </FadeCard>
              ))}
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="max-w-6xl mx-auto px-6 py-16">
          <FadeIn className="max-w-2xl">
            <h2 className="text-2xl font-semibold text-slate-800">What it takes off your plate</h2>
            <p className="mt-3 text-sm text-slate-500 leading-relaxed">
              The everyday jobs that used to live in a ledger, a notebook and a
              couple of Excel sheets.
            </p>
          </FadeIn>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f, i) => (
              <FadeCard key={i} delay={(i % 3) * 0.07} className="bg-white border border-slate-200 rounded-lg p-5">
                <span className="w-10 h-10 rounded bg-slate-100 text-[#1f5fd1] flex items-center justify-center">
                  {f.icon}
                </span>
                <h3 className="mt-4 text-sm font-semibold text-slate-800">{f.title}</h3>
                <p className="mt-1.5 text-sm text-slate-500 leading-relaxed">{f.text}</p>
              </FadeCard>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="bg-white border-y border-slate-200">
          <div className="max-w-6xl mx-auto px-6 py-16">
            <FadeIn className="max-w-2xl">
              <h2 className="text-2xl font-semibold text-slate-800">Questions people usually ask</h2>
            </FadeIn>
            <div className="mt-10 grid gap-4 md:grid-cols-2">
              {faqs.map((f, i) => (
                <FadeCard key={i} delay={(i % 2) * 0.08} className="border border-slate-200 rounded-lg p-5">
                  <h3 className="text-sm font-semibold text-slate-800">{f.q}</h3>
                  <p className="mt-1.5 text-sm text-slate-500 leading-relaxed">{f.a}</p>
                </FadeCard>
              ))}
            </div>
          </div>
        </section>

        {/* Closing CTA */}
        <section className="max-w-6xl mx-auto px-6 py-16">
          <FadeIn>
            <div className="rounded-xl bg-[#1f5fd1] text-white p-8 lg:p-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
              <div className="flex items-center gap-4">
                <span className="w-12 h-12 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                  <Receipt size={22} />
                </span>
                <div>
                  <div className="text-lg font-semibold">Ready for this month’s collection?</div>
                  <div className="text-sm text-blue-100 mt-0.5">
                    Sign in with your admin, staff or agent account to pick up where you left off.
                  </div>
                </div>
              </div>
              <Button
                onClick={() => navigate('/login')}
                variant="secondary"
                className="flex items-center gap-2 shrink-0 !text-[#1f5fd1]"
              >
                <LogIn size={16} /> Sign in
              </Button>
            </div>
          </FadeIn>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200">
        <div className="max-w-6xl mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-slate-500">
            <img src="/logo.png" alt="Chit Fund Management" className="h-7 w-auto" />
            <span className="text-sm font-medium text-slate-700">Chit Fund Management</span>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5"><Phone size={13} /> Support via your administrator</span>
            <span>&copy; {year} Chit Fund Management</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
