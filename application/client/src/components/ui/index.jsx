import React from 'react';
import * as RadixDialog from '@radix-ui/react-dialog';
import * as RadixTabs from '@radix-ui/react-tabs';
import * as RadixSwitch from '@radix-ui/react-switch';
import * as RadixCheckbox from '@radix-ui/react-checkbox';
import { X, Check, FileText, Download, ExternalLink, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatBytes, getStageBadgeVariant } from '../../lib/format';
import { api } from '../../lib/api';

/* Button */
export const Button = React.forwardRef(function Button(
  { variant = 'outline', size = 'md', fullWidth = false, className = '', type = 'button', ...props },
  ref
) {
  const classes = [
    'btn',
    `btn-${variant}`,
    size === 'sm' ? 'btn-sm' : '',
    size === 'icon' ? 'btn-icon' : '',
    fullWidth ? 'btn-full' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');
  return <button ref={ref} type={type} className={classes} {...props} />;
});

/* Card */
export function Card({ className = '', ...props }) {
  return <div className={`card ${className}`} {...props} />;
}

export function CardHeader({ className = '', ...props }) {
  return <div className={`card-header ${className}`} {...props} />;
}

export function CardTitle({ className = '', ...props }) {
  return <h3 className={`card-title ${className}`} {...props} />;
}

export function CardDescription({ className = '', ...props }) {
  return <p className={`card-description ${className}`} {...props} />;
}

export function CardContent({ padded = false, className = '', ...props }) {
  return <div className={`card-content ${padded ? 'padded' : ''} ${className}`} {...props} />;
}

/* Badge */
export function Badge({ variant = 'neutral', className = '', ...props }) {
  return <span className={`badge badge-${variant} ${className}`} {...props} />;
}

export function StageBadge({ stage }) {
  return <Badge variant={getStageBadgeVariant(stage)}>{stage}</Badge>;
}

export function PriorityBadge({ priority }) {
  if (!priority) return <span className="muted">—</span>;
  return (
    <Badge variant={priority === 'Important' ? 'warning' : 'neutral'}>
      {priority}
    </Badge>
  );
}

/* Inputs */
export const Input = React.forwardRef(function Input({ className = '', ...props }, ref) {
  return <input ref={ref} className={`input ${className}`} {...props} />;
});

export const Textarea = React.forwardRef(function Textarea({ className = '', ...props }, ref) {
  return <textarea ref={ref} className={`textarea ${className}`} {...props} />;
});

export const Select = React.forwardRef(function Select({ className = '', children, ...props }, ref) {
  return (
    <select ref={ref} className={`select ${className}`} {...props}>
      {children}
    </select>
  );
});

export function Field({ label, required = false, hint, error, className = '', children }) {
  return (
    <div className={`field ${className}`}>
      {label ? (
        <label className="field-label">
          {label}
          {required ? <span className="req">*</span> : null}
        </label>
      ) : null}
      {children}
      {hint && !error ? <span className="field-hint">{hint}</span> : null}
      {error ? <span className="field-error">{error}</span> : null}
    </div>
  );
}

/* Switch (Radix) */
export function Switch({ checked, onCheckedChange, id, disabled }) {
  return (
    <RadixSwitch.Root
      id={id}
      className="switch-root"
      checked={Boolean(checked)}
      onCheckedChange={onCheckedChange}
      disabled={disabled}
    >
      <RadixSwitch.Thumb className="switch-thumb" />
    </RadixSwitch.Root>
  );
}

/* Checkbox (Radix) */
export function Checkbox({ checked, onCheckedChange, id, disabled }) {
  return (
    <RadixCheckbox.Root
      id={id}
      className="checkbox-root"
      checked={Boolean(checked)}
      onCheckedChange={onCheckedChange}
      disabled={disabled}
    >
      <RadixCheckbox.Indicator>
        <Check size={12} strokeWidth={3} />
      </RadixCheckbox.Indicator>
    </RadixCheckbox.Root>
  );
}

/* Centered Dialog (Radix) */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  size = 'md', // 'sm' | 'md' | 'lg' | 'xl'
  children,
  footer,
}) {
  const sizeClass = size !== 'md' ? `dialog-${size}` : '';
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="dialog-overlay" />
        <RadixDialog.Content
          className={`dialog-content ${sizeClass}`}
          aria-describedby={description ? undefined : undefined}
        >
          <div className="dialog-header">
            <div style={{ minWidth: 0 }}>
              <RadixDialog.Title className="dialog-title">{title}</RadixDialog.Title>
              {description ? (
                <RadixDialog.Description className="dialog-description">
                  {description}
                </RadixDialog.Description>
              ) : (
                <RadixDialog.Description className="sr-only">{title}</RadixDialog.Description>
              )}
            </div>
            <RadixDialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Close modal">
                <X size={16} />
              </Button>
            </RadixDialog.Close>
          </div>
          <div className="dialog-body">{children}</div>
          {footer ? <div className="dialog-footer">{footer}</div> : null}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

/* Tabs (Radix) */
export const Tabs = RadixTabs.Root;
export function TabsList({ className = '', ...props }) {
  return <RadixTabs.List className={`tabs-list ${className}`} {...props} />;
}
export function TabsTrigger({ className = '', ...props }) {
  return <RadixTabs.Trigger className={`tabs-trigger ${className}`} {...props} />;
}
export function TabsContent({ className = '', ...props }) {
  return <RadixTabs.Content className={`tabs-content ${className}`} {...props} />;
}

/* EmptyState */
export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="empty-state card">
      {Icon ? (
        <div className="empty-state-icon">
          <Icon size={18} />
        </div>
      ) : null}
      <div className="empty-state-title">{title}</div>
      {description ? <p className="text-sm muted" style={{ maxWidth: 420 }}>{description}</p> : null}
      {action ? <div style={{ marginTop: 6 }}>{action}</div> : null}
    </div>
  );
}

/* Pagination */
export function Pagination({ page, totalPages, total, pageSize, onPageChange }) {
  if (!total || total === 0) return null;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);
  return (
    <div className="pagination">
      <span>
        Showing <strong>{start}</strong>–<strong>{end}</strong> of <strong>{total}</strong>
      </span>
      <div className="pagination-controls">
        <Button
          size="sm"
          variant="outline"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft size={14} /> Previous
        </Button>
        <span className="text-sm" style={{ padding: '0 6px' }}>
          Page {page} of {totalPages}
        </span>
        <Button
          size="sm"
          variant="outline"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next <ChevronRight size={14} />
        </Button>
      </div>
    </div>
  );
}

/* FileChip — no in-app preview; open or download externally per specification */
export function FileChip({ file }) {
  if (!file || !file.id) return null;
  return (
    <div className="file-chip">
      <FileText size={14} className="muted" />
      <span className="truncate" style={{ maxWidth: 220 }} title={file.originalName}>
        {file.originalName}
      </span>
      {file.sizeBytes != null ? <span className="muted text-xs">({formatBytes(file.sizeBytes)})</span> : null}
      <a
        href={api.fileOpenUrl(file.id)}
        target="_blank"
        rel="noopener noreferrer"
        className="btn btn-ghost btn-sm"
        style={{ padding: '3px 6px' }}
        title="Open externally"
      >
        <ExternalLink size={13} /> Open
      </a>
      <a
        href={api.fileDownloadUrl(file.id)}
        className="btn btn-ghost btn-sm"
        style={{ padding: '3px 6px' }}
        title="Download file"
      >
        <Download size={13} /> Save
      </a>
    </div>
  );
}
