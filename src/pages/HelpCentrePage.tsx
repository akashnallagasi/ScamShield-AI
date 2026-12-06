import { BookOpen, PlayCircle } from 'lucide-react';
import { triggerReplayTour } from '../components/tour/ProductTour';

const HELP_TOPICS = [
  {
    title: '1. Scanning Messages',
    body: 'Paste any suspicious SMS, WhatsApp, or social media message into the Text / SMS tab in the Scanner. ScamShield AI checks for manipulation phrases, payment handles, and embedded links.',
  },
  {
    title: '2. Checking URLs',
    body: 'Paste a full URL or domain into the URL / Domain tab. The engine inspects transport security (HTTP vs HTTPS), raw IP hosts, punycode homographs, URL shorteners, and high-abuse TLDs.',
  },
  {
    title: '3. Analysing Emails',
    body: 'Enter the sender address, subject, and body in the Email tab. ScamShield AI flags free webmail addresses impersonating banks or institutions and checks for credential-harvesting lures.',
  },
  {
    title: '4. Uploading Screenshots',
    body: 'Upload PNG, JPEG, or WEBP screenshots (up to 5 MB). Client-side OCR extracts visible text for scanning, while the image is stored in your private encrypted Supabase Storage folder.',
  },
  {
    title: '5. Understanding Risk Scores',
    body: 'Scores range from 0 to 100: Low (0–24), Medium (25–49), High (50–74), and Critical (75–100). Scores are derived from deterministic rule matches rather than guesswork.',
  },
  {
    title: '6. Scam DNA',
    body: 'Scam DNA categorizes psychological tactics—Urgency, Fear, Authority Impersonation, Financial Incentives, Emotional Manipulation, Credential Harvesting, and Social Engineering—alongside exact quote evidence.',
  },
  {
    title: '7. TrustGraph',
    body: 'TrustGraph visualizes extracted domains, URLs, emails, phone numbers, organizations, and payment handles. Solid lines indicate evidence-backed links; dashed lines mark unverified hypotheses.',
  },
  {
    title: '8. Recommended Actions',
    body: 'Every Investigation Report provides concrete safety steps—such as avoiding links, declining UPI collect requests, or contacting your bank through official channels.',
  },
  {
    title: '9. Scan History',
    body: 'Search and filter all of your previous scans by mode, keyword, or risk classification. You can inspect or delete any scan in your workspace.',
  },
  {
    title: '10. Notifications',
    body: 'Alerts are generated for completed scans and high-risk detections. You can mark individual alerts read/unread, mark all read, or delete them.',
  },
  {
    title: '11. Account Security & Isolation',
    body: 'Every account is strictly isolated using PostgreSQL Row-Level Security (RLS). No other user can view your scans, reports, uploads, or chat history. Never share OTPs, passwords, or UPI PINs.',
  },
];

export function HelpCentrePage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-[22px] font-semibold text-on-surface">Help Centre</h1>
          <p className="text-[13px] text-on-surface-variant mt-0.5">
            Beginner-friendly guide to verifying threats and interpreting ScamShield AI reports.
          </p>
        </div>
        <button
          type="button"
          onClick={triggerReplayTour}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary-container text-on-primary-container text-[13px] font-bold hover:bg-blue-600 cursor-pointer"
        >
          <PlayCircle className="w-4 h-4" />
          <span>Start Interactive Product Tour</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {HELP_TOPICS.map((topic) => (
          <div
            key={topic.title}
            className="p-5 rounded-md bg-surface-container-low border border-outline-variant space-y-1.5"
          >
            <h2 className="font-title text-[15px] font-semibold text-on-surface flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-primary shrink-0" />
              <span>{topic.title}</span>
            </h2>
            <p className="text-[13px] text-on-surface-variant leading-relaxed">{topic.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
