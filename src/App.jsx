import React, { useState, useEffect } from 'react';
import { toLocalDateStr } from './utils/dates';
import { buildRecurringCompletion, parseRepeat } from './utils/recurrence';
import Navbar from './components/Navbar';
import DailyCockpitView from './components/DailyCockpitView';
import AgentQueueView from './components/AgentQueueView';
import ProjectBreakdownView from './components/ProjectBreakdownView';
import TaskTableView from './components/TaskTableView';
import QuickTaskModal from './components/QuickTaskModal';
import TaskPromotionModal from './components/TaskPromotionModal';
import TaskEditModal from './components/TaskEditModal';
import ProjectEditModal from './components/ProjectEditModal';
import AuthModal from './components/AuthModal';
import TodoistView from './components/todoist/TodoistView';
import { AlertCircle, RefreshCw, Plus } from 'lucide-react';
import {
  fetchAllTasksFromGitHub,
  commitFileToGitHub,
  updateInlineTaskInFile,
  updateInlineTaskPropertiesInFile
} from './services/githubClient';
import { serializeTaskToMarkdown } from './utils/vaultParserBrowser';

// Allowed values from the Task Management SOP and 2.maps/schema.json
const ASSIGNEES = ['cory', 'simone', 'agent'];
const PRIORITIES = ['low', 'medium', 'high'];
const normalizeAssignee = (value) => {
  const v = (value || '').toString().trim().toLowerCase();
  return ASSIGNEES.includes(v) ? v : 'cory';
};
const normalizePriority = (value) => {
  const v = (value || '').toString().trim().toLowerCase();
  return PRIORITIES.includes(v) ? v : 'medium';
};

