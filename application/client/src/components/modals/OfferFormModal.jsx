import React, { useEffect, useState } from 'react';
import { Dialog, Button, Field, Input, Select, Textarea } from '../ui';
import { PDF_ACCEPT, MAX_FILE_SIZE_BYTES } from '../../lib/constants';
import { getLocalToday } from '../../lib/format';
import { api } from '../../lib/api';
import { useToast } from '../../hooks/useToast';

export function OfferFormModal({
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
  const [compensationIsUnpaid, setCompensationIsUnpaid] = useState(false);
  const [compensationMin, setCompensationMin] = useState('');
  const [compensationMax, setCompensationMax] = useState('');
  const [compensationPeriod, setCompensationPeriod] = useState('annual');
  const [offerReceivedDate, setOfferReceivedDate] = useState(getLocalToday());
  const [acceptanceDeadline, setAcceptanceDeadline] = useState('');
  const [joiningDate, setJoiningDate] = useState('');
  const [internshipDuration, setInternshipDuration] = useState('');
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setFile(null);
    api
      .getApplicationDropdown()
      .then((list) => setApplications(list || []))
      .catch(() => {});

    if (initialData) {
      setApplicationId(initialData.applicationId || '');
      setCompensationIsUnpaid(Boolean(initialData.compensationIsUnpaid));
      setCompensationMin(initialData.compensationMin ?? '');
      setCompensationMax(initialData.compensationMax ?? '');
      setCompensationPeriod(initialData.compensationPeriod || 'annual');
      setOfferReceivedDate(initialData.offerReceivedDate || '');
      setAcceptanceDeadline(initialData.acceptanceDeadline || '');
      setJoiningDate(initialData.joiningDate || '');
      setInternshipDuration(initialData.internshipDuration || '');
      setNotes(initialData.notes || '');
    } else {
      setApplicationId(defaultApplicationId || '');
      setCompensationIsUnpaid(false);
      setCompensationMin('');
      setCompensationMax('');
      setCompensationPeriod('annual');
      setOfferReceivedDate(getLocalToday());
      setAcceptanceDeadline('');
      setJoiningDate('');
      setInternshipDuration('');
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
    if (file) {
      if (!file.name.toLowerCase().endsWith('.pdf')) {
        setError('Offer letter must be a PDF file.');
        return;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        setError('Offer letter exceeds the 20 MB maximum size limit.');
        return;
      }
    }

    const fd = new FormData();
    if (!isEditing) fd.append('applicationId', applicationId);
    fd.append('compensationIsUnpaid', String(compensationIsUnpaid));
    if (!compensationIsUnpaid) {
      if (compensationMin !== '') fd.append('compensationMin', String(compensationMin));
      if (compensationMax !== '') fd.append('compensationMax', String(compensationMax));
    }
    fd.append('compensationPeriod', compensationPeriod);
    if (offerReceivedDate) fd.append('offerReceivedDate', offerReceivedDate);
    if (acceptanceDeadline) fd.append('acceptanceDeadline', acceptanceDeadline);
    if (joiningDate) fd.append('joiningDate', joiningDate);
    if (internshipDuration.trim()) fd.append('internshipDuration', internshipDuration.trim());
    fd.append('notes', notes.trim());
    if (file) fd.append('file', file);

    setSaving(true);
    try {
      const saved = isEditing
        ? await api.updateOffer(initialData.id, fd)
        : await api.createOffer(fd);
      toast({
        variant: 'success',
        title: isEditing ? 'Offer updated' : 'Offer recorded',
        description: `${saved.companyName} — ${saved.jobRole}`,
      });
      onOpenChange(false);
      onSaved?.(saved);
    } catch (err) {
      setError(err.message || 'Could not save offer.');
      toast({ variant: 'error', title: 'Save failed', description: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={isEditing ? 'Edit Offer' : 'Record Offer'}
      description="Store compensation (INR), deadlines, joining details, and the offer letter PDF locally."
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="offer-form" disabled={saving}>
            {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Save Offer'}
          </Button>
        </>
      }
    >
      <form id="offer-form" onSubmit={handleSubmit} className="stack-md">
        {error ? <div className="alert alert-danger">{error}</div> : null}

        <div className="form-grid">
          <Field label="Linked application" required className="full-span">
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

          <Field label="Compensation period">
            <Select
              value={compensationIsUnpaid ? 'unpaid' : compensationPeriod}
              onChange={(e) => {
                if (e.target.value === 'unpaid') {
                  setCompensationIsUnpaid(true);
                } else {
                  setCompensationIsUnpaid(false);
                  setCompensationPeriod(e.target.value);
                }
              }}
            >
              <option value="annual">Annual (INR)</option>
              <option value="monthly">Monthly (INR)</option>
              <option value="unpaid">Unpaid (₹0)</option>
            </Select>
          </Field>

          <Field label="Internship duration (optional)">
            <Input
              value={internshipDuration}
              onChange={(e) => setInternshipDuration(e.target.value)}
              placeholder="e.g. 6 months"
            />
          </Field>

          {!compensationIsUnpaid ? (
            <>
              <Field label="Offered amount / min (INR)">
                <Input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="e.g. 1200000"
                  value={compensationMin}
                  onChange={(e) => setCompensationMin(e.target.value)}
                />
              </Field>
              <Field label="Max amount (optional, INR)">
                <Input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="Leave blank if fixed"
                  value={compensationMax}
                  onChange={(e) => setCompensationMax(e.target.value)}
                />
              </Field>
            </>
          ) : null}

          <Field label="Offer received date">
            <Input
              type="date"
              value={offerReceivedDate}
              onChange={(e) => setOfferReceivedDate(e.target.value)}
            />
          </Field>

          <Field label="Offer acceptance deadline" hint="Generates in-app reminders">
            <Input
              type="date"
              value={acceptanceDeadline}
              onChange={(e) => setAcceptanceDeadline(e.target.value)}
            />
          </Field>

          <Field label="Joining date">
            <Input
              type="date"
              value={joiningDate}
              onChange={(e) => setJoiningDate(e.target.value)}
            />
          </Field>

          <Field label={isEditing ? 'Replace offer letter PDF (optional)' : 'Offer letter PDF (optional, max 20 MB)'}>
            <Input
              type="file"
              accept={PDF_ACCEPT}
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </Field>

          <Field label="Personal notes" className="full-span">
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Bonus details, terms, thoughts before deciding..."
              rows={3}
            />
          </Field>
        </div>
      </form>
    </Dialog>
  );
}
