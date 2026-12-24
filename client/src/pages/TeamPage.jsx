import { useCallback, useEffect, useRef, useState } from 'react';
import { LogOut, Search, Trash2, UserPlus, X } from 'lucide-react';
import { PageContainer } from '../components/layout/index.js';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ErrorState,
  Input,
  Modal,
  Select,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import { getApiErrorMessage } from '../services/api.js';
import * as workspaceService from '../services/workspace.service.js';

export default function TeamPage() {
  const { user } = useAuth();
  const { activeWorkspace, workspaceRole, refreshWorkspaces } = useWorkspace();
  const isAdminOrOwner = workspaceRole === 'Owner' || workspaceRole === 'Admin';

  const [members, setMembers] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('Member');
  const [inviteError, setInviteError] = useState('');
  const [inviting, setInviting] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const suggestBoxRef = useRef(null);

  const [confirmRemove, setConfirmRemove] = useState(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const loadData = useCallback(async () => {
    if (!activeWorkspace) return;
    setLoading(true);
    setError('');
    try {
      const memberList = await workspaceService.listMembers(activeWorkspace.id);
      setMembers(memberList);
      if (isAdminOrOwner) {
        const inviteList = await workspaceService.listInvitations(activeWorkspace.id);
        setInvitations(inviteList);
      } else {
        setInvitations([]);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load team data'));
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace, isAdminOrOwner]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!inviteOpen) {
      setSuggestions([]);
      setSelectedCandidate(null);
      setSuggestOpen(false);
      setInviteError('');
    }
  }, [inviteOpen]);

  useEffect(() => {
    function handleOutside(e) {
      if (suggestBoxRef.current && !suggestBoxRef.current.contains(e.target)) {
        setSuggestOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (!inviteOpen || !activeWorkspace?.id || selectedCandidate) {
      setSuggestions([]);
      setSuggestLoading(false);
      return;
    }
    const q = inviteEmail.trim();
    if (q.length < 2) {
      setSuggestions([]);
      setSuggestLoading(false);
      return;
    }

    setSuggestLoading(true);
    const timer = setTimeout(async () => {
      try {
        const users = await workspaceService.suggestInviteCandidates(activeWorkspace.id, q);
        setSuggestions(users);
        setSuggestOpen(true);
      } catch {
        setSuggestions([]);
      } finally {
        setSuggestLoading(false);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [inviteOpen, activeWorkspace?.id, inviteEmail, selectedCandidate]);

  async function handleInvite(e) {
    e.preventDefault();
    setInviteError('');
    setInviting(true);
    try {
      await workspaceService.createInvitation(activeWorkspace.id, {
        email: selectedCandidate?.email || inviteEmail,
        role: inviteRole,
      });
      setInviteEmail('');
      setSelectedCandidate(null);
      setSuggestions([]);
      setInviteRole('Member');
      setInviteOpen(false);
      await loadData();
    } catch (err) {
      setInviteError(getApiErrorMessage(err, 'Failed to send invitation'));
    } finally {
      setInviting(false);
    }
  }

  async function handleRoleChange(memberId, role) {
    try {
      await workspaceService.updateMemberRole(activeWorkspace.id, memberId, role);
      await loadData();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update role'));
    }
  }

  async function handleRemoveMember() {
    if (!confirmRemove) return;
    setActionLoading(true);
    try {
      await workspaceService.removeMember(activeWorkspace.id, confirmRemove.id);
      setConfirmRemove(null);
      await loadData();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to remove member'));
    } finally {
      setActionLoading(false);
    }
  }

  async function handleLeaveWorkspace() {
    setActionLoading(true);
    try {
      await workspaceService.leaveWorkspace(activeWorkspace.id);
      setConfirmLeave(false);
      await refreshWorkspaces();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to leave workspace'));
    } finally {
      setActionLoading(false);
    }
  }

  async function handleRevokeInvite(invitationId) {
    try {
      await workspaceService.revokeInvitation(activeWorkspace.id, invitationId);
      await loadData();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to revoke invitation'));
    }
  }

  return (
    <PageContainer
      breadcrumbs={[activeWorkspace?.name || 'Workspace', 'Team']}
      title="Team"
      description="Manage workspace members, roles, and pending invitations."
      actions={
        <div className="flex items-center gap-2">
          {workspaceRole !== 'Owner' && (
            <Button variant="secondary" size="sm" onClick={() => setConfirmLeave(true)}>
              <LogOut className="h-3.5 w-3.5" />
              <span>Leave Workspace</span>
            </Button>
          )}
          {isAdminOrOwner && (
            <Button variant="primary" size="sm" onClick={() => setInviteOpen(true)}>
              <UserPlus className="h-3.5 w-3.5" />
              <span>Invite Member</span>
            </Button>
          )}
        </div>
      }
    >
      {error && <ErrorState message={error} onRetry={loadData} className="mb-4" />}

      {loading ? (
        <Spinner label="Loading team..." />
      ) : (
        <div className="space-y-5">
          <Card title={`Members (${members.length})`} padding="none" className="overflow-hidden">
            <Table className="border-0 rounded-none">
              <TableHead>
                <TableRow className="hover:bg-transparent">
                  <TableHeaderCell>Member</TableHeaderCell>
                  <TableHeaderCell>Email</TableHeaderCell>
                  <TableHeaderCell>Role</TableHeaderCell>
                  <TableHeaderCell>Joined</TableHeaderCell>
                  {isAdminOrOwner && <TableHeaderCell className="text-right">Actions</TableHeaderCell>}
                </TableRow>
              </TableHead>
              <TableBody>
                {members.map((m) => {
                  const isSelf = m.userId === user?.id;
                  const isOwner = m.role === 'Owner';
                  return (
                    <TableRow key={m.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Avatar name={m.user?.name || 'User'} size="xs" />
                          <span className="font-medium text-[var(--fd-text-primary)]">
                            {m.user?.name || 'Unknown'}
                          </span>
                          {isSelf && <Badge variant="blue">You</Badge>}
                        </div>
                      </TableCell>
                      <TableCell className="text-[var(--fd-text-secondary)]">
                        {m.user?.email}
                      </TableCell>
                      <TableCell>
                        {isAdminOrOwner && !isOwner && !isSelf ? (
                          <Select
                            size="sm"
                            aria-label={`Role for ${m.user?.name}`}
                            value={m.role}
                            onChange={(e) => handleRoleChange(m.id, e.target.value)}
                            options={[
                              { value: 'Admin', label: 'Admin' },
                              { value: 'Member', label: 'Member' },
                            ]}
                          />
                        ) : (
                          <Badge variant={isOwner ? 'blue' : 'neutral'}>{m.role}</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-[var(--fd-text-secondary)]">
                        {new Date(m.joinedAt).toLocaleDateString()}
                      </TableCell>
                      {isAdminOrOwner && (
                        <TableCell className="text-right">
                          {!isOwner && !isSelf && (
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Remove ${m.user?.name}`}
                              onClick={() => setConfirmRemove(m)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>

          {isAdminOrOwner && (
            <Card title={`Invitations (${invitations.length})`} padding="none" className="overflow-hidden">
              {invitations.length === 0 ? (
                <p className="p-4 text-xs text-[var(--fd-text-secondary)]">
                  No invitations sent for this workspace yet.
                </p>
              ) : (
                <Table className="border-0 rounded-none">
                  <TableHead>
                    <TableRow className="hover:bg-transparent">
                      <TableHeaderCell>Email</TableHeaderCell>
                      <TableHeaderCell>Role</TableHeaderCell>
                      <TableHeaderCell>Status</TableHeaderCell>
                      <TableHeaderCell>Expires</TableHeaderCell>
                      <TableHeaderCell className="text-right">Actions</TableHeaderCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {invitations.map((inv) => (
                      <TableRow key={inv.id}>
                        <TableCell>{inv.email}</TableCell>
                        <TableCell>
                          <Badge variant="neutral">{inv.role}</Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={inv.status === 'pending' ? 'blue' : 'neutral'}>
                            {inv.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-[var(--fd-text-secondary)]">
                          {new Date(inv.expiresAt).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="text-right">
                          {inv.status === 'pending' && (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => handleRevokeInvite(inv.id)}
                            >
                              Revoke
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Card>
          )}
        </div>
      )}

      {/* Invite Modal */}
      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Invite Workspace Member"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="invite-form" variant="primary" loading={inviting}>
              Send Invitation
            </Button>
          </>
        }
      >
        <form id="invite-form" onSubmit={handleInvite} className="space-y-3">
          {inviteError && <ErrorState title="Invitation error" message={inviteError} />}

          <div ref={suggestBoxRef} className="relative">
            <label
              htmlFor="invite-email"
              className="block text-xs font-semibold text-[var(--fd-text-secondary)] mb-1"
            >
              Find a teammate or enter email
            </label>

            {selectedCandidate ? (
              <div className="flex items-center justify-between gap-2 px-2.5 py-2 border border-[var(--fd-blue)] bg-[var(--fd-blue-tint-sm)] rounded-[var(--fd-radius-md)]">
                <div className="flex items-center gap-2 min-w-0">
                  <Avatar
                    name={selectedCandidate.name}
                    src={selectedCandidate.avatarUrl}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[var(--fd-text-primary)] truncate">
                      {selectedCandidate.name}
                    </div>
                    <div className="text-[11px] text-[var(--fd-text-secondary)] truncate">
                      {selectedCandidate.email}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Clear selected user"
                  onClick={() => {
                    setSelectedCandidate(null);
                    setInviteEmail('');
                  }}
                  className="p-1 rounded text-[var(--fd-text-muted)] hover:text-[var(--fd-text-primary)] hover:bg-[var(--fd-surface)] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <>
                <Input
                  id="invite-email"
                  type="text"
                  icon={Search}
                  required
                  value={inviteEmail}
                  onFocus={() => {
                    if (suggestions.length > 0) setSuggestOpen(true);
                  }}
                  onChange={(e) => {
                    setInviteEmail(e.target.value);
                    setSuggestOpen(true);
                  }}
                  placeholder="Search by name or email..."
                />

                {suggestOpen && inviteEmail.trim().length >= 2 && (suggestLoading || suggestions.length > 0) && (
                  <div className="mt-1.5 bg-[var(--fd-surface)] border border-[var(--fd-border)] rounded-[var(--fd-radius-md)] shadow-[var(--fd-shadow-popover)] max-h-60 overflow-y-auto divide-y divide-[var(--fd-divider)]">
                    {suggestLoading ? (
                      <div className="px-3 py-2.5 text-xs text-[var(--fd-text-muted)]">
                        Searching users...
                      </div>
                    ) : (
                      suggestions.slice(0, 5).map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => {
                            setSelectedCandidate(u);
                            setInviteEmail(u.email);
                            setSuggestOpen(false);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-[var(--fd-blue-tint-sm)] cursor-pointer transition-colors"
                        >
                          <Avatar name={u.name} src={u.avatarUrl} size="sm" />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-semibold text-[var(--fd-text-primary)] truncate">
                              {u.name}
                            </div>
                            <div className="text-[11px] text-[var(--fd-text-muted)] truncate">
                              {u.email}
                            </div>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          <Select
            id="invite-role"
            label="Workspace role"
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value)}
            options={[
              { value: 'Member', label: 'Member' },
              { value: 'Admin', label: 'Admin' },
            ]}
          />
        </form>
      </Modal>

      {/* Confirm Remove Modal */}
      <Modal
        open={Boolean(confirmRemove)}
        onClose={() => setConfirmRemove(null)}
        title="Remove Member"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmRemove(null)}>
              Cancel
            </Button>
            <Button variant="primary" loading={actionLoading} onClick={handleRemoveMember}>
              Confirm Remove
            </Button>
          </>
        }
      >
        <p className="text-xs text-[var(--fd-text-secondary)]">
          Remove <span className="font-semibold text-[var(--fd-text-primary)]">{confirmRemove?.user?.name}</span> from{' '}
          <span className="font-semibold text-[var(--fd-text-primary)]">{activeWorkspace?.name}</span>? They will immediately lose access to this workspace.
        </p>
      </Modal>

      {/* Confirm Leave Modal */}
      <Modal
        open={confirmLeave}
        onClose={() => setConfirmLeave(false)}
        title="Leave Workspace"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmLeave(false)}>
              Cancel
            </Button>
            <Button variant="primary" loading={actionLoading} onClick={handleLeaveWorkspace}>
              Leave Workspace
            </Button>
          </>
        }
      >
        <p className="text-xs text-[var(--fd-text-secondary)]">
          Are you sure you want to leave <span className="font-semibold text-[var(--fd-text-primary)]">{activeWorkspace?.name}</span>?
        </p>
      </Modal>
    </PageContainer>
  );
}