export default function App() {
  const [activeTab, setActiveTab] = useState('cockpit');
  const [tasks, setTasks] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [fetchError, setFetchError] = useState(null);
  const [syncState, setSyncState] = useState({ status: 'synced', lastSync: null, error: null });

  // Authentication State
  const [authInfo, setAuthInfo] = useState(() => {
    const token = localStorage.getItem('vault_github_pat');
    const owner = localStorage.getItem('vault_github_owner') || 'corymacculloch-wq';
    const repo = localStorage.getItem('vault_github_repo') || 'Vault';
    return token ? { token, owner, repo } : null;
  });

  // Detect if running against local Express backend server (localhost or 127.0.0.1)
  const isLocalServer = typeof window !== 'undefined' && 
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  // Desktop Scaling Mode State
  const [isDesktopMode, setIsDesktopMode] = useState(() => {
    return localStorage.getItem('vault_desktop_mode') === 'true';
  });

  const handleToggleDesktopMode = () => {
    setIsDesktopMode((prev) => {
      const next = !prev;
      localStorage.setItem('vault_desktop_mode', String(next));
      return next;
    });
  };

  // UI Layout & Theme State
  const [uiLayout, setUiLayout] = useState(() => {
    return localStorage.getItem('vault_ui_layout') || 'cockpit';
  });

  const [uiTheme, setUiTheme] = useState(() => {
    return localStorage.getItem('vault_ui_theme') || 'todoist-dark';
  });

  const handleToggleUiLayout = () => {
    setUiLayout((prev) => {
      const next = prev === 'cockpit' ? 'todoist' : 'cockpit';
      localStorage.setItem('vault_ui_layout', next);
      return next;
    });
  };

  const handleChangeTheme = (themeName) => {
    setUiTheme(themeName);
    localStorage.setItem('vault_ui_theme', themeName);
  };

  // Global keyboard shortcut: Alt+U or Ctrl+Shift+U to toggle UI layout
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.altKey && e.key.toLowerCase() === 'u') || (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'u')) {
        e.preventDefault();
        handleToggleUiLayout();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const [isQuickTaskOpen, setIsQuickTaskOpen] = useState(false);
  const [quickTaskProject, setQuickTaskProject] = useState('General');
  const [promoteTaskItem, setPromoteTaskItem] = useState(null);
  const [editingTaskItem, setEditingTaskItem] = useState(null);
  const [editingProjectName, setEditingProjectName] = useState(null);

  const [notification, setNotification] = useState(null);
  const [undoHistory, setUndoHistory] = useState(() => {
    try {
      const saved = localStorage.getItem('vault_undo_history');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const showNotification = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3500);
  };

  const handleOpenQuickTaskWithProject = (projName) => {
    setQuickTaskProject(projName || 'General');
    setIsQuickTaskOpen(true);
  };

  // Fetch tasks from GitHub REST API (cloud fallback)
  const fetchTasksFromGitHub = async () => {
    if (!authInfo?.token) return;
    setIsLoading(true);
    setFetchError(null);
    try {
      const fetchedTasks = await fetchAllTasksFromGitHub(authInfo.token, authInfo.owner, authInfo.repo);
      setTasks(fetchedTasks);
      setIsLoading(false);
    } catch (err) {
      console.error('Error fetching tasks from GitHub:', err);
      setIsLoading(false);
      if (err.status === 401) {
        // Expired/revoked token: drop it so the sign-in screen appears instead of an empty board
        localStorage.removeItem('vault_github_pat');
        alert(err.message);
        setAuthInfo(null);
        return;
      }
      setFetchError(err.message || 'Failed to fetch vault tasks from GitHub.');
    }
  };

  // Setup data source: Local Express API + WebSocket OR GitHub REST API
  useEffect(() => {
    if (isLocalServer) {
      setIsLoading(true);
      fetch('/api/sync-status')
        .then((res) => res.json())
        .then((data) => {
          if (data && data.status) setSyncState(data);
        })
        .catch(() => {});

      fetch('/api/tasks?includeArchive=true')
        .then((res) => res.json())
        .then((data) => {
          if (data.success && data.tasks) {
            setTasks(data.tasks);
          }
        })
        .catch((err) => {
          console.error('Error fetching tasks from local server:', err);
          setFetchError(err.message);
        })
        .finally(() => setIsLoading(false));

      // Connect WebSocket for real-time live sync
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}`;
      const ws = new WebSocket(wsUrl);

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (payload.type === 'VAULT_UPDATED' && payload.tasks) {
            setTasks(payload.tasks);
          } else if (payload.type === 'SYNC_STATUS' && payload.syncState) {
            setSyncState(payload.syncState);
          }
        } catch (e) {
          console.error('WebSocket parse error:', e);
        }
      };

      return () => {
        ws.close();
      };
    } else if (authInfo?.token) {
      fetchTasksFromGitHub();
    }
  }, [authInfo, isLocalServer]);

  useEffect(() => {
    try {
      localStorage.setItem('vault_undo_history', JSON.stringify(undoHistory.slice(0, 30)));
    } catch (e) {
      console.error('Error saving undo history:', e);
    }
  }, [undoHistory]);

  const handleSignOut = () => {
    localStorage.removeItem('vault_github_pat');
    setAuthInfo(null);
    setTasks([]);
  };

  // After a commit, keep the task's file SHA, checklist line and frontmatter current,
  // so the next edit finds the right line and does not write back stale values.
  const applyCommitResult = (id, res, frontmatter = null) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const next = { ...t, sha: res.sha };
        if (res.rawLine !== undefined) next.rawLine = res.rawLine;
        if (res.lineIndex !== undefined) next.lineIndex = res.lineIndex;
        if (frontmatter) next.frontmatter = frontmatter;
        return next;
      })
    );
  };

  // Approve an agent task (SOP Protocol 4): keep it assigned to the agent and mark it doing
  const handleApproveAgentTask = async (id) => {
    if (isLocalServer) {
      setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, assignee: 'agent', status: 'doing' } : t)));
      try {
        const res = await fetch('/api/tasks/approve-agent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id })
        });
        if (!res.ok) throw new Error(res.statusText);
        showNotification('Approved for agent execution (Git sync queued)');
      } catch (err) {
        showNotification(`Error approving task: ${err.message}`);
      }
      return;
    }
    await handleUpdateTask(id, { assignee: 'agent', status: 'doing' });
  };

  // 1. Optimistic Status Change
  const handleUpdateStatus = async (id, newStatus, pushUndo = true) => {
    const existingTask = tasks.find((t) => t.id === id);
    if (!existingTask) return;

    const prevStatus = existingTask.status || 'todo';
    if (prevStatus === newStatus) return;

    // Recurring tasks: completing moves the due date forward instead (handled in handleUpdateTask)
    if (newStatus === 'done' && buildRecurringCompletion(existingTask)) {
      await handleUpdateTask(id, { status: 'done' }, pushUndo);
      return;
    }

    if (pushUndo) {
      const actionRecord = {
        id: `act-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        taskId: id,
        type: 'status',
        description: `Marked "${existingTask.title}" as ${newStatus}`,
        timestamp: Date.now(),
        project: existingTask.project,
        prevTask: { ...existingTask }
      };
      setUndoHistory((prev) => [actionRecord, ...prev].slice(0, 30));
    }

    // Optimistic UI Update (0ms)
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, status: newStatus } : t))
    );

    if (isLocalServer) {
      showNotification(`Updated status to "${newStatus}" (Git sync queued)`);
      try {
        await fetch('/api/tasks/update', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, updates: { status: newStatus } })
        });
      } catch (err) {
        showNotification(`Error updating status: ${err.message}`);
      }
      return;
    }

    showNotification(`Updated status to "${newStatus}" (committing to GitHub...)`);

    let frontmatterWritten = null;
    try {
      let res;
      if (existingTask.isInline) {
        res = await updateInlineTaskInFile(
          authInfo.token,
          authInfo.owner,
          authInfo.repo,
          existingTask.filePath,
          existingTask.lineIndex,
          existingTask.rawLine,
          newStatus
        );
      } else {
        const updatedFrontmatter = {
          ...existingTask.frontmatter,
          status: newStatus,
          updated: toLocalDateStr()
        };
        frontmatterWritten = updatedFrontmatter;

        const markdownContent = serializeTaskToMarkdown(updatedFrontmatter, existingTask.content || '');
        const commitMsg = `Update task status "${existingTask.title}" to ${newStatus}`;

        res = await commitFileToGitHub(
          authInfo.token,
          authInfo.owner,
          authInfo.repo,
          existingTask.filePath,
          existingTask.sha,
          markdownContent,
          commitMsg
        );
      }

      applyCommitResult(id, res, frontmatterWritten);

      showNotification(`Committed: "${existingTask.title}" marked as ${newStatus}`);
    } catch (err) {
      console.error('GitHub Commit Error:', err);
      // Revert optimistic update on failure
      setTasks((prev) =>
        prev.map((t) => (t.id === id ? { ...t, status: prevStatus } : t))
      );
      showNotification(`Error committing update to GitHub: ${err.message}`);
    }
  };

  // 2. Optimistic Task Details Edit
  const handleUpdateTask = async (id, incomingUpdates, pushUndo = true) => {
    const existingTask = tasks.find((t) => t.id === id);
    if (!existingTask) return;

    // Completing a recurring task moves it to its next occurrence instead of closing it
    let updates = incomingUpdates;
    const recurrence =
      incomingUpdates.status === 'done' && existingTask.status !== 'done'
        ? buildRecurringCompletion({ ...existingTask, ...incomingUpdates })
        : null;
    if (recurrence) updates = { ...incomingUpdates, ...recurrence };
    const recurringNote = recurrence
      ? `Completed "${existingTask.title}"; next due ${recurrence.due}`
      : null;

    if (pushUndo) {
      const changes = [];
      if (recurrence) changes.push(`completed (repeats, next due ${recurrence.due})`);
      if (!recurrence && updates.status && updates.status !== existingTask.status) changes.push(`status to ${updates.status}`);
      if (!recurrence && updates.due !== undefined && updates.due !== existingTask.due) changes.push(updates.due ? `due date to ${updates.due}` : 'cleared due date');
      if (updates.priority && updates.priority !== existingTask.priority) changes.push(`priority to ${updates.priority}`);
      if (updates.title && updates.title !== existingTask.title) changes.push(`title to "${updates.title}"`);
      const desc = changes.length > 0
        ? `Changed ${changes.join(', ')} on "${existingTask.title}"`
        : `Updated properties on "${updates.title || existingTask.title}"`;

      const actionRecord = {
        id: `act-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        taskId: id,
        type: updates.due !== undefined ? 'schedule' : 'edit',
        description: desc,
        timestamp: Date.now(),
        project: updates.project || existingTask.project,
        prevTask: { ...existingTask }
      };
      setUndoHistory((prev) => [actionRecord, ...prev].slice(0, 30));
    }

    // Optimistic UI Update
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...updates } : t))
    );

    if (isLocalServer) {
      showNotification(
        recurringNote
          ? `${recurringNote} (Git sync queued)`
          : `Updated properties for "${updates.title || existingTask.title}" (Git sync queued)`
      );
      try {
        await fetch('/api/tasks/update', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, updates })
        });
      } catch (err) {
        showNotification(`Error updating task: ${err.message}`);
      }
      return;
    }

    showNotification(`Updating properties for "${updates.title || existingTask.title}"...`);

    let frontmatterWritten = null;
    try {
      let res;
      if (existingTask.isInline) {
        res = await updateInlineTaskPropertiesInFile(
          authInfo.token,
          authInfo.owner,
          authInfo.repo,
          existingTask.filePath,
          existingTask.lineIndex,
          existingTask.rawLine,
          updates
        );
      } else {
        const updatedFrontmatter = {
          ...existingTask.frontmatter,
          status: updates.status || existingTask.status,
          title: updates.title || existingTask.title,
          priority: updates.priority || existingTask.priority,
          assignee: updates.assignee || existingTask.assignee,
          due: updates.due !== undefined ? updates.due : existingTask.due,
          // undefined drops the key when the repeat rule is cleared
          repeat: (updates.repeat !== undefined ? updates.repeat : existingTask.repeat) || undefined,
          project: updates.project || existingTask.project,
          updated: toLocalDateStr()
        };
        frontmatterWritten = updatedFrontmatter;

        const markdownContent = serializeTaskToMarkdown(updatedFrontmatter, updates.content || existingTask.content || '');
        const commitMsg = `Update task properties "${updates.title || existingTask.title}"`;

        res = await commitFileToGitHub(
          authInfo.token,
          authInfo.owner,
          authInfo.repo,
          existingTask.filePath,
          existingTask.sha,
          markdownContent,
          commitMsg
        );
      }

      applyCommitResult(id, res, frontmatterWritten);

      showNotification(
        recurringNote ? `${recurringNote} (committed)` : `Committed properties for "${updates.title || existingTask.title}"`
      );
    } catch (err) {
      console.error('GitHub Commit Error:', err);
      // Revert optimistic update on failure
      setTasks((prev) => prev.map((t) => (t.id === id ? existingTask : t)));
      showNotification(`Error committing task edit: ${err.message}`);
    }
  };

  // 3. Selective Undo by Action ID
  const handleUndoSpecific = async (actionId) => {
    const action = undoHistory.find((a) => a.id === actionId);
    if (!action) return;

    setUndoHistory((prev) => prev.filter((a) => a.id !== actionId));

    if (action.prevTask) {
      const { id, status, priority, assignee, due, title, content, project, repeat } = action.prevTask;
      await handleUpdateTask(id, { status, priority, assignee, due, title, content, project, repeat: repeat || null }, false);
      showNotification(`Reverted: "${action.prevTask.title}" restored`);
    }
  };

  // 4. Undo Most Recent Action
  const handleUndoLatest = async () => {
    if (undoHistory.length === 0) {
      showNotification('No actions in history to undo.');
      return;
    }
    await handleUndoSpecific(undoHistory[0].id);
  };

  // 5. Clear Entire Undo History
  const handleClearUndoHistory = () => {
    setUndoHistory([]);
    localStorage.removeItem('vault_undo_history');
    showNotification('Undo history cleared.');
  };

  // Global Ctrl+Z / Cmd+Z Undo Listener
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
        e.preventDefault();
        handleUndoLatest();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undoHistory]);

  // 3. Create New Task
  const handleCreateTask = async (newTaskData) => {
    const projectName = newTaskData.project || 'General';
    const assignee = normalizeAssignee(newTaskData.assignee);
    const priority = normalizePriority(newTaskData.priority);
    const taskSlug = (newTaskData.title || 'new-task')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    // Name the file task-<slug>.md as the SOP does, adding -2, -3... only if that name is taken
    const takenPaths = new Set(tasks.map((t) => t.filePath));
    let filename = `task-${taskSlug}.md`;
    for (let n = 2; takenPaths.has(`1.active_projects/${projectName}/${filename}`); n++) {
      filename = `task-${taskSlug}-${n}.md`;
    }
    const filePath = `1.active_projects/${projectName}/${filename}`;
    const nowIso = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    const projectTag = projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

    // Mandatory OKF fields first, then the SOP's custom task fields (Task Management SOP, schema 1)
    const frontmatter = {
      type: 'Task',
      title: newTaskData.title,
      description: newTaskData.description?.trim().split(/\r?\n/)[0] || newTaskData.title,
      resource: newTaskData.email_ref || 'NA',
      tags: ['task', projectTag],
      timestamp: `${toLocalDateStr()}T00:00:00Z`,
      processed_at: nowIso,
      sha256: 'NA',
      status: newTaskData.status || 'todo',
      project: projectName,
      parent_plan: 'project.md',
      priority,
      assignee,
      ...(newTaskData.due ? { due: newTaskData.due } : {}),
      ...(newTaskData.repeat && parseRepeat(newTaskData.repeat) ? { repeat: newTaskData.repeat.trim() } : {}),
      ...(newTaskData.email_ref ? { email_ref: newTaskData.email_ref } : {}),
      ...(newTaskData.email_sender ? { email_sender: newTaskData.email_sender } : {})
    };

    if (isLocalServer) {
      showNotification(`Creating task "${newTaskData.title}"...`);
      try {
        const res = await fetch('/api/tasks/create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: newTaskData.title,
            description: newTaskData.description,
            project: projectName,
            priority,
            due: newTaskData.due || null,
            repeat: newTaskData.repeat || null,
            assignee,
            isAtomic: newTaskData.isAtomic !== undefined ? newTaskData.isAtomic : true,
            email_ref: newTaskData.email_ref || null,
            email_sender: newTaskData.email_sender || null
          })
        });
        if (res.ok) {
          showNotification(`Created task "${newTaskData.title}" (Git sync queued)`);
        }
      } catch (err) {
        showNotification(`Error creating task: ${err.message}`);
      }
      return;
    }

    const markdownContent = serializeTaskToMarkdown(frontmatter, newTaskData.description || '* Task created via Vault Task Cockpit.');

    showNotification(`Creating new task "${newTaskData.title}" on GitHub...`);

    try {
      const res = await commitFileToGitHub(
        authInfo.token,
        authInfo.owner,
        authInfo.repo,
        filePath,
        null,
        markdownContent,
        `Create task "${newTaskData.title}" in project ${projectName}`
      );

      const createdTask = {
        id: filename.replace('.md', ''),
        frontmatter,
        isInline: false,
        filePath,
        sha: res.sha,
        ...frontmatter,
        content: newTaskData.description || ''
      };

      setTasks((prev) => [createdTask, ...prev]);
      showNotification(`Committed new task: "${newTaskData.title}"`);
    } catch (err) {
      console.error('GitHub Create Task Error:', err);
      showNotification(`Error creating task on GitHub: ${err.message}`);
    }
  };

  const handleRetrySync = async () => {
    if (!isLocalServer) return;
    setSyncState((prev) => ({ ...prev, status: 'syncing' }));
    try {
      const res = await fetch('/api/sync-vault/retry', { method: 'POST' });
      const data = await res.json();
      if (data.syncState) {
        setSyncState(data.syncState);
        if (data.syncState.status === 'error') {
          showNotification(`Sync retry failed: ${data.syncState.error}`);
        } else {
          showNotification('Vault successfully pushed to Git!');
        }
      }
    } catch (err) {
      setSyncState((prev) => ({ ...prev, status: 'error', error: err.message }));
      showNotification(`Sync retry failed: ${err.message}`);
    }
  };

  // Render Auth Modal if not running locally and not authenticated with GitHub
  if (!isLocalServer && !authInfo) {
    return <AuthModal onAuthenticate={setAuthInfo} />;
  }

  // Compute unique active project names from tasks for dropdown selectors
  const existingProjects = Array.from(
    new Set(tasks.map((t) => t.project || 'General'))
  );
  if (!existingProjects.includes('General')) existingProjects.unshift('General');

  return (
    <div
      className={
        uiLayout === 'todoist'
          ? `h-screen flex flex-col font-sans antialiased overflow-hidden w-full ${
              uiTheme === 'todoist-light'
                ? 'bg-white text-gray-900 selection:bg-red-200'
                : uiTheme === 'vault-dark'
                ? 'bg-slate-950 text-slate-100 selection:bg-indigo-500'
                : 'bg-[#1f1f1f] text-[#dedede] selection:bg-[#dc4c3e]/30'
            }`
          : `min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans antialiased selection:bg-indigo-500 selection:text-white w-full ${
              isDesktopMode ? 'overflow-x-auto' : 'overflow-x-hidden max-w-full'
            }`
      }
    >
      {uiLayout === 'todoist' && (isLoading || fetchError) && (
        <div
          className={`px-4 py-2 text-sm flex items-center justify-between gap-3 ${
            fetchError ? 'bg-rose-600/20 text-rose-200' : 'bg-indigo-500/10 text-indigo-300'
          }`}
        >
          <span className="flex items-center gap-2">
            {fetchError ? <AlertCircle className="w-4 h-4" /> : <RefreshCw className="w-4 h-4 animate-spin" />}
            {fetchError || 'Fetching vault tasks…'}
          </span>
          {fetchError && !isLocalServer && (
            <button
              onClick={fetchTasksFromGitHub}
              className="px-3 py-1 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-semibold"
            >
              Retry
            </button>
          )}
        </div>
      )}
      {uiLayout === 'todoist' ? (
        <TodoistView
          tasks={tasks}
          onUpdateStatus={handleUpdateStatus}
          onUpdateTask={handleUpdateTask}
          onCreateTask={handleCreateTask}
          onEditTask={setEditingTaskItem}
          onOpenQuickTask={() => handleOpenQuickTaskWithProject('General')}
          onToggleUiMode={handleToggleUiLayout}
          theme={uiTheme}
          onChangeTheme={handleChangeTheme}
          syncState={syncState}
        />
      ) : (
        <>
          <Navbar
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            onOpenQuickTask={() => handleOpenQuickTaskWithProject('General')}
            isWsConnected={!isLoading}
            taskCount={tasks.length}
            undoHistory={undoHistory}
            onUndoSpecific={handleUndoSpecific}
            onUndoLatest={handleUndoLatest}
            onClearUndoHistory={handleClearUndoHistory}
            onSignOut={handleSignOut}
            authInfo={authInfo}
            isDesktopMode={isDesktopMode}
            onToggleDesktopMode={handleToggleDesktopMode}
            syncState={syncState}
            onRetrySync={handleRetrySync}
            uiLayout={uiLayout}
            onToggleUiLayout={handleToggleUiLayout}
          />

          {/* Main View Area */}
          <main
            className={
              isDesktopMode
                ? 'flex-1 min-w-[1280px] w-full mx-auto p-6 flex flex-col overflow-x-auto'
                : 'flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 flex flex-col'
            }
          >
            {/* Loading Bar */}
            {isLoading && (
              <div className="mb-4 p-3 bg-indigo-500/10 border border-indigo-500/20 rounded-xl flex items-center justify-between text-indigo-300 text-sm animate-pulse">
                <div className="flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>
                    {isLocalServer
                      ? 'Fetching tasks from local vault...'
                      : `Fetching vault tasks from GitHub (${authInfo?.owner || ''}/${authInfo?.repo || ''})...`}
                  </span>
                </div>
              </div>
            )}

            {/* Fetch Error Banner */}
            {fetchError && (
              <div className="mb-4 p-4 bg-rose-500/10 border border-rose-500/30 rounded-xl flex items-center justify-between text-rose-200 text-sm">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
                  <span>{fetchError}</span>
                </div>
                <button
                  onClick={fetchTasksFromGitHub}
                  className="px-3 py-1 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-semibold"
                >
                  Retry
                </button>
              </div>
            )}

            {activeTab === 'cockpit' && (
              <DailyCockpitView
                tasks={tasks}
                onUpdateStatus={handleUpdateStatus}
                onUpdateTask={handleUpdateTask}
                onEditTask={setEditingTaskItem}
                onPromoteTask={setPromoteTaskItem}
              />
            )}

            {activeTab === 'projects' && (
              <ProjectBreakdownView
                tasks={tasks}
                onUpdateStatus={handleUpdateStatus}
                onEditTask={setEditingTaskItem}
                onOpenQuickTaskWithProject={handleOpenQuickTaskWithProject}
                onOpenProjectEdit={setEditingProjectName}
              />
            )}

            {activeTab === 'agent' && (
              <AgentQueueView
                tasks={tasks}
                onApproveAgent={handleApproveAgentTask}
                onEditTask={setEditingTaskItem}
              />
            )}

            {activeTab === 'table' && (
              <TaskTableView
                tasks={tasks}
                onUpdateStatus={handleUpdateStatus}
                onEditTask={setEditingTaskItem}
              />
            )}
          </main>
        </>
      )}

      {/* Notification Toast */}
      {notification && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 bg-slate-900 border border-indigo-500/40 text-slate-100 rounded-xl shadow-2xl flex items-center gap-3 text-sm animate-bounce">
          <div className="w-2 h-2 rounded-full bg-indigo-400 animate-ping" />
          <span>{notification}</span>
        </div>
      )}

      {/* Mobile Floating Action Button (FAB) */}
      <button
        onClick={() => handleOpenQuickTaskWithProject('General')}
        title="Quick Task (+): Open task creation modal"
        className="sm:hidden fixed bottom-6 right-6 z-40 w-12 h-12 rounded-full bg-[#8ab4f8] text-[#0f172a] shadow-2xl flex items-center justify-center font-bold active:scale-95 transition-all border border-white/20"
      >
        <Plus className="w-6 h-6 stroke-[3]" />
      </button>

      {/* Modals */}
      {isQuickTaskOpen && (
        <QuickTaskModal
          isOpen={isQuickTaskOpen}
          onClose={() => setIsQuickTaskOpen(false)}
          onCreateTask={handleCreateTask}
          initialProject={quickTaskProject}
          existingProjects={existingProjects}
        />
      )}

      {editingTaskItem && (
        <TaskEditModal
          task={editingTaskItem}
          isOpen={!!editingTaskItem}
          onClose={() => setEditingTaskItem(null)}
          onSave={(updates) => handleUpdateTask(editingTaskItem.id, updates)}
          existingProjects={existingProjects}
        />
      )}
    </div>
  );
}
