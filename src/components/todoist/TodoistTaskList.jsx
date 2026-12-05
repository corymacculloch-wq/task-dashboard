import React, { useState } from 'react';
import { toLocalDateStr } from '../../utils/dates';
import {
  Calendar,
  AlertCircle,
  CheckCircle2,
  SlidersHorizontal,
  Search,
  Eye,
  EyeOff,
  Plus
} from 'lucide-react';
import TodoistTaskItem from './TodoistTaskItem';
import TodoistInlineComposer from './TodoistInlineComposer';

export default function TodoistTaskList({
  activeView,
  selectedProject,
  tasks = [],
  projects = [],
  onUpdateStatus,
  onUpdateTask,
  onCreateTask,
  onEditTask,
  theme = 'todoist-dark'
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('due'); // 'due' | 'priority' | 'title'
  const [showCompleted, setShowCompleted] = useState(false);

  const todayStr = toLocalDateStr();
  const isLight = theme === 'todoist-light';

  // Compute view title and subtitle
  let viewTitle = 'Today';
  let viewSubtitle = new Date().toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  });

  if (selectedProject) {
    viewTitle = selectedProject;
    viewSubtitle = 'Project';
  } else if (activeView === 'inbox') {
    viewTitle = 'Inbox';
    viewSubtitle = 'General workspace';
  } else if (activeView === 'upcoming') {
    viewTitle = 'Upcoming';
    viewSubtitle = 'Next 7 days schedule';
  } else if (activeView === 'agent') {
    viewTitle = 'Agent Queue';
    viewSubtitle = 'Human-in-the-loop task review';
  } else if (activeView === 'gmail') {
    viewTitle = 'Gmail Tasks';
    viewSubtitle = 'Triage email correspondence';
  }

  // Filter tasks for current view
  const filteredTasks = tasks.filter((t) => {
    if (t.status === 'archived') return false;

    // View filter
    if (selectedProject) {
      if ((t.project || 'General') !== selectedProject) return false;
    } else if (activeView === 'inbox') {
      if (t.project && t.project !== 'General') return false;
    } else if (activeView === 'today') {
      // Due today or overdue
      if (!t.due || t.due > todayStr) return false;
    } else if (activeView === 'upcoming') {
      // Due after today
      if (!t.due || t.due <= todayStr) return false;
    } else if (activeView === 'agent') {
      if (t.assignee !== 'agent') return false;
    } else if (activeView === 'gmail') {
      if (!t.email_ref) return false;
    }

    // Search term filter
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const matchTitle = (t.title || '').toLowerCase().includes(q);
      const matchProj = (t.project || '').toLowerCase().includes(q);
      const matchDesc = (t.content || '').toLowerCase().includes(q);
      if (!matchTitle && !matchProj && !matchDesc) return false;
    }

    return true;
  });

  // Separate active vs completed
  const activeTasks = filteredTasks.filter((t) => t.status !== 'done');
  const completedTasks = filteredTasks.filter((t) => t.status === 'done');

  // Sort function
  const sortComparator = (a, b) => {
    if (sortBy === 'priority') {
      const pOrder = { high: 1, medium: 2, low: 3, normal: 4 };
      const pA = pOrder[a.priority] || 4;
      const pB = pOrder[b.priority] || 4;
      if (pA !== pB) return pA - pB;
    }
    if (sortBy === 'title') {
      return (a.title || '').localeCompare(b.title || '');
    }
    // Default by due date
    if (!a.due && !b.due) return 0;
    if (!a.due) return 1;
    if (!b.due) return -1;
    return a.due.localeCompare(b.due);
  };

  activeTasks.sort(sortComparator);

  // Grouping for 'today' view: Overdue vs Today
  const overdueTasks = activeTasks.filter((t) => t.due && t.due < todayStr);
  const todayTasks = activeTasks.filter((t) => !t.due || t.due === todayStr);

  // Default project for inline composer
  const defaultComposerProject = selectedProject || (activeView === 'inbox' ? 'General' : 'General');
  const defaultComposerDue = activeView === 'today' ? todayStr : '';

  return (
    <div className="flex-1 flex flex-col h-full max-w-4xl mx-auto w-full px-4 sm:px-8 py-6 overflow-y-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-gray-500/10">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              {viewTitle}
            </h1>
            <span
              className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                isLight ? 'bg-gray-100 text-gray-600' : 'bg-[#333333] text-gray-300'
              }`}
            >
              {activeTasks.length}
            </span>
          </div>
          <p className="text-xs text-gray-400 mt-0.5">{viewSubtitle}</p>
        </div>

        {/* View Controls: Search, Sort, Completed Toggle */}
        <div className="flex items-center gap-2">
          {/* Quick Search */}
          <div
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs ${
              isLight
                ? 'bg-white border-gray-200 text-gray-700'
                : 'bg-[#282828] border-[#383838] text-gray-200'
            }`}
          >
            <Search className="w-3.5 h-3.5 text-gray-400" />
            <input
              type="text"
              placeholder="Search tasks..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="bg-transparent outline-none text-xs w-24 sm:w-36 placeholder:text-gray-500"
            />
          </div>

          {/* Sort Selector */}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className={`px-2 py-1 rounded-lg border text-xs outline-none cursor-pointer ${
              isLight
                ? 'bg-white border-gray-200 text-gray-700'
                : 'bg-[#282828] border-[#383838] text-gray-200'
            }`}
          >
            <option value="due">Sort: Date</option>
            <option value="priority">Sort: Priority</option>
            <option value="title">Sort: Name</option>
          </select>

          {/* Show/Hide Completed */}
          <button
            onClick={() => setShowCompleted(!showCompleted)}
            title={showCompleted ? 'Hide completed' : 'Show completed'}
            className={`p-1.5 rounded-lg border transition-colors ${
              showCompleted
                ? 'bg-[#dc4c3e]/15 border-[#dc4c3e]/40 text-[#dc4c3e]'
                : isLight
                ? 'bg-white border-gray-200 text-gray-500 hover:text-gray-700'
                : 'bg-[#282828] border-[#383838] text-gray-400 hover:text-gray-200'
            }`}
          >
            {showCompleted ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Task List Workspace */}
      <div className="space-y-4">
        {/* If in Today view and Overdue tasks exist, render Overdue section first */}
        {activeView === 'today' && overdueTasks.length > 0 && (
          <div className="space-y-1">
            <div className="flex items-center justify-between pb-1 border-b border-red-500/20 text-xs font-semibold text-red-400">
              <span className="flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-red-500" />
                Overdue
              </span>
              <span className="text-[11px] font-normal">{overdueTasks.length} tasks</span>
            </div>
            {overdueTasks.map((task) => (
              <TodoistTaskItem
                key={task.id}
                task={task}
                onUpdateStatus={onUpdateStatus}
                onUpdateTask={onUpdateTask}
                onEditTask={onEditTask}
                theme={theme}
              />
            ))}
          </div>
        )}

        {/* Main Active Tasks Section */}
        <div className="space-y-1">
          {activeView === 'today' && overdueTasks.length > 0 && (
            <div className="flex items-center justify-between pb-1 border-b border-gray-500/10 text-xs font-semibold text-gray-400 pt-2">
              <span>Today</span>
              <span className="text-[11px] font-normal">{todayTasks.length} tasks</span>
            </div>
          )}

          {(activeView === 'today' ? todayTasks : activeTasks).map((task) => (
            <TodoistTaskItem
              key={task.id}
              task={task}
              onUpdateStatus={onUpdateStatus}
              onUpdateTask={onUpdateTask}
              onEditTask={onEditTask}
              theme={theme}
            />
          ))}

          {/* Empty State */}
          {activeTasks.length === 0 && (
            <div className="py-12 text-center text-xs text-gray-500 space-y-2">
              <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-500/50" />
              <p className="font-medium">All clear! No pending tasks in this view.</p>
            </div>
          )}
        </div>

        {/* Inline Task Composer (+ Add task) */}
        <div className="pt-2">
          <TodoistInlineComposer
            onCreateTask={onCreateTask}
            defaultProject={defaultComposerProject}
            existingProjects={projects}
            defaultDue={defaultComposerDue}
            theme={theme}
          />
        </div>

        {/* Completed Tasks Accordion */}
        {showCompleted && completedTasks.length > 0 && (
          <div className="pt-6 border-t border-gray-500/10 space-y-1">
            <div className="flex items-center justify-between pb-1 text-xs font-medium text-gray-500">
              <span>Completed ({completedTasks.length})</span>
            </div>
            {completedTasks.map((task) => (
              <TodoistTaskItem
                key={task.id}
                task={task}
                onUpdateStatus={onUpdateStatus}
                onUpdateTask={onUpdateTask}
                onEditTask={onEditTask}
                theme={theme}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
