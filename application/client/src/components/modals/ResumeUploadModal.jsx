import React, { useEffect, useState } from 'react';
import { X, Plus } from 'lucide-react';
import { Dialog, Button, Field, Input, Textarea } from '../ui';
import { PDF_ACCEPT, MAX_FILE_SIZE_BYTES } from '../../lib/constants';
import { getLocalToday } from '../../lib/format';
import { api } from '../../lib/api';
import { useToast } from '../../hooks/useToast';

export function ResumeUploadModal({ open, onOpenChange, initialData = null, onSaved }) {
  const { toast } = useToast();
  const isEditing = Boolean(initialData?.id);

  const [name, setName] = useState('');
  const [versionLabel, setVersionLabel] = useState('v1');
  const [uploadDate, setUploadDate] = useState(getLocalToday());
  const [roleInput, setRoleInput] = useState('');
  const [roles, setRoles] = useState([]);
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setFile(null);
    setRoleInput('');
    if (initialData) {
      setName(initialData.name || '');
      setVersionLabel(initialData.versionLabel || 'v1');
      setUploadDate(initialData.uploadDate || getLocalToday());
      setRoles(initialData.roles || []);
      setNotes(initialData.notes || '');
    } else {
      setName('');
      setVersionLabel('v1');
      setUploadDate(getLocalToday());
      setRoles([]);
      setNotes('');
    }
  }, [open, initialData]);

  const addRole = () => {
    const clean = roleInput.trim();
    if (!clean) return;
    if (!roles.some((r) => r.toLowerCase() === clean.toLowerCase())) {
      setRoles((prev) => [...prev, clean]);
    }
    setRoleInput('');
  };

  const removeRole = (role) => {
    setRoles((prev) => prev.filter((r) => r !== role));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('Resume name is required.');
      return;
    }

    // Include any pending text typed into the role box
    const finalRoles = [...roles];
    if (roleInput.trim() && !finalRoles.some((r) => r.toLowerCase() === roleInput.trim().toLowerCase())) {
      finalRoles.push(roleInput.trim());
    }

    if (!isEditing) {
      if (!file) {
        setError('Please select a PDF resume file.');
        return;
      }
      if (!file.name.toLowerCase().endsWith('.pdf')) {
        setError('Only PDF files are supported in the Resume Library.');
        return;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        setError('File exceeds the 20 MB maximum size limit.');
        return;
      }
    }

    setSaving(true);
    try {
      let saved;
      if (isEditing) {
        saved = await api.updateResume(initialData.id, {
          name: name.trim(),
          versionLabel: versionLabel.trim() || 'v1',
          uploadDate,
          roles: finalRoles,
          notes: notes.trim() || null,
        });
      } else {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('name', name.trim());
        fd.append('versionLabel', versionLabel.trim() || 'v1');
        fd.append('uploadDate', uploadDate);
        fd.append('roles', JSON.stringify(finalRoles));
        fd.append('notes', notes.trim());
        saved = await api.uploadResume(fd);
      }

      toast({
        variant: 'success',
        title: isEditing ? 'Resume updated' : 'Resume uploaded',
        description: `${saved.name} (${saved.versionLabel})`,
      });
      onOpenChange(false);
      onSaved?.(saved);
    } catch (err) {
      setError(err.message || 'Failed to save resume.');
      toast({ variant: 'error', title: 'Upload failed', description: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={isEditing ? 'Edit Resume Details' : 'Add Resume Version'}
      description={
        isEditing
          ? 'Update metadata and target roles. The original stored PDF file is always preserved.'
          : 'Upload a PDF resume (max 20 MB). Previous versions are never overwritten.'
      }
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="resume-form" disabled={saving}>
            {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Upload Resume'}
          </Button>
        </>
      }
    >
      <form id="resume-form" onSubmit={handleSubmit} className="stack-md">
        {error ? <div className="alert alert-danger">{error}</div> : null}

        <div className="form-grid">
          <Field label="Resume name" required>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Full-Stack Resume"
              required
            />
          </Field>
          <Field label="Version number or label" required>
            <Input
              value={versionLabel}
              onChange={(e) => setVersionLabel(e.target.value)}
              placeholder="e.g. v2.1 or 2026-Q4"
              required
            />
          </Field>
          <Field label="Upload date" className="full-span">
            <Input
              type="date"
              value={uploadDate}
              onChange={(e) => setUploadDate(e.target.value)}
            />
          </Field>

          {!isEditing ? (
            <Field label="PDF file (max 20 MB)" required className="full-span">
              <Input
                type="file"
                accept={PDF_ACCEPT}
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                required
              />
            </Field>
          ) : null}

          <Field label="Target job roles" hint="Add one or more roles associated with this resume" className="full-span">
            <div className="row-flex">
              <Input
                value={roleInput}
                onChange={(e) => setRoleInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addRole();
                  }
                }}
                placeholder="e.g. Backend Engineer"
                style={{ flex: 1 }}
              />
              <Button variant="secondary" onClick={addRole}>
                <Plus size={14} /> Add Role
              </Button>
            </div>
            {roles.length > 0 ? (
              <div className="role-chip-list" style={{ marginTop: 6 }}>
                {roles.map((role) => (
                  <span key={role} className="role-chip">
                    {role}
                    <button type="button" onClick={() => removeRole(role)} aria-label={`Remove ${role}`}>
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            ) : null}
          </Field>

          <Field label="Personal notes" className="full-span">
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="What changed in this version, projects emphasized..."
              rows={3}
            />
          </Field>
        </div>
      </form>
    </Dialog>
  );
}
