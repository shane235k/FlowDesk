import { useEffect, useState } from 'react';
import { FolderKanban, KeyRound, User, X } from 'lucide-react';
import {
  Avatar,
  Button,
  DatePickerButton,
  Dropdown,
  ErrorState,
} from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useWorkspace } from '../../context/WorkspaceContext.jsx';
import { getApiErrorMessage } from '../../services/api.js';
import * as projectService from '../../services/project.service.js';
import * as workspaceService from '../../services/workspace.service.js';

/**
 * Sleek Jira-inspired Quick Create Project modal with pill selectors.
 */
export default function QuickCreateProjectModal({ open, onClose }) {
  const { user } = useAuth();
  const { activeWorkspace, workspaceRole } = useWorkspace();
  const isAdminOrOwner = workspaceRole === 'Owner' || workspaceRole === 'Admin';

  const [wsMembers, setWsMembers] = useState([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [key, setKey] = useState('');
  const [managerId, setManagerId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !activeWorkspace?.id) return;
    setError('');
    if (isAdminOrOwner) {
      workspaceService
        .listMembers(activeWorkspace.id)
        .then((list) => {
          setWsMembers(list);
          if (list.length > 0) {
            setManagerId((prev) =>
              prev || list.find((m) => m.userId === user?.id)?.userId || list[0].userId
            );
          }
        })
        .catch(() => {});
    }
  }, [open, activeWorkspace?.id, isAdminOrOwner, user?.id]);

  if (!open) return null;

  const selectedManager = wsMembers.find((m) => m.userId === managerId);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const payload = {
        name,
        description,
        startDate: startDate || null,
        dueDate: dueDate || null,
      };
      if (key.trim()) payload.key = key.trim().toUpperCase();
      if (isAdminOrOwner) payload.managerId = managerId;

      const created = await projectService.createProject(activeWorkspace.id, payload);
      window.dispatchEvent(
        new CustomEvent('flowdesk:project-created', { detail: created })
      );

      setName('');
      setDescription('');
      setKey('');
      setStartDate('');
      setDueDate('');
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to create project'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[var(--fd-z-modal)] flex items-start justify-center pt-16 p-4 bg-black/25"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-[var(--fd-surface)] border border-[var(--fd-border)] rounded-[var(--fd-radius-xl)] shadow-[var(--fd-shadow-modal)] overflow-visible"
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--fd-divider)]">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--fd-text-primary)]">
            <FolderKanban className="h-4 w-4 text-[var(--fd-blue)]" />
            <span>New Project</span>
            <span className="text-[var(--fd-text-muted)]">·</span>
            <span className="text-[var(--fd-text-secondary)]">{activeWorkspace?.name}</span>
          </div>
          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Borderless Name & Description */}
        <div className="px-6 py-4 space-y-3">
          {error && <ErrorState message={error} />}

          <input
            type="text"
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Project name"
            className="w-full text-lg font-medium text-[var(--fd-text-primary)] placeholder:text-[var(--fd-text-muted)] bg-transparent border-0 focus:outline-none"
          />

          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add a project description..."
            className="w-full text-sm text-[var(--fd-text-primary)] placeholder:text-[var(--fd-text-muted)] bg-transparent border-0 resize-none focus:outline-none"
          />

          {/* Sleek Field Pill Buttons */}
          <div className="flex flex-wrap items-center gap-2 pt-3">
            {isAdminOrOwner && (
              <Dropdown
                menuClassName="w-56"
                trigger={
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium text-[var(--fd-text-primary)] border border-[var(--fd-border)] rounded-[var(--fd-radius-md)] hover:bg-[var(--fd-blue-tint-sm)] cursor-pointer"
                  >
                    {selectedManager ? (
                      <Avatar name={selectedManager.user?.name || 'Mgr'} size="xs" />
                    ) : (
                      <User className="h-3.5 w-3.5 text-[var(--fd-text-muted)]" />
                    )}
                    <span>
                      {selectedManager
                        ? `Manager: ${selectedManager.user?.name || selectedManager.user?.email}`
                        : 'Select Manager'}
                    </span>
                  </button>
                }
              >
                {({ close }) => (
                  <div className="py-1 max-h-48 overflow-y-auto">
                    {wsMembers.map((m) => (
                      <button
                        key={m.userId}
                        type="button"
                        onClick={() => {
                          setManagerId(m.userId);
                          close();
                        }}
                        className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-left hover:bg-[var(--fd-blue-tint-sm)] cursor-pointer"
                      >
                        <Avatar name={m.user?.name || 'User'} size="xs" />
                        <span className="truncate">{m.user?.name || m.user?.email}</span>
                      </button>
                    ))}
                  </div>
                )}
              </Dropdown>
            )}

            <Dropdown
              menuClassName="w-44 p-2.5"
              trigger={
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium text-[var(--fd-text-primary)] border border-[var(--fd-border)] rounded-[var(--fd-radius-md)] hover:bg-[var(--fd-blue-tint-sm)] cursor-pointer"
                >
                  <KeyRound className="h-3.5 w-3.5 text-[var(--fd-text-muted)]" />
                  <span>{key.trim() ? `Key: ${key.toUpperCase()}` : 'Key'}</span>
                </button>
              }
            >
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-[var(--fd-text-secondary)]">
                  2–10 alphanumeric chars
                </span>
                <input
                  type="text"
                  value={key}
                  onChange={(e) => setKey(e.target.value.toUpperCase())}
                  placeholder="CORE"
                  maxLength={10}
                  className="w-full h-8 px-2 text-xs font-mono uppercase border border-[var(--fd-border)] rounded-[var(--fd-radius-sm)] focus:outline-none focus:border-[var(--fd-blue)]"
                />
              </div>
            </Dropdown>

            <DatePickerButton
              value={startDate}
              onChange={setStartDate}
              placeholder="Start date"
              displayValue={startDate ? `Start: ${startDate}` : ''}
              ariaLabel="Start date"
            />

            <DatePickerButton
              value={dueDate}
              onChange={setDueDate}
              placeholder="Due date"
              displayValue={dueDate ? `Due: ${dueDate}` : ''}
              ariaLabel="Due date"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-[var(--fd-divider)]">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={submitting}>
            Create
          </Button>
        </div>
      </form>
    </div>
  );
}
