import React, { useState, useRef, useEffect } from 'react';
import { toLocalDateStr } from '../../utils/dates';
import { Plus, Calendar, Flag, Bot, User, X } from 'lucide-react';
import { REPEAT_PRESETS, describeRepeat } from '../../utils/recurrence';

export default function TodoistInlineComposer({
  onCreateTask,
  defaultProject = 'General',
  existingProjects = [],
  defaultDue = '',
  theme = 'todoist-dark'
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [project, setProject] = useState(defaultProject);
  const [due, setDue] = useState(defaultDue);
  const [repeat, setRepeat] = useState('');
  const [priority, setPriority] = useState('medium');
  const [assignee, setAssignee] = useState('cory');

  const titleInputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => titleInputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  useEffect(() => {
    setProject(defaultProject);
  }, [defaultProject]);

  useEffect(() => {
    setDue(defaultDue);
  }, [defaultDue]);

  const todayStr = toLocalDateStr();
  const tomorrowStr = (() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return toLocalDateStr(d);
  })();

  const handleSubmit = (e) => {
    if (e) e.preventDefault();
    if (!title.trim()) return;

    onCreateTask({
      title: title.trim(),
      description: description.trim(),
      project: project || 'General',
      due: due || undefined,
      repeat: repeat || undefined,
      priority: priority || 'medium',
      assignee: assignee || 'cory',
      status: 'todo'
    });

    // Reset inputs for rapid sequential entry
    setTitle('');
    setDescription('');
    setRepeat('');
    // Keep project and due context for fast logging of multiple tasks
    setTimeout(() => titleInputRef.current?.focus(), 50);
  };

  const handleCancel = () => {
    setTitle('');
    setDescription('');
    setIsOpen(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      handleCancel();
    } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      handleSubmit();
    }
  };

  const isLight = theme === 'todoist-light';

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className={`group flex items-center gap-2 py-2 px-3 text-sm rounded-lg transition-colors w-full text-left font-normal ${
          isLight
            ? 'text-gray-500 hover:text-[#dc4c3e] hover:bg-gray-100/60'
            : 'text-gray-400 hover:text-[#dc4c3e] hover:bg-[#282828]'
        }`}
      >
        <span className="w-5 h-5 rounded-full flex items-center justify-center text-[#dc4c3e] group-hover:bg-[#dc4c3e] group-hover:text-white transition-all">
          <Plus className="w-4 h-4" />
        </span>
        <span className="group-hover:text-[#dc4c3e]">Add task</span>
      </button>
    );
  }

  return (
    <div
      onKeyDown={handleKeyDown}
      className={`p-3 rounded-xl border shadow-lg transition-all mb-3 ${
        isLight
          ? 'bg-white border-gray-300 ring-1 ring-gray-200'
          : 'bg-[#222222] border-[#383838] ring-1 ring-[#333333]'
      }`}
    >
      {/* Title Input */}
      <input
        ref={titleInputRef}
        type="text"
        placeholder="Task name (e.g., Order air filters)"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey) {
            e.preventDefault();
            handleSubmit();
          }
        }}
        className={`w-full text-sm font-normal bg-transparent outline-none placeholder:text-gray-500 mb-1.5 ${
          isLight ? 'text-gray-900' : 'text-gray-100'
        }`}
      />

      {/* Description Input */}
      <textarea
        placeholder="Description or notes"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        rows={2}
        className={`w-full text-xs font-normal bg-transparent outline-none resize-none placeholder:text-gray-500 mb-3 ${
          isLight ? 'text-gray-700' : 'text-gray-300'
        }`}
      />

      {/* Controls Bar: Due Date, Project, Priority, Assignee */}
      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-500/20 text-xs">
        {/* Quick Date Buttons */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setDue(due === todayStr ? '' : todayStr)}
            className={`px-2 py-1 rounded flex items-center gap-1 border transition-colors ${
              due === todayStr
                ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40 font-medium'
                : isLight
                ? 'bg-gray-100 border-gray-200 text-gray-600 hover:bg-gray-200'
                : 'bg-[#2a2a2a] border-[#383838] text-gray-300 hover:bg-[#333333]'
            }`}
          >
            <Calendar className="w-3 h-3 text-emerald-500" />
            <span>Today</span>
          </button>

          <button
            type="button"
            onClick={() => setDue(due === tomorrowStr ? '' : tomorrowStr)}
            className={`px-2 py-1 rounded flex items-center gap-1 border transition-colors ${
              due === tomorrowStr
                ? 'bg-amber-500/20 text-amber-400 border-amber-500/40 font-medium'
                : isLight
                ? 'bg-gray-100 border-gray-200 text-gray-600 hover:bg-gray-200'
                : 'bg-[#2a2a2a] border-[#383838] text-gray-300 hover:bg-[#333333]'
            }`}
          >
            <Calendar className="w-3 h-3 text-amber-500" />
            <span>Tomorrow</span>
          </button>

          <input
            type="date"
            value={due}
            onChange={(e) => setDue(e.target.value)}
            className={`px-1.5 py-0.5 rounded text-xs border outline-none ${
              isLight
                ? 'bg-gray-100 border-gray-200 text-gray-700'
                : 'bg-[#2a2a2a] border-[#383838] text-gray-300'
            }`}
          />
        </div>

        {/* Project Selector */}
        <div className="flex items-center gap-1">
          <select
            value={project}
            onChange={(e) => setProject(e.target.value)}
            className={`px-2 py-1 rounded text-xs border outline-none font-medium ${
              isLight
                ? 'bg-gray-100 border-gray-200 text-gray-700'
                : 'bg-[#2a2a2a] border-[#383838] text-gray-300'
            }`}
          >
            {existingProjects.map((p) => (
              <option key={p} value={p}>
                #{p}
              </option>
            ))}
          </select>
        </div>

        {/* Priority Selector */}
        <div className="flex items-center gap-1">
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            className={`px-2 py-1 rounded text-xs border outline-none font-medium ${
              priority === 'high'
                ? 'text-red-400 border-red-500/40 bg-red-950/20'
                : priority === 'medium'
                ? 'text-amber-400 border-amber-500/40 bg-amber-950/20'
                : priority === 'low'
                ? 'text-blue-400 border-blue-500/40 bg-blue-950/20'
                : isLight
                ? 'bg-gray-100 border-gray-200 text-gray-600'
                : 'bg-[#2a2a2a] border-[#383838] text-gray-400'
            }`}
          >
            <option value="low">P3 (Low)</option>
            <option value="medium">P2 (Medium)</option>
            <option value="high">P1 (High)</option>
          </select>
        </div>

        {/* Repeat Selector */}
        <select
          value={repeat}
          onChange={(e) => setRepeat(e.target.value)}
          title="Repeat: completing moves the due date to the next occurrence"
          className={`px-2 py-1 rounded text-xs border outline-none font-medium ${
            repeat
              ? 'text-teal-400 border-teal-500/40 bg-teal-950/20'
              : isLight
              ? 'bg-gray-100 border-gray-200 text-gray-600'
              : 'bg-[#2a2a2a] border-[#383838] text-gray-400'
          }`}
        >
          <option value="">No repeat</option>
          {REPEAT_PRESETS.map((p) => (
            <option key={p} value={p}>
              {describeRepeat(p)}
            </option>
          ))}
        </select>

        {/* Assignee Toggle */}
        <button
          type="button"
          onClick={() => setAssignee(assignee === 'cory' ? 'simone' : assignee === 'simone' ? 'agent' : 'cory')}
          className={`px-2 py-1 rounded flex items-center gap-1 border transition-colors ${
            assignee === 'agent'
              ? 'bg-indigo-950/60 text-indigo-300 border-indigo-700/60 font-semibold'
              : isLight
              ? 'bg-gray-100 border-gray-200 text-gray-500 hover:bg-gray-200'
              : 'bg-[#2a2a2a] border-[#383838] text-gray-400 hover:bg-[#333333]'
          }`}
          title="Change owner: Cory, Simone or Agent"
        >
          {assignee === 'agent' ? <Bot className="w-3 h-3 text-indigo-400" /> : <User className="w-3 h-3" />}
          <span>{assignee === 'agent' ? 'Agent' : assignee === 'simone' ? 'Simone' : 'Cory'}</span>
        </button>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center justify-end gap-2 mt-3 pt-2">
        <button
          type="button"
          onClick={handleCancel}
          className={`px-3 py-1.5 text-xs font-medium rounded-lg hover:bg-gray-500/10 transition-colors ${
            isLight ? 'text-gray-600' : 'text-gray-300'
          }`}
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={!title.trim()}
          onClick={handleSubmit}
          className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#dc4c3e] hover:bg-[#c53727] text-white disabled:opacity-40 disabled:cursor-not-allowed shadow-sm transition-all"
        >
          Add task
        </button>
      </div>
    </div>
  );
}
