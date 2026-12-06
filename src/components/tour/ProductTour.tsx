import { useEffect, useRef } from 'react';
import { driver } from 'driver.js';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';

export function triggerReplayTour() {
  window.dispatchEvent(new CustomEvent('scamshield:replay-tour'));
}

export function ProductTour() {
  const { user, profile, refreshProfile } = useAuth();
  const hasAutoStartedForUser = useRef<string | null>(null);

  const startTour = async () => {
    if (!user?.id) return;

    const markCompleted = async () => {
      await supabase
        .from('profiles')
        .update({ onboarding_completed: true, onboarding_step: 7 })
        .eq('id', user.id);
      await refreshProfile();
    };

    const driverObj = driver({
      showProgress: true,
      animate: true,
      allowClose: true,
      nextBtnText: 'Next',
      prevBtnText: 'Previous',
      doneBtnText: 'Finish',
      onDestroyStarted: () => {
        // Whether skipped or finished, mark onboarding completed for THIS user only
        void markCompleted();
        driverObj.destroy();
      },
      steps: [
        {
          element: '[data-tour="nav-dashboard"]',
          popover: {
            title: '1. Threat Dashboard',
            description:
              'Your isolated workspace overview. View real-time scan counts, risk distribution, recent activity, and uploaded files—calculated strictly from your own records.',
            side: 'right',
            align: 'start',
          },
        },
        {
          element: '[data-tour="nav-scanner"]',
          popover: {
            title: '2. Scam Scanner',
            description:
              'Verify suspicious Text messages, URLs, Emails, or Screenshots (with automatic OCR and private encrypted storage).',
            side: 'right',
            align: 'start',
          },
        },
        {
          element: '[data-tour="nav-reports"]',
          popover: {
            title: '3. Investigation Reports',
            description:
              'Inspect detailed risk scores, deterministic evidence, AI explanations, suspicious phrases, and recommended safety actions.',
            side: 'right',
            align: 'start',
          },
        },
        {
          element: '[data-tour="nav-scam-dna"]',
          popover: {
            title: '4. Scam DNA',
            description:
              'Break down psychological manipulation tactics—Urgency, Fear, Authority Impersonation, Credential Harvesting, and more—with exact quote evidence.',
            side: 'right',
            align: 'start',
          },
        },
        {
          element: '[data-tour="nav-trustgraph"]',
          popover: {
            title: '5. TrustGraph',
            description:
              'Explore evidence-backed relationships between domains, URLs, emails, phone numbers, organizations, and payment handles.',
            side: 'right',
            align: 'start',
          },
        },
        {
          element: '[data-tour="nav-history"]',
          popover: {
            title: '6. Scan History',
            description:
              'Search, filter, and manage all of your past verifications in one chronological log.',
            side: 'right',
            align: 'start',
          },
        },
        {
          element: '[data-tour="nav-notifications"]',
          popover: {
            title: '7. Security Notifications',
            description:
              'Receive alerts whenever high-risk or critical threats are detected in your workspace. You can replay this tour anytime from Settings or Help Centre.',
            side: 'right',
            align: 'start',
          },
        },
      ],
    });

    driverObj.drive();
  };

  useEffect(() => {
    if (!user?.id || !profile) return;
    if (profile.onboarding_completed) return;
    if (hasAutoStartedForUser.current === user.id) return;

    hasAutoStartedForUser.current = user.id;
    const timer = setTimeout(() => {
      void startTour();
    }, 500);

    return () => clearTimeout(timer);
  }, [user?.id, profile]);

  useEffect(() => {
    const handler = () => {
      void startTour();
    };
    window.addEventListener('scamshield:replay-tour', handler);
    return () => window.removeEventListener('scamshield:replay-tour', handler);
  }, [user?.id]);

  return null;
}
