import React, { useEffect, useState } from 'react';
import { Dialog, Button, Field, Input, Select, Textarea } from '../ui';
import { api } from '../../lib/api';
import { useToast } from '../../hooks/useToast';

export function FollowUpModal({
  open,
  onOpenChange,
  defaultApplicationId = '',
  rescheduleRecord = null, // When set, reschedules this existing follow-up
  onSaved,
}) {
  const { toast } = useToast();
  const isReschedule = Boolean(rescheduleRecord?.id);

  const [applications, setApplications] = useState([]);
  const [applicationId, setApplicationId] = useState(defaultApplicationId);
  const [scheduledDate, setScheduledDate] = useState('');
  const [suggestedMeta, setSuggestedMeta] = useState(null);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    if (isReschedule) {
      setApplicationId(rescheduleRecord.applicationId);
      setScheduledDate(rescheduleRecord.scheduledDate || '');
      setNotes(rescheduleRecord.notes || '');
      setSuggestedMeta(null);
    } else {
      setApplicationId(defaultApplicationId || '');
      setNotes('');
      api
        .suggestFollowUpDate()
        .then((res) => {
          setSuggestedMeta(res);
          setScheduledDate(res.suggestedDate);
        })
        .catch(() => {});
      api
        .getApplicationDropdown()
        .then((list) => setApplications(list || []))
        .catch(() => {});
    }
  }, [open, defaultApplicationId, isReschedule, rescheduleRecord]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!isReschedule && !applicationId) {
      setError('Please select a linked application.');
      return;
    }
    if (!scheduledDate) {
      setError('Please choose a follow-up date.');
      return;
    }

    setSaving(true);
    try {
      let saved;
      if (isReschedule) {
        saved = await api.rescheduleFollowUp(rescheduleRecord.id, scheduledDate, notes.trim());
        toast({
          variant: 'success',
          title: 'Follow-up rescheduled',
          description: `New date: ${saved.scheduledDate}`,
        });
      } else {
        saved = await api.createFollowUp({
          applicationId,
          scheduledDate,
          notes: notes.trim() || null,
        });
        toast({
          variant: 'success',
          title: 'Follow-up scheduled',
          description: `${saved.companyName} — ${saved.scheduledDate}`,
        });
      }
      onOpenChange(false);
      onSaved?.(saved);
    } catch (err) {
      setError(err.message || 'Could not save follow-up.');
      toast({ variant: 'error', title: 'Save failed', description: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={isReschedule ? 'Reschedule Follow-up' : 'Schedule Follow-up'}
      description={
        isReschedule
          ? `Rescheduling follow-up for ${rescheduleRecord.companyName} — ${rescheduleRecord.jobRole}`
          : 'Creates a new follow-up record without overwriting previous follow-ups.'
      }
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="followup-form" disabled={saving}>
            {saving ? 'Saving...' : isReschedule ? 'Reschedule' : 'Schedule Follow-up'}
          </Button>
        </>
      }
    >
      <form id="followup-form" onSubmit={handleSubmit} className="stack-md">
        {error ? <div className="alert alert-danger">{error}</div> : null}

        {!isReschedule ? (
          <Field label="Linked application" required>
            <Select
              value={applicationId}
              onChange={(e) => setApplicationId(e.target.value)}
              disabled={Boolean(defaultApplicationId)}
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
        ) : null}

        <Field
          label="Scheduled date"
          required
          hint={
            suggestedMeta
              ? `Auto-suggested using your default interval (${suggestedMeta.intervalDays} days). You may override it.`
              : 'Choose the follow-up date.'
          }
        >
          <Input
            type="date"
            value={scheduledDate}
            onChange={(e) => setScheduledDate(e.target.value)}
            required
          />
        </Field>

        <Field label="Notes">
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Who to contact, what to ask, reminder context..."
            rows={3}
          />
        </Field>
      </form>
    </Dialog>
  );
}
