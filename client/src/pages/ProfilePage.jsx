import React, { useState, useEffect, useRef } from 'react';
import { User, Lock } from 'lucide-react';
import Input from '../components/common/Input';
import Button from '../components/common/Button';
import { useAuth } from '../hooks/useAuth';
import * as authService from '../services/authService';
import { getErrorMessage } from '../utils/helpers';

const ProfilePage = () => {
  const { user, setUser } = useAuth();
  const isMountedRef = useRef(true);
  const currentUserIdRef = useRef(user?.id ?? null);
  currentUserIdRef.current = user?.id ?? null;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [profileCurrentPassword, setProfileCurrentPassword] = useState('');
  const [profileCurrentPasswordError, setProfileCurrentPasswordError] = useState('');
  const [profileMsg, setProfileMsg] = useState({ text: '', type: '' });
  const [profileLoading, setProfileLoading] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [confirmError, setConfirmError] = useState('');
  const [passwordMsg, setPasswordMsg] = useState({ text: '', type: '' });
  const [passwordLoading, setPasswordLoading] = useState(false);

  useEffect(() => {
    if (user) {
      setUsername(user.username || '');
      setEmail(user.email || '');
    }
  }, [user]);

  /** @param {React.FormEvent<HTMLFormElement>} e */
  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setProfileMsg({ text: '', type: '' });
    setProfileCurrentPasswordError('');

    const isEmailChanging = email && email.toLowerCase() !== (user?.email || '').toLowerCase();
    if (isEmailChanging && !profileCurrentPassword) {
      const msg = 'Please enter your current password to change your email address';
      setProfileCurrentPasswordError(msg);
      setProfileMsg({ text: msg, type: 'error' });
      return;
    }

    const submittedUserId = user?.id ?? null;
    setProfileLoading(true);

    try {
      const payload = {
        username,
        email,
      };
      if (profileCurrentPassword) {
        payload.currentPassword = profileCurrentPassword;
      }

      const response = await authService.updateProfile(payload);
      if (!isMountedRef.current || currentUserIdRef.current !== submittedUserId) {
        return;
      }
      const updatedUser = response?.data?.data?.user;
      if (updatedUser) {
        setUser(updatedUser);
      }
      setProfileMsg({ text: 'Profile updated successfully!', type: 'success' });
      setProfileCurrentPassword('');
    } catch (err) {
      if (!isMountedRef.current || currentUserIdRef.current !== submittedUserId) {
        return;
      }
      const msg = getErrorMessage(err, 'Failed to update profile');
      setProfileMsg({ text: msg, type: 'error' });
    } finally {
      if (isMountedRef.current) {
        setProfileLoading(false);
      }
    }
  };

  /** @param {React.FormEvent<HTMLFormElement>} e */
  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordMsg({ text: '', type: '' });

    if (newPassword.length < 8) {
      setPasswordMsg({ text: 'New password must be at least 8 characters long', type: 'error' });
      return;
    }

    if (newPassword !== confirmPassword) {
      setConfirmError('Passwords do not match');
      setPasswordMsg({ text: 'Passwords do not match', type: 'error' });
      return;
    }
    setConfirmError('');

    setPasswordLoading(true);
    try {
      await authService.changePassword({ currentPassword, newPassword });
      setPasswordMsg({ text: 'Password changed successfully!', type: 'success' });
      setConfirmError('');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to change password');
      setPasswordMsg({ text: msg, type: 'error' });
    } finally {
      setPasswordLoading(false);
    }
  };

  const initials = (user?.username || 'U').slice(0, 2).toUpperCase();

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex items-center gap-4">
        <div className="w-12 h-12 rounded-xl bg-accent-soft text-accent font-display font-bold text-lg flex items-center justify-center border border-accent/20">
          {initials}
        </div>
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-primary tracking-tight">
            User Profile
          </h1>
          <p className="text-sm text-muted mt-0.5">
            Manage your personal account settings and security credentials
          </p>
        </div>
      </div>

      {/* Profile Details Card */}
      <div className="bg-surface rounded-xl border border-subtle shadow-card p-6">
        <div className="flex items-center gap-2 mb-4 pb-3 border-b border-subtle">
          <User size={18} strokeWidth={1.75} className="text-accent" />
          <h2 className="font-display text-lg font-semibold text-primary">
            Account Information
          </h2>
        </div>

        {profileMsg.text && (
          <div
            role={profileMsg.type === 'error' ? 'alert' : 'status'}
            aria-live={profileMsg.type === 'error' ? 'assertive' : 'polite'}
            className={`p-3 rounded-lg text-sm mb-4 border ${
              profileMsg.type === 'success'
                ? 'bg-accent-soft text-accent border-accent/20'
                : 'bg-danger-soft text-danger border-danger/20'
            }`}
          >
            {profileMsg.text}
          </div>
        )}

        <form onSubmit={handleProfileSubmit} className="space-y-4">
          <Input
            label="Username / Name"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            disabled={profileLoading}
            required
          />

          <Input
            label="Email Address"
            type="email"
            value={email}
            onChange={(/** @type {React.ChangeEvent<HTMLInputElement>} */ e) => {
              const nextEmail = e.target.value;
              setEmail(nextEmail);
              if (nextEmail.toLowerCase() === (user?.email || '').toLowerCase()) {
                setProfileCurrentPasswordError('');
                setProfileMsg((prev) =>
                  prev.text === 'Please enter your current password to change your email address'
                    ? { text: '', type: '' }
                    : prev
                );
              }
            }}
            disabled={profileLoading}
            required
          />

          <Input
            label="Current Password (required if modifying email)"
            type="password"
            placeholder="••••••••"
            value={profileCurrentPassword}
            onChange={(/** @type {React.ChangeEvent<HTMLInputElement>} */ e) => {
              setProfileCurrentPassword(e.target.value);
              if (e.target.value) {
                setProfileCurrentPasswordError('');
              }
            }}
            error={profileCurrentPasswordError}
            disabled={profileLoading}
          />

          <div className="pt-2">
            <Button
              type="submit"
              disabled={profileLoading}
            >
              {profileLoading ? 'Saving...' : 'Update Profile'}
            </Button>
          </div>
        </form>
      </div>

      {/* Change Password Card */}
      <div className="bg-surface rounded-xl border border-subtle shadow-card p-6">
        <div className="flex items-center gap-2 mb-4 pb-3 border-b border-subtle">
          <Lock size={18} strokeWidth={1.75} className="text-accent" />
          <h2 className="font-display text-lg font-semibold text-primary">
            Change Password
          </h2>
        </div>

        {passwordMsg.text && (
          <div
            role={passwordMsg.type === 'error' ? 'alert' : 'status'}
            aria-live={passwordMsg.type === 'error' ? 'assertive' : 'polite'}
            className={`p-3 rounded-lg text-sm mb-4 border ${
              passwordMsg.type === 'success'
                ? 'bg-accent-soft text-accent border-accent/20'
                : 'bg-danger-soft text-danger border-danger/20'
            }`}
          >
            {passwordMsg.text}
          </div>
        )}

        <form onSubmit={handlePasswordSubmit} className="space-y-4">
          <Input
            label="Current Password"
            type="password"
            placeholder="••••••••"
            value={currentPassword}
            onChange={(/** @type {React.ChangeEvent<HTMLInputElement>} */ e) => setCurrentPassword(e.target.value)}
            disabled={passwordLoading}
            required
          />

          <Input
            label="New Password (min 8 chars)"
            type="password"
            placeholder="••••••••"
            value={newPassword}
            onChange={(/** @type {React.ChangeEvent<HTMLInputElement>} */ e) => {
              const val = e.target.value;
              setNewPassword(val);
              setConfirmError(confirmPassword && val !== confirmPassword ? 'Passwords do not match' : '');
            }}
            disabled={passwordLoading}
            required
          />

          <Input
            label="Confirm New Password"
            type="password"
            placeholder="••••••••"
            value={confirmPassword}
            onChange={(/** @type {React.ChangeEvent<HTMLInputElement>} */ e) => {
              const val = e.target.value;
              setConfirmPassword(val);
              if (val && newPassword && val !== newPassword) {
                setConfirmError('Passwords do not match');
              } else {
                setConfirmError('');
              }
            }}
            error={confirmError}
            disabled={passwordLoading}
            required
          />

          <div className="pt-2">
            <Button
              type="submit"
              disabled={passwordLoading}
            >
              {passwordLoading ? 'Updating...' : 'Change Password'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ProfilePage;
