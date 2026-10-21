import React, { useState } from 'react';
import { Menu, X, LayoutDashboard } from 'lucide-react';
import TodoistSidebar from './TodoistSidebar';
import TodoistTaskList from './TodoistTaskList';

export default function TodoistView({
  tasks = [],
  onUpdateStatus,
  onUpdateTask,
  onCreateTask,
  onEditTask,
  onOpenQuickTask,
  onToggleUiMode,
  theme = 'todoist-dark',
  onChangeTheme,
  syncState = {}
}) {
  const [activeView, setActiveView] = useState('today'); // 'inbox' | 'today' | 'upcoming' | 'agent' | 'gmail' | 'project'
  const [selectedProject, setSelectedProject] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  // Derive unique projects list
  const projects = Array.from(
    new Set(tasks.map((t) => t.project || 'General'))
  ).filter(Boolean);
  if (!projects.includes('General')) projects.unshift('General');

  const isLight = theme === 'todoist-light';

  return (
    <div
      className={`flex-1 flex flex-col md:flex-row h-full overflow-hidden select-none transition-colors ${
        isLight
          ? 'bg-white text-gray-900'
          : theme === 'vault-dark'
          ? 'bg-slate-950 text-slate-100'
          : 'bg-[#1f1f1f] text-[#dedede]'
      }`}
    >
      {/* Mobile Top Header */}
      <div
        className={`md:hidden flex items-center justify-between px-4 py-2.5 border-b z-30 ${
          isLight
            ? 'bg-[#fafafa] border-gray-200'
            : 'bg-[#282828] border-[#363636]'
        }`}
      >
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="p-1.5 rounded-lg hover:bg-gray-500/20 text-gray-400"
          >
            {isSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <span className="font-semibold text-sm">
            {selectedProject ? `#${selectedProject}` : activeView.toUpperCase()}
          </span>
        </div>

        <button
          onClick={onToggleUiMode}
          className="px-2.5 py-1 rounded text-xs font-semibold bg-[#dc4c3e] text-white flex items-center gap-1.5"
        >
          <LayoutDashboard className="w-3.5 h-3.5" />
          <span>Cockpit</span>
        </button>
      </div>

      {/* Sidebar */}
      <div
        className={`${
          isSidebarOpen ? 'block' : 'hidden md:block'
        } fixed inset-0 z-40 md:relative md:inset-auto md:z-auto`}
      >
        {/* Mobile backdrop */}
        {isSidebarOpen && (
          <div
            onClick={() => setIsSidebarOpen(false)}
            className="md:hidden fixed inset-0 bg-black/50 z-10"
          />
        )}
        <div className="relative z-20 h-full">
          <TodoistSidebar
            activeView={activeView}
            setActiveView={(v) => {
              setActiveView(v);
              setIsSidebarOpen(false); // Auto-close on mobile
            }}
            selectedProject={selectedProject}
            setSelectedProject={(p) => {
              setSelectedProject(p);
              setIsSidebarOpen(false);
            }}
            tasks={tasks}
            projects={projects}
            onOpenQuickTask={onOpenQuickTask}
            onToggleUiMode={onToggleUiMode}
            theme={theme}
            onChangeTheme={onChangeTheme}
            isOpen={true}
            syncState={syncState}
          />
        </div>
      </div>

      {/* Main Task List Area */}
      <main className="flex-1 flex flex-col h-full overflow-hidden relative">
        <TodoistTaskList
          activeView={activeView}
          selectedProject={selectedProject}
          tasks={tasks}
          projects={projects}
          onUpdateStatus={onUpdateStatus}
          onUpdateTask={onUpdateTask}
          onCreateTask={onCreateTask}
          onEditTask={onEditTask}
          theme={theme}
        />
      </main>
    </div>
  );
}
