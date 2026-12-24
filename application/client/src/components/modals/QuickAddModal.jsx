import React from 'react';
import { Briefcase, Bookmark, FileText, CalendarPlus } from 'lucide-react';
import { Dialog } from '../ui';

export function QuickAddModal({ open, onOpenChange, onSelect }) {
  const options = [
    {
      key: 'application',
      title: 'New Application',
      description: 'Log a job or internship application with stage, deadline, and compensation.',
      icon: Briefcase,
    },
    {
      key: 'wishlist',
      title: 'New Job Idea',
      description: 'Save a potential company or role to your Opportunity Wishlist.',
      icon: Bookmark,
    },
    {
      key: 'resume',
      title: 'Add Resume',
      description: 'Upload a PDF resume version and associate it with target roles.',
      icon: FileText,
    },
    {
      key: 'follow_up',
      title: 'Add Follow-up',
      description: 'Schedule a follow-up reminder linked to an existing application.',
      icon: CalendarPlus,
    },
  ];

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Quick Add"
      description="Choose what you would like to create."
      size="md"
    >
      <div className="quick-add-grid">
        {options.map((opt) => {
          const Icon = opt.icon;
          return (
            <button
              key={opt.key}
              type="button"
              className="quick-add-card"
              onClick={() => {
                onOpenChange(false);
                onSelect(opt.key);
              }}
            >
              <div className="stat-card-icon">
                <Icon size={16} />
              </div>
              <div className="font-semibold">{opt.title}</div>
              <div className="text-xs muted">{opt.description}</div>
            </button>
          );
        })}
      </div>
    </Dialog>
  );
}
