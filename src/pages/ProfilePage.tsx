import React, { useEffect, useState } from 'react';
import { CheckCircle2, Save, User } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';

export function ProfilePage() {
  const { user, profile, refreshProfile } = useAuth();
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState('');
  const [organization, setOrganization] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || '');
      setRole(profile.role || 'Security Analyst');
      setOrganization(profile.organization || '');
    }
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    setSaving(true);
    setSavedMsg(null);
    setErrorMsg(null);

    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: fullName.trim(),
          role: role.trim() || 'Security Analyst',
          organization: organization.trim(),
        })
        .eq('id', user.id);

      if (error) throw error;
      await refreshProfile();
      setSavedMsg('Profile updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="font-headline text-[22px] font-semibold text-on-surface">Profile</h1>
        <p className="text-[13px] text-on-surface-variant mt-0.5">
          Manage your analyst identity and isolated workspace metadata.
        </p>
      </div>

      <div className="bg-surface-container-low border border-outline-variant rounded-md p-5 space-y-5">
        <div className="flex items-center gap-3 pb-4 border-b border-outline-variant">
          <div className="w-11 h-11 rounded bg-surface-container-high border border-outline-variant flex items-center justify-center">
            <User className="w-5 h-5 text-primary" />
          </div>
          <div>
            <p className="text-[14px] font-bold text-on-surface">{user?.email}</p>
            <p className="text-[11px] font-mono text-outline">User ID: {user?.id}</p>
          </div>
        </div>

        {savedMsg && (
          <div className="p-3 rounded bg-success-container/50 border border-success/40 flex items-center gap-2 text-[13px] text-on-success-container">
            <CheckCircle2 className="w-4 h-4 text-success" />
            <span>{savedMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div className="p-3 rounded bg-error-container/50 border border-error/40 text-[13px] text-on-error-container">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-[12px] font-bold text-on-surface-variant mb-1.5">
              Full name
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2 rounded bg-surface-container-lowest border border-outline-variant text-[13px] text-on-surface focus:border-primary focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[12px] font-bold text-on-surface-variant mb-1.5">
              Role
            </label>
            <input
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full px-3 py-2 rounded bg-surface-container-lowest border border-outline-variant text-[13px] text-on-surface focus:border-primary focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[12px] font-bold text-on-surface-variant mb-1.5">
              Organization (optional)
            </label>
            <input
              type="text"
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              placeholder="e.g. Independent Researcher"
              className="w-full px-3 py-2 rounded bg-surface-container-lowest border border-outline-variant text-[13px] text-on-surface focus:border-primary focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary-container text-on-primary-container text-[13px] font-bold hover:bg-blue-600 disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save profile'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
