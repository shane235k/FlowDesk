import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  canManageProject,
  canTransitionTaskStatus,
  filterAndSortTasks,
  formatTaskDate,
  getMonthGrid,
  getTimelineLayout,
  toDateKey,
} from '../src/utils/taskUtils.js';

describe('FlowDesk Block 4 — Task View Utilities', () => {
  it('enforces Member status transition rules and blocks Done', () => {
    const task = { id: 't1', status: 'To Do', assigneeId: 'u1' };

    assert.equal(canTransitionTaskStatus(false, task, 'u1', 'In Progress'), true);
    assert.equal(canTransitionTaskStatus(false, task, 'u1', 'In Review'), false);
    assert.equal(canTransitionTaskStatus(false, task, 'u1', 'Done'), false);
    assert.equal(canTransitionTaskStatus(false, task, 'other', 'In Progress'), false);

    const inReviewTask = { id: 't2', status: 'In Review', assigneeId: 'u1' };
    assert.equal(canTransitionTaskStatus(false, inReviewTask, 'u1', 'In Progress'), true);
    assert.equal(canTransitionTaskStatus(false, inReviewTask, 'u1', 'Done'), false);

    assert.equal(canTransitionTaskStatus(true, inReviewTask, 'mgr', 'Done'), true);
  });

  it('determines project management authority accurately', () => {
    const project = { managerId: 'pm1' };
    assert.equal(canManageProject('Owner', project, 'anyone'), true);
    assert.equal(canManageProject('Admin', project, 'anyone'), true);
    assert.equal(canManageProject('Member', project, 'pm1'), true);
    assert.equal(canManageProject('Member', project, 'u2'), false);
  });

  it('formats UTC dates and returns empty/null for missing dates', () => {
    assert.equal(formatTaskDate(null, 'UTC'), '');
    assert.equal(toDateKey(null, 'UTC'), null);
    assert.equal(toDateKey('2026-12-23T00:00:00.000Z', 'UTC'), '2026-12-23');
    assert.equal(toDateKey('2026-12-23T20:00:00.000Z', 'Asia/Kolkata'), '2026-12-24');
    assert.ok(formatTaskDate('2026-12-23T00:00:00.000Z', 'UTC').includes('2026'));
  });

  it('builds a 42-cell month calendar grid', () => {
    const grid = getMonthGrid(2026, 11);
    assert.equal(grid.length, 42);
    assert.ok(grid.some((c) => c.dateKey === '2026-12-23' && c.inCurrentMonth));
  });

  it('positions timeline tasks by actual dates and keeps missing-date tasks unscheduled', () => {
    const tasks = [
      {
        id: 't1',
        key: 'FD-1',
        title: 'Scheduled',
        startDate: '2026-12-20T00:00:00.000Z',
        dueDate: '2026-12-22T00:00:00.000Z',
      },
      {
        id: 't2',
        key: 'FD-2',
        title: 'No Dates',
        startDate: null,
        dueDate: null,
      },
    ];

    const layout = getTimelineLayout(tasks, '2026-12-19', 14, 'UTC');
    assert.equal(layout.days.length, 14);
    assert.equal(layout.scheduled.length, 1);
    assert.equal(layout.scheduled[0].inWindow, true);
    assert.equal(layout.scheduled[0].startCol, 1);
    assert.equal(layout.scheduled[0].spanCols, 3);
    assert.equal(layout.unscheduled.length, 1);
    assert.equal(layout.unscheduled[0].id, 't2');
  });

  it('filters tasks by search, status, and priority', () => {
    const tasks = [
      { id: '1', key: 'FD-1', title: 'Auth API', status: 'To Do', priority: 'High' },
      { id: '2', key: 'FD-2', title: 'UI Shell', status: 'Done', priority: 'Low' },
    ];
    assert.equal(filterAndSortTasks(tasks, { search: 'fd-1' }).length, 1);
    assert.equal(filterAndSortTasks(tasks, { status: 'Done' }).length, 1);
    assert.equal(filterAndSortTasks(tasks, { priority: 'High' }).length, 1);
  });
});
