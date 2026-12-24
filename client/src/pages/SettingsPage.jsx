import { useEffect, useState } from 'react';
import { PageContainer } from '../components/layout/index.js';
import {
  Badge,
  Button,
  Card,
  ErrorState,
  Input,
  Modal,
  Select,
  Textarea,
} from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import { getApiErrorMessage } from '../services/api.js';
import * as authService from '../services/auth.service.js';
import * as workspaceService from '../services/workspace.service.js';

const SETTINGS_TABS = [
  { key: 'profile', label: 'Profile & Preferences' },
  { key: 'security', label: 'Account Security' },
  { key: 'workspace', label: 'Workspace' },
];

const TIMEZONE_OPTIONS = [
  { value: 'UTC', label: 'UTC' },
  { value: 'Asia/Kolkata', label: 'Asia/Kolkata (IST)' },
  { value: 'America/New_York', label: 'America/New_York (EST/EDT)' },
  { value: 'America/Los_Angeles', label: 'America/Los_Angeles (PST/PDT)' },
  { value: 'Europe/London', label: 'Europe/London (GMT/BST)' },
];

export default function SettingsPage() {
  const { user, refreshUser, logout } = useAuth();
  const { activeWorkspace, workspaceRole, refreshWorkspaces } = useWorkspace();
  const isAdminOrOwner = workspaceRole === 'Owner' || workspaceRole === 'Admin';
  const isOwner = workspaceRole === 'Owner';

  const [activeTab, setActiveTab] = useState('profile');
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  // Profile & Preferences state
  const [profileName, setProfileName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [timezone, setTimezone] = useState('UTC');
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);

  // Security state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // Workspace state
  const [wsName, setWsName] = useState('');
  const [wsDescription, setWsDescription] = useState('');
  const [savingWs, setSavingWs] = useState(false);
  const [members, setMembers] = useState([]);
  const [transferTarget, setTransferTarget] = useState('');
  const [transferOpen, setTransferOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmName, setConfirmName] = useState('');
  const [ownerActionLoading, setOwnerActionLoading] = useState(false);

  useEffect(() => {
    if (!user) return;
    setProfileName(user.name || '');
    setAvatarUrl(user.avatarUrl || '');
    setTimezone(user.preferences?.timezone || 'UTC');
    setEmailNotifications(user.preferences?.emailNotifications ?? true);
  }, [user]);

  useEffect(() => {
    if (!activeWorkspace) return;
    setWsName(activeWorkspace.name || '');
    setWsDescription(activeWorkspace.description || '');
    setStatusMsg('');
    setError('');

    if (isOwner) {
      workspaceService
        .listMembers(activeWorkspace.id)
        .then((list) => {
          const eligible = list.filter((m) => m.userId !== user?.id);
          setMembers(eligible);
          setTransferTarget(eligible[0]?.userId || '');
        })
        .catch(() => {});
    }
  }, [activeWorkspace, isOwner, user?.id]);

  async function handleSaveProfile(e) {
    e.preventDefault();
    setSavingProfile(true);
    setError('');
    setStatusMsg('');
    try {
      await authService.updateProfile({
        name: profileName,
        avatarUrl,
        preferences: { timezone, emailNotifications },
      });
      await refreshUser();
      setStatusMsg('Profile and preferences saved.');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update profile'));
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setSavingPassword(true);
    setError('');
    setStatusMsg('');
    try {
      await authService.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      await logout();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to change password'));
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleSaveWorkspace(e) {
    e.preventDefault();
    setSavingWs(true);
    setError('');
    setStatusMsg('');
    try {
      await workspaceService.updateWorkspace(activeWorkspace.id, {
        name: wsName,
        description: wsDescription,
      });
      await refreshWorkspaces(activeWorkspace.id);
      setStatusMsg('Workspace settings saved.');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update workspace'));
    } finally {
      setSavingWs(false);
    }
  }

  async function handleTransferOwnership() {
    if (!transferTarget) return;
    setOwnerActionLoading(true);
    setError('');
    try {
      await workspaceService.transferOwnership(activeWorkspace.id, transferTarget);
      setTransferOpen(false);
      await refreshWorkspaces(activeWorkspace.id);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to transfer ownership'));
    } finally {
      setOwnerActionLoading(false);
    }
  }

  async function handleDeleteWorkspace() {
    setOwnerActionLoading(true);
    setError('');
    try {
      await workspaceService.deleteWorkspace(activeWorkspace.id, confirmName);
      setDeleteOpen(false);
      setConfirmName('');
      await refreshWorkspaces();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to delete workspace'));
    } finally {
      setOwnerActionLoading(false);
    }
  }

  return (
    <PageContainer
      breadcrumbs={[activeWorkspace?.name || 'Workspace', 'Settings']}
      title="Settings"
      description="Manage your account profile, preferences, security, and workspace configuration."
      tabs={SETTINGS_TABS}
      activeTab={activeTab}
      onTabChange={(next) => {
        setActiveTab(next);
        setStatusMsg('');
        setError('');
      }}
    >
      <div className="max-w-2xl space-y-5">
        {error && <ErrorState message={error} />}
        {statusMsg && (
          <div className="p-3 text-xs font-medium text-[var(--fd-blue)] bg-[var(--fd-blue-tint-sm)] border border-[var(--fd-blue-tint-md)] rounded-[var(--fd-radius-md)]">
            {statusMsg}
          </div>
        )}

        {activeTab === 'profile' && (
          <Card title="Profile & Preferences" subtitle="Update your personal details and timezone.">
            <form onSubmit={handleSaveProfile} className="space-y-3">
              <Input
                id="profile-email"
                label="Email"
                disabled
                value={user?.email || ''}
              />
              <Input
                id="profile-name"
                label="Full name"
                required
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
              />
              <Input
                id="profile-avatar"
                label="Avatar URL"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://..."
              />
              <Select
                id="profile-timezone"
                label="Display timezone"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                options={TIMEZONE_OPTIONS}
              />
              <label className="flex items-center gap-2 text-xs text-[var(--fd-text-primary)] pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={emailNotifications}
                  onChange={(e) => setEmailNotifications(e.target.checked)}
                  className="accent-[var(--fd-blue)]"
                />
                <span>Email notifications preference (used when SMTP delivery is enabled)</span>
              </label>
              <div className="pt-1">
                <Button type="submit" variant="primary" loading={savingProfile}>
                  Save Profile
                </Button>
              </div>
            </form>
          </Card>
        )}

        {activeTab === 'security' && (
          <Card
            title="Change Password"
            subtitle="Changing your password will sign out all active sessions."
          >
            <form onSubmit={handleChangePassword} className="space-y-3">
              <Input
                id="sec-current-pw"
                label="Current password"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
              <Input
                id="sec-new-pw"
                label="New password"
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
              />
              <div className="pt-1">
                <Button type="submit" variant="primary" loading={savingPassword}>
                  Update Password
                </Button>
              </div>
            </form>
          </Card>
        )}

        {activeTab === 'workspace' && (
          <>
            <Card
              title="General"
              subtitle="Workspace name, identifier, and description."
              action={<Badge variant="blue">{workspaceRole}</Badge>}
            >
              <form onSubmit={handleSaveWorkspace} className="space-y-3">
                <Input
                  id="settings-ws-name"
                  label="Workspace name"
                  required
                  disabled={!isAdminOrOwner}
                  value={wsName}
                  onChange={(e) => setWsName(e.target.value)}
                />
                <Input
                  id="settings-ws-slug"
                  label="Workspace slug"
                  disabled
                  value={activeWorkspace?.slug || ''}
                />
                <Textarea
                  id="settings-ws-desc"
                  label="Description"
                  disabled={!isAdminOrOwner}
                  value={wsDescription}
                  onChange={(e) => setWsDescription(e.target.value)}
                  rows={3}
                />
                {isAdminOrOwner && (
                  <div className="pt-1">
                    <Button type="submit" variant="primary" loading={savingWs}>
                      Save Changes
                    </Button>
                  </div>
                )}
              </form>
            </Card>

            {isOwner && (
              <Card
                title="Ownership & Workspace Deletion"
                subtitle="Owner-only administrative controls."
              >
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--fd-divider)]">
                    <div>
                      <p className="text-xs font-semibold text-[var(--fd-text-primary)]">
                        Transfer Ownership
                      </p>
                      <p className="text-xs text-[var(--fd-text-secondary)]">
                        Assign another active member as Owner. Your role will become Admin.
                      </p>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={members.length === 0}
                      onClick={() => setTransferOpen(true)}
                    >
                      Transfer Ownership
                    </Button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-[var(--fd-text-primary)]">
                        Delete Workspace
                      </p>
                      <p className="text-xs text-[var(--fd-text-secondary)]">
                        Permanently remove this workspace and all its projects, tasks, and memberships.
                      </p>
                    </div>
                    <Button variant="secondary" size="sm" onClick={() => setDeleteOpen(true)}>
                      Delete Workspace
                    </Button>
                  </div>
                </div>
              </Card>
            )}
          </>
        )}
      </div>

      {/* Transfer Ownership Modal */}
      <Modal
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        title="Transfer Workspace Ownership"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setTransferOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={ownerActionLoading}
              disabled={!transferTarget}
              onClick={handleTransferOwnership}
            >
              Confirm Transfer
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-xs text-[var(--fd-text-secondary)]">
            Select an active member to become the new Owner of{' '}
            <span className="font-semibold text-[var(--fd-text-primary)]">
              {activeWorkspace?.name}
            </span>
            .
          </p>
          <Select
            id="transfer-target"
            label="New Owner"
            value={transferTarget}
            onChange={(e) => setTransferTarget(e.target.value)}
            options={members.map((m) => ({
              value: m.userId,
              label: `${m.user?.name || m.user?.email} (${m.role})`,
            }))}
          />
        </div>
      </Modal>

      {/* Delete Workspace Modal */}
      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete Workspace"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={ownerActionLoading}
              disabled={confirmName !== activeWorkspace?.name}
              onClick={handleDeleteWorkspace}
            >
              Delete Workspace
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-xs text-[var(--fd-text-secondary)]">
            Type{' '}
            <span className="font-semibold text-[var(--fd-text-primary)]">
              {activeWorkspace?.name}
            </span>{' '}
            to confirm deletion.
          </p>
          <Input
            id="confirm-delete-ws"
            value={confirmName}
            onChange={(e) => setConfirmName(e.target.value)}
            placeholder={activeWorkspace?.name}
          />
        </div>
      </Modal>
    </PageContainer>
  );
}
