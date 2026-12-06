import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Dna,
  FileSearch,
  Lock,
  Network,
  Radar,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      {/* Top Bar */}
      <header className="h-16 border-b border-outline-variant bg-surface-container-low">
        <div className="max-w-[1200px] mx-auto h-full px-6 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <ShieldCheck className="w-6 h-6 text-primary" />
            <span className="font-title text-[16px] font-semibold text-on-surface">
              ScamShield AI
            </span>
          </Link>
          <div className="flex items-center gap-3">
            {user ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary-container text-on-primary-container text-sm font-bold hover:bg-blue-600 transition-colors"
              >
                Open Workspace <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3.5 py-2 rounded text-sm font-bold text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary-container text-on-primary-container text-sm font-bold hover:bg-blue-600 transition-colors"
                >
                  Create free account
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1">
        <section className="max-w-[1200px] mx-auto px-6 py-16 lg:py-24 border-b border-outline-variant">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-surface-container-high border border-outline-variant text-[11px] font-bold uppercase tracking-wider text-primary mb-5">
              <Lock className="w-3.5 h-3.5" />
              <span>Threat Intelligence &amp; Verification Platform</span>
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight text-on-surface mb-4">
              Don&apos;t Trust It. Verify It.
            </h1>
            <p className="text-base sm:text-lg text-on-surface-variant leading-relaxed mb-8 max-w-2xl">
              ScamShield AI inspects suspicious messages, URLs, emails, and screenshots using deterministic threat rules, OCR extraction, Scam DNA tactic profiling, and TrustGraph entity mapping inside an isolated per-user workspace.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to={user ? '/scanner' : '/register'}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-primary-container text-on-primary-container text-sm font-bold hover:bg-blue-600 transition-colors"
              >
                <Radar className="w-4 h-4" />
                <span>{user ? 'Launch Scanner' : 'Start Verifying Free'}</span>
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-surface-container border border-outline-variant text-on-surface text-sm font-bold hover:bg-surface-container-high transition-colors"
              >
                <span>Sign in to workspace</span>
              </Link>
            </div>
          </div>
        </section>

        {/* Capabilities Grid */}
        <section className="max-w-[1200px] mx-auto px-6 py-14">
          <h2 className="font-headline text-xl font-semibold text-on-surface mb-6">
            Core Verification Modules
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-md bg-surface-container-low border border-outline-variant">
              <Radar className="w-5 h-5 text-primary mb-3" />
              <h3 className="font-title text-[15px] font-semibold text-on-surface mb-1.5">
                Multi-Modal Scanner
              </h3>
              <p className="text-[13px] text-on-surface-variant leading-relaxed">
                Analyze raw text, URLs, email headers/bodies, and screenshots with client-side OCR and private encrypted storage.
              </p>
            </div>
            <div className="p-5 rounded-md bg-surface-container-low border border-outline-variant">
              <FileSearch className="w-5 h-5 text-primary mb-3" />
              <h3 className="font-title text-[15px] font-semibold text-on-surface mb-1.5">
                Investigation Reports
              </h3>
              <p className="text-[13px] text-on-surface-variant leading-relaxed">
                Separates deterministic structural evidence from AI-generated explanations and unverified hypotheses.
              </p>
            </div>
            <div className="p-5 rounded-md bg-surface-container-low border border-outline-variant">
              <Dna className="w-5 h-5 text-primary mb-3" />
              <h3 className="font-title text-[15px] font-semibold text-on-surface mb-1.5">
                Scam DNA Profiling
              </h3>
              <p className="text-[13px] text-on-surface-variant leading-relaxed">
                Pinpoints urgency, fear, authority impersonation, credential harvesting, and social engineering with exact quotes.
              </p>
            </div>
            <div className="p-5 rounded-md bg-surface-container-low border border-outline-variant">
              <Network className="w-5 h-5 text-primary mb-3" />
              <h3 className="font-title text-[15px] font-semibold text-on-surface mb-1.5">
                TrustGraph Mapping
              </h3>
              <p className="text-[13px] text-on-surface-variant leading-relaxed">
                Maps domains, URLs, emails, phone numbers, organizations, and UPI handles with strict evidence labeling.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-outline-variant bg-surface-container-low py-6 px-6">
        <div className="max-w-[1200px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-outline">
          <span>ScamShield AI — Don&apos;t Trust It. Verify It.</span>
          <span>PostgreSQL Row-Level Security &bull; Isolated Workspaces &bull; Zero-Cost Architecture</span>
        </div>
      </footer>
    </div>
  );
}
