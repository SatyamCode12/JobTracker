import React, { useEffect, useState } from 'react';
import { Dialog, Button, Field, Input, Select, Textarea } from '../ui';
import { getLocalToday } from '../../lib/format';
import { api } from '../../lib/api';
import { useToast } from '../../hooks/useToast';

export function RejectionFormModal({
  open,
  onOpenChange,
  initialData = null,
  defaultApplicationId = '',
  onSaved,
}) {
  const { toast } = useToast();
  const isEditing = Boolean(initialData?.id);

  const [applications, setApplications] = useState([]);
  const [applicationId, setApplicationId] = useState('');
  const [rejectionDate, setRejectionDate] = useState(getLocalToday());
  const [reason, setReason] = useState('');
  const [communicationText, setCommunicationText] = useState('');
  const [interviewFeedback, setInterviewFeedback] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    api
      .getApplicationDropdown()
      .then((list) => setApplications(list || []))
      .catch(() => {});

    if (initialData) {
      setApplicationId(initialData.applicationId || '');
      setRejectionDate(initialData.rejectionDate || getLocalToday());
      setReason(initialData.reason || '');
      setCommunicationText(initialData.communicationText || '');
      setInterviewFeedback(initialData.interviewFeedback || '');
      setNotes(initialData.notes || '');
    } else {
      setApplicationId(defaultApplicationId || '');
      setRejectionDate(getLocalToday());
      setReason('');
      setCommunicationText('');
      setInterviewFeedback('');
      setNotes('');
    }
  }, [open, initialData, defaultApplicationId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!isEditing && !applicationId) {
      setError('Please select the linked application.');
      return;
    }
    if (!rejectionDate) {
      setError('Rejection date is required.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...(!isEditing ? { applicationId } : {}),
        rejectionDate,
        reason: reason.trim() || null,
        communicationText: communicationText.trim() || null,
        interviewFeedback: interviewFeedback.trim() || null,
        notes: notes.trim() || null,
      };
      const saved = isEditing
        ? await api.updateRejection(initialData.id, payload)
        : await api.createRejection(payload);
      toast({
        variant: 'success',
        title: isEditing ? 'Rejection updated' : 'Rejection recorded',
        description: `${saved.companyName} — ${saved.jobRole}`,
      });
      onOpenChange(false);
      onSaved?.(saved);
    } catch (err) {
      setError(err.message || 'Could not save rejection record.');
      toast({ variant: 'error', title: 'Save failed', description: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={isEditing ? 'Edit Rejection Record' : 'Record Rejection'}
      description="The linked application remains preserved and accessible."
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="rejection-form" disabled={saving}>
            {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Save Rejection'}
          </Button>
        </>
      }
    >
      <form id="rejection-form" onSubmit={handleSubmit} className="stack-md">
        {error ? <div className="alert alert-danger">{error}</div> : null}

        <div className="form-grid">
          <Field label="Linked application" required>
            <Select
              value={applicationId}
              onChange={(e) => setApplicationId(e.target.value)}
              disabled={isEditing || Boolean(defaultApplicationId)}
              required
            >
              <option value="">Select application...</option>
              {applications.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.companyName} — {a.jobRole} ({a.stage})
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Rejection date" required>
            <Input
              type="date"
              value={rejectionDate}
              onChange={(e) => setRejectionDate(e.target.value)}
              required
            />
          </Field>

          <Field label="Rejection reason (optional)" className="full-span">
            <Input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Role filled, experience mismatch, position paused..."
            />
          </Field>

          <Field label="Rejection email / communication (manual entry)" className="full-span">
            <Textarea
              value={communicationText}
              onChange={(e) => setCommunicationText(e.target.value)}
              placeholder="Paste the rejection email or summarize what HR communicated..."
              rows={3}
            />
          </Field>

          <Field label="Interview feedback" className="full-span">
            <Textarea
              value={interviewFeedback}
              onChange={(e) => setInterviewFeedback(e.target.value)}
              placeholder="Constructive feedback received during interviews..."
              rows={2}
            />
          </Field>

          <Field label="Personal notes" className="full-span">
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Lessons learned or things to prepare next time..."
              rows={2}
            />
          </Field>
        </div>
      </form>
    </Dialog>
  );
}
