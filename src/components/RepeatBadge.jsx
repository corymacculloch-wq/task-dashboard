import React from 'react';
import { Repeat } from 'lucide-react';
import { describeRepeat, isValidRepeat } from '../utils/recurrence';

/** Small "↻ Every month" label for recurring tasks. Renders nothing for tasks that don't repeat. */
export default function RepeatBadge({ repeat, className = '' }) {
  if (!repeat) return null;
  const valid = isValidRepeat(repeat);
  return (
    <span
      className={`inline-flex items-center gap-1 ${valid ? '' : 'text-amber-500'} ${className}`}
      title={valid ? `Repeats: ${repeat}. Completing it moves the due date to the next occurrence.` : `Repeat rule not understood: "${repeat}"`}
    >
      <Repeat className="w-3 h-3" />
      <span>{describeRepeat(repeat)}</span>
    </span>
  );
}
