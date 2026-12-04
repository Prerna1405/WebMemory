import React, { useState } from 'react';
import { User, Lock, Puzzle, Copy, Check, Loader2, Save } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { apiRequest, ApiError } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import { COLLECTION_COLORS } from '@/lib/constants';
import { cn, getInitials } from '@/lib/utils';

export function SettingsPage() {
  const { user, setUser, token } = useAuth();
  const toast = useToast();

  const [name, setName] = useState(user?.name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [avatarColor, setAvatarColor] = useState(user?.avatarColor || '#8b5cf6');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdError, setPwdError] = useState('');
  const [copiedToken, setCopiedToken] = useState(false);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await apiRequest('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ name: name.trim(), bio: bio.trim(), avatarColor }),
      });
      setUser(res.user);
      toast.success('Profile updated.');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError('');
    if (newPassword.length < 8) {
      setPwdError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError('New passwords do not match.');
      return;
    }
    setSavingPwd(true);
    try {
      await apiRequest('/api/auth/password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Password changed successfully.');
    } catch (err) {
      setPwdError(err instanceof ApiError ? err.message : 'Could not change password.');
    } finally {
      setSavingPwd(false);
    }
  };

  const copyToken = async () => {
    if (!token) return;
    await navigator.clipboard.writeText(token);
    setCopiedToken(true);
    toast.success('Extension token copied!');
    setTimeout(() => setCopiedToken(false), 2000);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold font-display text-white">Profile & Settings</h1>
        <p className="text-sm text-slate-400 mt-1">Manage your account, security, and browser extension connection.</p>
      </div>

      {/* Profile Form */}
      <form onSubmit={handleProfileSave} className="glass rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-2 text-base font-semibold font-display text-white">
          <User className="h-4 w-4 text-violet-300" />
          Profile Information
        </div>

        <div className="flex items-center gap-4">
          <div
            className="h-14 w-14 rounded-2xl flex items-center justify-center text-lg font-bold text-white shadow-glass"
            style={{ backgroundColor: avatarColor }}
          >
            {getInitials(name || user?.name || 'WM')}
          </div>
          <div>
            <div className="text-xs text-slate-400 mb-1.5">Avatar Accent</div>
            <div className="flex flex-wrap gap-2">
              {COLLECTION_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setAvatarColor(c)}
                  className={cn(
                    'h-6 w-6 rounded-full transition-all',
                    avatarColor === c ? 'ring-2 ring-white ring-offset-2 ring-offset-[#0c132b]' : 'opacity-70 hover:opacity-100'
                  )}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label-text">Display Name</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="input-field" required />
          </div>
          <div>
            <label className="label-text">Email Address</label>
            <input type="email" value={user?.email || ''} disabled className="input-field opacity-60 cursor-not-allowed" />
          </div>
        </div>

        <div>
          <label className="label-text">Short Bio</label>
          <textarea
            rows={2}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="What are you researching or learning?"
            className="input-field resize-none"
          />
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={savingProfile} className="btn-primary text-sm py-2">
            {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Profile
          </button>
        </div>
      </form>

      {/* Change Password */}
      <form onSubmit={handlePasswordChange} className="glass rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2 text-base font-semibold font-display text-white">
          <Lock className="h-4 w-4 text-sky-400" />
          Change Password
        </div>

        {pwdError && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 px-3 py-2 text-xs text-rose-200">
            {pwdError}
          </div>
        )}

        <div>
          <label className="label-text">Current Password</label>
          <input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="input-field"
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label-text">New Password</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="input-field"
              required
            />
          </div>
          <div>
            <label className="label-text">Confirm New Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="input-field"
              required
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={savingPwd} className="btn-secondary text-sm py-2">
            {savingPwd && <Loader2 className="h-4 w-4 animate-spin" />}
            Update Password
          </button>
        </div>
      </form>

      {/* Browser Extension Setup */}
      <div className="glass rounded-2xl p-6 space-y-4 border border-violet-500/20">
        <div className="flex items-center gap-2 text-base font-semibold font-display text-white">
          <Puzzle className="h-4 w-4 text-amber-400" />
          Chrome Browser Extension Pairing
        </div>
        <p className="text-xs text-slate-400 leading-relaxed">
          Load the <code className="text-violet-300">extension/</code> folder in Chrome Developer Mode (<code className="text-slate-300">chrome://extensions</code> → Load unpacked). You can sign in directly inside the popup or paste your session token below.
        </p>

        <div className="flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={token || ''}
            className="input-field font-mono text-xs text-slate-400"
          />
          <button type="button" onClick={copyToken} className="btn-primary text-xs py-2.5 shrink-0">
            {copiedToken ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copiedToken ? 'Copied' : 'Copy'}
          </button>
        </div>
        <p className="text-[11px] text-amber-300/80">
          Keep your token private — anyone with this token can access your WebMemory account.
        </p>
      </div>
    </div>
  );
}
