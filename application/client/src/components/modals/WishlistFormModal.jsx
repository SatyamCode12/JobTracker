import React, { useEffect, useState } from 'react';
import { Dialog, Button, Field, Input, Select, Textarea } from '../ui';
import { api } from '../../lib/api';
import { useToast } from '../../hooks/useToast';

const EMPTY = {
  companyName: '',
  jobRole: '',
  priority: '', // NO default priority per Section 14.2
  location: '',
  deadline: '',
  websiteUrl: '',
  contactInfo: '',
  notes: '',
};

export function WishlistFormModal({ open, onOpenChange, initialData = null, onSaved }) {
  const { toast } = useToast();
  const isEditing = Boolean(initialData?.id);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    if (initialData) {
      setForm({
        companyName: initialData.companyName || '',
        jobRole: initialData.jobRole || '',
        priority: initialData.priority || '',
        location: initialData.location || '',
        deadline: initialData.deadline || '',
        websiteUrl: initialData.websiteUrl || '',
        contactInfo: initialData.contactInfo || '',
        notes: initialData.notes || '',
      });
    } else {
      setForm(EMPTY);
    }
  }, [open, initialData]);

  const set = (key, val) => setForm((p) => ({ ...p, [key]: val }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.companyName.trim()) {
      setError('Company / organization name is required.');
      return;
    }
    if (!form.jobRole.trim()) {
      setError('Potential job role is required.');
      return;
    }
    if (form.priority !== 'Important' && form.priority !== 'Normal') {
      setError('Please select a priority manually: Important or Normal.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        companyName: form.companyName.trim(),
        jobRole: form.jobRole.trim(),
        priority: form.priority,
        location: form.location.trim() || null,
        deadline: form.deadline || null,
        websiteUrl: form.websiteUrl.trim() || null,
        contactInfo: form.contactInfo.trim() || null,
        notes: form.notes.trim() || null,
      };
      const saved = isEditing
        ? await api.updateWishlist(initialData.id, payload)
        : await api.createWishlist(payload);
      toast({
        variant: 'success',
        title: isEditing ? 'Wishlist item updated' : 'Job idea saved',
        description: `${saved.companyName} — ${saved.jobRole}`,
      });
      onOpenChange(false);
      onSaved?.(saved);
    } catch (err) {
      setError(err.message || 'Could not save wishlist item.');
      toast({ variant: 'error', title: 'Save failed', description: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={isEditing ? 'Edit Job Idea' : 'New Job Idea'}
      description="Save a potential company or role to revisit later."
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="wishlist-form" disabled={saving}>
            {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Save Job Idea'}
          </Button>
        </>
      }
    >
      <form id="wishlist-form" onSubmit={handleSubmit} className="stack-md">
        {error ? <div className="alert alert-danger">{error}</div> : null}
        <div className="form-grid">
          <Field label="Company / organization" required>
            <Input
              value={form.companyName}
              onChange={(e) => set('companyName', e.target.value)}
              placeholder="e.g. Stripe"
              required
            />
          </Field>
          <Field label="Potential job role" required>
            <Input
              value={form.jobRole}
              onChange={(e) => set('jobRole', e.target.value)}
              placeholder="e.g. Backend Intern"
              required
            />
          </Field>
          <Field label="Priority" required hint="No default — select manually">
            <Select value={form.priority} onChange={(e) => set('priority', e.target.value)} required>
              <option value="">Select priority...</option>
              <option value="Important">Important</option>
              <option value="Normal">Normal</option>
            </Select>
          </Field>
          <Field label="Location / Remote">
            <Input
              value={form.location}
              onChange={(e) => set('location', e.target.value)}
              placeholder="e.g. Remote / Hyderabad"
            />
          </Field>
          <Field label="Application deadline">
            <Input
              type="date"
              value={form.deadline}
              onChange={(e) => set('deadline', e.target.value)}
            />
          </Field>
          <Field label="Contact information">
            <Input
              value={form.contactInfo}
              onChange={(e) => set('contactInfo', e.target.value)}
              placeholder="Email, name, or reference"
            />
          </Field>
          <Field label="Company website / careers page" className="full-span">
            <Input
              type="url"
              value={form.websiteUrl}
              onChange={(e) => set('websiteUrl', e.target.value)}
              placeholder="https://company.com/careers"
            />
          </Field>
          <Field label="Ideas and personal notes" className="full-span">
            <Textarea
              value={form.notes}
              onChange={(e) => set('notes', e.target.value)}
              placeholder="Why this role interests you, skills to highlight..."
              rows={3}
            />
          </Field>
        </div>
      </form>
    </Dialog>
  );
}
