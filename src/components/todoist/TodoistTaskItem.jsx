import React, { useState } from 'react';
import { toLocalDateStr } from '../../utils/dates';
import RepeatBadge from '../RepeatBadge';
import {
  Calendar,
  Check,
  Edit2,
  Trash2,
  ExternalLink,
  Bot,
  Mail,
  Clock,
  MoreHorizontal
} from 'lucide-react';

export default function TodoistTaskItem({
  task,
  onUpdateStatus,
  onUpdateTask,
  onEditTask,
  theme = 'todoist-dark'
}) {
  const [isHovered, setIsHovered] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  const isDone = task.status === 'done';
  const priority = task.priority || 'normal';

  // Map priority to Todoist classes
  const getPriorityClass = () => {
    switch (priority) {
      case 'high':
        return 'todoist-checkbox-p1';
      case 'medium':
        return 'todoist-checkbox-p2';
      case 'low':
        return 'todoist-checkbox-p3';
      default:
        return 'todoist-checkbox-p4';
    }
  };

  const handleToggleDone = (e) => {
    e.stopPropagation();
    if (!isDone) {
      setIsCompleting(true);
      setTimeout(() => {
        onUpdateStatus(task.id, 'done');
        setIsCompleting(false);
      }, 250);
    } else {
      onUpdateStatus(task.id, 'todo');
    }
  };

  // Due date formatting
  const todayStr = toLocalDateStr();
  const isOverdue = task.due && task.due < todayStr && !isDone;
  const isDueToday = task.due && task.due === todayStr && !isDone;

  const formatDueDisplay = (dateStr) => {
    if (!dateStr) return null;
    if (dateStr === todayStr) return 'Today';
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    if (dateStr === toLocalDateStr(tomorrow)) return 'Tomorrow';
    
    // Format Month Day (e.g. Oct 24)
    const [year, month, day] = dateStr.split('-');
    const dateObj = new Date(year, parseInt(month) - 1, day);
    return dateObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  const isLight = theme === 'todoist-light';

  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
        setShowMenu(false);
      }}
      className={`group relative flex items-start gap-3 px-3 py-2.5 rounded-lg border-b transition-colors ${
        isCompleting ? 'task-row-complete-anim' : ''
      } ${
        isLight
          ? 'border-gray-100 hover:bg-gray-50/80 text-gray-800'
          : 'border-[#2d2d2d] hover:bg-[#282828] text-[#e3e2e6]'
      }`}
    >
      {/* Todoist Circular Priority Checkbox */}
      <div className="pt-0.5">
        <button
          onClick={handleToggleDone}
          title={isDone ? 'Mark as incomplete' : 'Complete task'}
          className={`todoist-checkbox ${getPriorityClass()} ${isDone ? 'is-completed' : ''}`}
        >
          {(isHovered || isDone) && (
            <Check
              className={`w-3 h-3 stroke-[3] ${
                isDone ? 'text-white' : isLight ? 'text-gray-500' : 'text-gray-300'
              }`}
            />
          )}
        </button>
      </div>

      {/* Main Task Content */}
      <div
        className="flex-1 min-w-0 cursor-pointer"
        onClick={() => onEditTask && onEditTask(task)}
      >
        <div className="flex items-baseline gap-2">
          <span
            className={`text-sm font-normal break-words leading-snug ${
              isDone
                ? 'line-through text-gray-400 dark:text-gray-500'
                : isLight
                ? 'text-gray-900'
                : 'text-[#f1f1f1]'
            }`}
          >
            {task.title}
          </span>
        </div>

        {/* Task Snippet / Description (if any) */}
        {task.content && task.content.trim().length > 0 && (
          <p
            className={`text-xs mt-0.5 line-clamp-1 ${
              isLight ? 'text-gray-500' : 'text-gray-400'
            }`}
          >
            {task.content.trim()}
          </p>
        )}

        {/* Metadata Tags / Badges */}
        <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs">
          {/* Due Date Tag */}
          {task.due && (
            <div
              className={`flex items-center gap-1 font-medium ${
                isOverdue
                  ? 'text-red-500 font-semibold'
                  : isDueToday
                  ? 'text-emerald-500 font-semibold'
                  : isLight
                  ? 'text-gray-500'
                  : 'text-gray-400'
              }`}
            >
              <Calendar className="w-3 h-3" />
              <span>{formatDueDisplay(task.due)}</span>
            </div>
          )}

          {/* Repeat Tag */}
          <RepeatBadge repeat={task.repeat} className={isLight ? 'text-gray-500' : 'text-gray-400'} />

          {/* Project Tag */}
          {task.project && (
            <div
              className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-normal ${
                isLight ? 'bg-gray-100 text-gray-600' : 'bg-[#333333] text-gray-300'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#dc4c3e]" />
              <span>{task.project}</span>
            </div>
          )}

          {/* Gmail / External Email Link */}
          {task.email_ref && (
            <a
              href={task.email_ref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              title={`Open thread: ${task.email_sender || 'Gmail'}`}
              className="flex items-center gap-1 text-[11px] text-sky-400 hover:text-sky-300 hover:underline bg-sky-950/40 border border-sky-800/40 px-1.5 py-0.5 rounded"
            >
              <Mail className="w-2.5 h-2.5" />
              <span>{task.email_sender ? task.email_sender.split(' ')[0] : 'Email'}</span>
              <ExternalLink className="w-2.5 h-2.5 opacity-60" />
            </a>
          )}

          {/* Agent Assignee */}
          {task.assignee === 'agent' && (
            <div className="flex items-center gap-1 text-[11px] text-indigo-400 bg-indigo-950/50 border border-indigo-800/50 px-1.5 py-0.5 rounded">
              <Bot className="w-2.5 h-2.5" />
              <span>Agent</span>
            </div>
          )}
        </div>
      </div>

      {/* Hover Action Buttons */}
      <div
        className={`flex items-center gap-1 transition-opacity ${
          isHovered ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <button
          onClick={(e) => {
            e.stopPropagation();
            onEditTask && onEditTask(task);
          }}
          title="Edit task"
          className={`p-1 rounded hover:bg-gray-500/20 text-gray-400 hover:text-gray-200 transition-colors`}
        >
          <Edit2 className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={(e) => {
            e.stopPropagation();
            // Quick reschedule: toggle today or tomorrow
            const nextDue = task.due === todayStr ? '' : todayStr;
            onUpdateTask && onUpdateTask(task.id, { due: nextDue });
          }}
          title={task.due === todayStr ? 'Remove due date' : 'Schedule for Today'}
          className="p-1 rounded hover:bg-gray-500/20 text-gray-400 hover:text-gray-200 transition-colors"
        >
          <Clock className="w-3.5 h-3.5" />
        </button>

        <div className="relative">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setShowMenu(!showMenu);
            }}
            title="More actions"
            className="p-1 rounded hover:bg-gray-500/20 text-gray-400 hover:text-gray-200 transition-colors"
          >
            <MoreHorizontal className="w-3.5 h-3.5" />
          </button>

          {showMenu && (
            <div
              className={`absolute right-0 top-6 z-20 w-36 py-1 rounded-md shadow-xl border text-xs ${
                isLight
                  ? 'bg-white border-gray-200 text-gray-700'
                  : 'bg-[#282828] border-[#383838] text-gray-200'
              }`}
            >
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setShowMenu(false);
                  onUpdateStatus(task.id, 'archived');
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-red-500/10 hover:text-red-400 flex items-center gap-2"
              >
                <Trash2 className="w-3 h-3 text-red-400" />
                <span>Archive Task</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
