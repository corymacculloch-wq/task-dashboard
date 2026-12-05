import React, { useState } from 'react';
import { toLocalDateStr } from '../../utils/dates';
import {
  Inbox,
  Calendar,
  CalendarDays,
  Bot,
  Mail,
  FolderKanban,
  ChevronDown,
  ChevronRight,
  Plus,
  LayoutDashboard,
  Search,
  CheckCircle2,
  RefreshCw,
  Sun,
  Moon,
  Sparkles,
  SlidersHorizontal
} from 'lucide-react';

export default function TodoistSidebar({
  activeView,
  setActiveView,
  selectedProject,
  setSelectedProject,
  tasks = [],
  projects = [],
  onOpenQuickTask,
  onToggleUiMode,
  theme = 'todoist-dark',
  onChangeTheme,
  isOpen = true,
  onToggleOpen,
  syncState = {}
}) {
  const [isProjectsCollapsed, setIsProjectsCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const todayStr = toLocalDateStr();

  // Compute counts
  const pendingTasks = tasks.filter((t) => t.status !== 'done' && t.status !== 'archived');
  
  const inboxCount = pendingTasks.filter(
    (t) => !t.project || t.project === 'General'
  ).length;

  const todayCount = pendingTasks.filter(
    (t) => t.due && t.due <= todayStr
  ).length;

  const upcomingCount = pendingTasks.filter(
    (t) => t.due && t.due > todayStr
  ).length;

  const agentCount = pendingTasks.filter(
    (t) => t.assignee === 'agent'
  ).length;

  const gmailCount = pendingTasks.filter(
    (t) => !!t.email_ref
  ).length;

  // Project task counts
  const projectCounts = {};
  pendingTasks.forEach((t) => {
    const p = t.project || 'General';
    projectCounts[p] = (projectCounts[p] || 0) + 1;
  });

  const isLight = theme === 'todoist-light';

  // Project dot colors generator
  const getProjectDotColor = (index) => {
    const colors = [
      '#dc4c3e', // red
      '#eb8909', // orange
      '#246fe0', // blue
      '#058527', // green
      '#af38eb', // purple
      '#e05080', // magenta
      '#0192a3'  // teal
    ];
    return colors[index % colors.length];
  };

  return (
    <aside
      className={`h-full flex flex-col shrink-0 transition-all duration-300 z-20 ${
        isOpen ? 'w-64' : 'w-0 -translate-x-full md:translate-x-0 md:w-16'
      } ${
        isLight
          ? 'bg-[#fafafa] border-r border-gray-200 text-gray-700'
          : 'bg-[#282828] border-r border-[#363636] text-[#dedede]'
      }`}
    >
      {/* Top Sidebar Header */}
      <div className="p-3 flex items-center justify-between border-b border-gray-500/10">
        <div className="flex items-center gap-2 overflow-hidden">
          <div className="w-7 h-7 rounded-lg bg-[#dc4c3e] flex items-center justify-center text-white font-bold text-sm shadow-sm shrink-0">
            ✓
          </div>
          {isOpen && (
            <span className="font-semibold text-sm tracking-tight truncate">
              Vault Tasks
            </span>
          )}
        </div>

        {/* UI Switcher Toggle Button */}
        <button
          onClick={onToggleUiMode}
          title="Switch to Cockpit UI"
          className={`px-2 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors border ${
            isLight
              ? 'bg-white hover:bg-gray-100 text-gray-700 border-gray-300'
              : 'bg-[#333333] hover:bg-[#3d3d3d] text-gray-200 border-[#444444]'
          }`}
        >
          <LayoutDashboard className="w-3.5 h-3.5 text-indigo-400" />
          {isOpen && <span>Cockpit</span>}
        </button>
      </div>

      {/* Quick Add Task Button */}
      <div className="p-3">
        <button
          onClick={onOpenQuickTask}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-[#dc4c3e] hover:bg-[#c53727] text-white text-xs font-semibold shadow-sm transition-all"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          {isOpen && <span>Add task</span>}
        </button>
      </div>

      {/* Main Views Navigation List */}
      <div className="flex-1 overflow-y-auto px-2 space-y-0.5 text-xs">
        {/* Inbox */}
        <button
          onClick={() => {
            setActiveView('inbox');
            setSelectedProject(null);
          }}
          className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg transition-colors font-normal ${
            activeView === 'inbox' && !selectedProject
              ? isLight
                ? 'bg-gray-200/70 text-gray-900 font-semibold'
                : 'bg-[#363636] text-white font-semibold'
              : isLight
              ? 'hover:bg-gray-200/50 text-gray-700'
              : 'hover:bg-[#333333] text-gray-300'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Inbox className="w-4 h-4 text-blue-400" />
            {isOpen && <span>Inbox</span>}
          </div>
          {isOpen && inboxCount > 0 && (
            <span className="text-[11px] opacity-70">{inboxCount}</span>
          )}
        </button>

        {/* Today */}
        <button
          onClick={() => {
            setActiveView('today');
            setSelectedProject(null);
          }}
          className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg transition-colors font-normal ${
            activeView === 'today' && !selectedProject
              ? isLight
                ? 'bg-gray-200/70 text-gray-900 font-semibold'
                : 'bg-[#363636] text-white font-semibold'
              : isLight
              ? 'hover:bg-gray-200/50 text-gray-700'
              : 'hover:bg-[#333333] text-gray-300'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Calendar className="w-4 h-4 text-emerald-400" />
            {isOpen && <span>Today</span>}
          </div>
          {isOpen && todayCount > 0 && (
            <span className="text-[11px] font-semibold text-[#dc4c3e]">{todayCount}</span>
          )}
        </button>

        {/* Upcoming */}
        <button
          onClick={() => {
            setActiveView('upcoming');
            setSelectedProject(null);
          }}
          className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg transition-colors font-normal ${
            activeView === 'upcoming' && !selectedProject
              ? isLight
                ? 'bg-gray-200/70 text-gray-900 font-semibold'
                : 'bg-[#363636] text-white font-semibold'
              : isLight
              ? 'hover:bg-gray-200/50 text-gray-700'
              : 'hover:bg-[#333333] text-gray-300'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <CalendarDays className="w-4 h-4 text-purple-400" />
            {isOpen && <span>Upcoming</span>}
          </div>
          {isOpen && upcomingCount > 0 && (
            <span className="text-[11px] opacity-70">{upcomingCount}</span>
          )}
        </button>

        {/* Agent Queue */}
        <button
          onClick={() => {
            setActiveView('agent');
            setSelectedProject(null);
          }}
          className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg transition-colors font-normal ${
            activeView === 'agent' && !selectedProject
              ? isLight
                ? 'bg-gray-200/70 text-gray-900 font-semibold'
                : 'bg-[#363636] text-white font-semibold'
              : isLight
              ? 'hover:bg-gray-200/50 text-gray-700'
              : 'hover:bg-[#333333] text-gray-300'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Bot className="w-4 h-4 text-amber-400" />
            {isOpen && <span>Agent Queue</span>}
          </div>
          {isOpen && agentCount > 0 && (
            <span className="text-[11px] px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-300 font-semibold">
              {agentCount}
            </span>
          )}
        </button>

        {/* Gmail Tasks */}
        <button
          onClick={() => {
            setActiveView('gmail');
            setSelectedProject(null);
          }}
          className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg transition-colors font-normal ${
            activeView === 'gmail' && !selectedProject
              ? isLight
                ? 'bg-gray-200/70 text-gray-900 font-semibold'
                : 'bg-[#363636] text-white font-semibold'
              : isLight
              ? 'hover:bg-gray-200/50 text-gray-700'
              : 'hover:bg-[#333333] text-gray-300'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Mail className="w-4 h-4 text-sky-400" />
            {isOpen && <span>Gmail Tasks</span>}
          </div>
          {isOpen && gmailCount > 0 && (
            <span className="text-[11px] opacity-70">{gmailCount}</span>
          )}
        </button>

        {/* Projects Accordion */}
        <div className="pt-4">
          <div
            onClick={() => setIsProjectsCollapsed(!isProjectsCollapsed)}
            className="flex items-center justify-between px-2.5 py-1.5 text-xs font-semibold cursor-pointer text-gray-400 hover:text-gray-200 select-none"
          >
            <div className="flex items-center gap-1.5">
              {isProjectsCollapsed ? (
                <ChevronRight className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
              {isOpen && <span>Projects</span>}
            </div>
          </div>

          {!isProjectsCollapsed && (
            <div className="space-y-0.5 mt-1 pl-2">
              {projects.map((proj, idx) => {
                const count = projectCounts[proj] || 0;
                const isSelected = selectedProject === proj;
                return (
                  <button
                    key={proj}
                    onClick={() => {
                      setSelectedProject(proj);
                      setActiveView('project');
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-colors text-xs font-normal ${
                      isSelected
                        ? isLight
                          ? 'bg-gray-200/70 text-gray-900 font-semibold'
                          : 'bg-[#363636] text-white font-semibold'
                        : isLight
                        ? 'hover:bg-gray-200/50 text-gray-700'
                        : 'hover:bg-[#333333] text-gray-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: getProjectDotColor(idx) }}
                      />
                      {isOpen && <span className="truncate">{proj}</span>}
                    </div>
                    {isOpen && count > 0 && (
                      <span className="text-[11px] opacity-60 ml-2">{count}</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Sidebar Bottom Footer: Theme Switcher + Sync Info */}
      <div className="p-3 border-t border-gray-500/10 space-y-2 text-xs">
        {/* Theme Picker */}
        {isOpen && (
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] opacity-60 font-medium">Theme:</span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => onChangeTheme('todoist-dark')}
                title="Todoist Dark"
                className={`p-1 rounded ${
                  theme === 'todoist-dark'
                    ? 'bg-[#dc4c3e] text-white'
                    : 'hover:bg-gray-500/20 text-gray-400'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => onChangeTheme('todoist-light')}
                title="Todoist Light"
                className={`p-1 rounded ${
                  theme === 'todoist-light'
                    ? 'bg-[#dc4c3e] text-white'
                    : 'hover:bg-gray-500/20 text-gray-400'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => onChangeTheme('vault-dark')}
                title="Vault Slate Dark"
                className={`p-1 rounded ${
                  theme === 'vault-dark'
                    ? 'bg-indigo-600 text-white'
                    : 'hover:bg-gray-500/20 text-gray-400'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Git Sync Status */}
        {isOpen && (
          <div className="flex items-center justify-between text-[11px] opacity-60 px-1 pt-1">
            <div className="flex items-center gap-1.5">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  syncState?.status === 'syncing'
                    ? 'bg-amber-400 animate-pulse'
                    : syncState?.status === 'error'
                    ? 'bg-rose-500'
                    : 'bg-emerald-400'
                }`}
              />
              <span className="capitalize">{syncState?.status || 'Synced'}</span>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
