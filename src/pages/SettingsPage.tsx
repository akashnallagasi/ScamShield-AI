import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, KeyRound, LogOut, PlayCircle, Save } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { triggerReplayTour } from '../components/tour/ProductTour';
import type { ScanMode } from '../types/database';

export function SettingsPage() {
  const { user, settings, refreshProfile, signOut } = useAuth();
  const navigate = useNavigate();

  const [emailAlerts, setEmailAlerts] = useState(true);
  const [highRiskAlerts, setHighRiskAlerts] = useState(true);
  const [weeklyDigest, setWeeklyDigest] = useState(false);
  const [autoExtractEntities, setAutoExtractEntities] = useState(true);
  const [defaultScanMode, setDefaultScanMode] = useState<ScanMode>('text');

  const [newPassword, setNewPassword] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settings) {
      setEmailAlerts(settings.email_alerts);
      setHighRiskAlerts(settings.high_risk_alerts);
      setWeeklyDigest(settings.weekly_digest);
      setAutoExtractEntities(settings.auto_extract_entities);
      setDefaultScanMode(settings.default_scan_mode);
    }
  }, [settings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    setSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);

    try {
      const { error } = await supabase
        .from('user_settings')
        .update({
          email_alerts: emailAlerts,
          high_risk_alerts: highRiskAlerts,
          weekly_digest: weeklyDigest,
          auto_extract_entities: autoExtractEntities,
          default_scan_mode: defaultScanMode,
        })
        .eq('user_id', user.id);
      if (error) throw error;
      await refreshProfile();
      setStatusMsg('Preferences saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);
    if (newPassword.length < 8) {
      setErrorMsg('New password must be at least 8 characters.');
      return;
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setNewPassword('');
    setStatusMsg('Password updated successfully.');
  };

  const handleReplayTour = async () => {
    if (user?.id) {
      await supabase
        .from('profiles')
        .update({ onboarding_completed: false, onboarding_step: 0 })
        .eq('id', user.id);
      await refreshProfile();
    }
    triggerReplayTour();
  };

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="font-headline text-[22px] font-semibold text-on-surface">Settings</h1>
        <p className="text-[13px] text-on-surface-variant mt-0.5">
          Manage notification preferences, scanner defaults, password security, and product tour.
        </p>
      </div>

      {statusMsg && (
        <div className="p-3 rounded bg-success-container/50 border border-success/40 flex items-center gap-2 text-[13px] text-on-success-container">
          <CheckCircle2 className="w-4 h-4 text-success" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded bg-error-container/50 border border-error/40 text-[13px] text-on-error-container">
          {errorMsg}
        </div>
      )}

      {/* Notification & Scanner Preferences */}
      <form
        onSubmit={handleSaveSettings}
        className="bg-surface-container-low border border-outline-variant rounded-md p-5 space-y-4"
      >
        <h2 className="font-title text-[15px] font-semibold text-on-surface">
          Notification &amp; Scanner Preferences
        </h2>

        <label className="flex items-center justify-between gap-3 text-[13px] text-on-surface cursor-pointer">
          <span>Enable alert notifications for completed scans</span>
          <input
            type="checkbox"
            checked={emailAlerts}
            onChange={(e) => setEmailAlerts(e.target.checked)}
            className="rounded border-outline-variant bg-surface-container-lowest text-primary-container"
          />
        </label>

        <label className="flex items-center justify-between gap-3 text-[13px] text-on-surface cursor-pointer">
          <span>Prioritize high &amp; critical risk alerts</span>
          <input
            type="checkbox"
            checked={highRiskAlerts}
            onChange={(e) => setHighRiskAlerts(e.target.checked)}
            className="rounded border-outline-variant bg-surface-container-lowest text-primary-container"
          />
        </label>

        <label className="flex items-center justify-between gap-3 text-[13px] text-on-surface cursor-pointer">
          <span>Automatically extract TrustGraph entities</span>
          <input
            type="checkbox"
            checked={autoExtractEntities}
            onChange={(e) => setAutoExtractEntities(e.target.checked)}
            className="rounded border-outline-variant bg-surface-container-lowest text-primary-container"
          />
        </label>

        <div>
          <label className="block text-[12px] font-bold text-on-surface-variant mb-1.5">
            Default scanner mode
          </label>
          <select
            value={defaultScanMode}
            onChange={(e) => setDefaultScanMode(e.target.value as ScanMode)}
            className="px-3 py-2 rounded bg-surface-container-lowest border border-outline-variant text-[13px] text-on-surface"
          >
            <option value="text">Text / SMS</option>
            <option value="url">URL / Domain</option>
            <option value="email">Email</option>
            <option value="screenshot">Screenshot (OCR)</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary-container text-on-primary-container text-[13px] font-bold hover:bg-blue-600 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save preferences'}</span>
        </button>
      </form>

      {/* Password Management */}
      <form
        onSubmit={handlePasswordUpdate}
        className="bg-surface-container-low border border-outline-variant rounded-md p-5 space-y-4"
      >
        <h2 className="font-title text-[15px] font-semibold text-on-surface flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-primary" />
          <span>Account Security &amp; Password</span>
        </h2>
        <div>
          <label className="block text-[12px] font-bold text-on-surface-variant mb-1.5">
            New password (min 8 characters)
          </label>
          <input
            type="password"
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Enter a new password"
            className="w-full px-3 py-2 rounded bg-surface-container-lowest border border-outline-variant text-[13px] text-on-surface focus:border-primary focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded bg-surface-container-high border border-outline-variant text-[13px] font-bold text-on-surface hover:border-primary cursor-pointer"
        >
          Update password
        </button>
      </form>

      {/* Tour & Session */}
      <div className="bg-surface-container-low border border-outline-variant rounded-md p-5 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleReplayTour}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-surface-container border border-outline-variant text-[13px] font-bold text-on-surface hover:border-primary cursor-pointer"
        >
          <PlayCircle className="w-4 h-4 text-primary" />
          <span>Replay Product Tour</span>
        </button>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-error-container/60 border border-error/40 text-[13px] font-bold text-on-error-container hover:bg-error-container cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );
}
