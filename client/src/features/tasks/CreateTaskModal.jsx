import { useState } from 'react';
import { Button, ErrorState, Input, Modal, Select, Textarea } from '../../components/ui/index.js';
import { getApiErrorMessage } from '../../services/api.js';
import { TASK_PRIORITIES, TASK_STATUSES, TASK_TYPES } from '../../utils/taskUtils.js';

export default function CreateTaskModal({
  open,
  onClose,
  onCreate,
  members = [],
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState('Task');
  const [status, setStatus] = useState('To Do');
  const [priority, setPriority] = useState('Medium');
  const [assigneeId, setAssigneeId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [labelsInput, setLabelsInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const labels = labelsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      await onCreate({
        title,
        description,
        type,
        status,
        priority,
        assigneeId: assigneeId || null,
        startDate: startDate || null,
        dueDate: dueDate || null,
        labels,
      });

      setTitle('');
      setDescription('');
      setType('Task');
      setStatus('To Do');
      setPriority('Medium');
      setAssigneeId('');
      setStartDate('');
      setDueDate('');
      setLabelsInput('');
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to create task'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create Task"
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="create-task-form" variant="primary" loading={submitting}>
            Create Task
          </Button>
        </>
      }
    >
      <form id="create-task-form" onSubmit={handleSubmit} className="space-y-3">
        {error && <ErrorState title="Could not create task" message={error} />}

        <Input
          id="new-task-title"
          label="Title"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Summarize the work to be done"
        />

        <Textarea
          id="new-task-desc"
          label="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Add details or acceptance criteria..."
          rows={3}
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Select
            id="new-task-type"
            label="Type"
            value={type}
            onChange={(e) => setType(e.target.value)}
            options={TASK_TYPES.map((t) => ({ value: t, label: t }))}
          />
          <Select
            id="new-task-status"
            label="Status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            options={TASK_STATUSES.map((s) => ({ value: s, label: s }))}
          />
          <Select
            id="new-task-priority"
            label="Priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            options={TASK_PRIORITIES.map((p) => ({ value: p, label: p }))}
          />
        </div>

        <Select
          id="new-task-assignee"
          label="Assignee"
          value={assigneeId}
          onChange={(e) => setAssigneeId(e.target.value)}
          options={[
            { value: '', label: 'Unassigned' },
            ...members.map((m) => ({ value: m.userId, label: m.name })),
          ]}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            id="new-task-start"
            label="Start date"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
          <Input
            id="new-task-due"
            label="Due date"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </div>

        <Input
          id="new-task-labels"
          label="Labels (comma-separated)"
          value={labelsInput}
          onChange={(e) => setLabelsInput(e.target.value)}
          placeholder="frontend, auth, sprint-1"
        />
      </form>
    </Modal>
  );
}
