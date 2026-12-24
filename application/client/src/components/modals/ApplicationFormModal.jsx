import React, { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Dialog, Button, Field, Input, Select, Textarea } from '../ui';
import { PIPELINE_STAGES } from '../../lib/constants';
import { api } from '../../lib/api';
import { useToast } from '../../hooks/useToast';

function buildInitialState(initialData, prefillFromWishlist) {
  if (initialData) {
    let compMode = 'undisclosed';
    if (initialData.compensationIsUnpaid) compMode = 'unpaid';
    else if (!initialData.compensationUndisclosed) compMode = 'paid';

    return {
      companyName: initialData.companyName || '',
      jobRole: initialData.jobRole || '',
      jobTypeId: initialData.jobTypeId || '',
      location: initialData.location || '',
      stage: initialData.stage || 'Saved / Interested',
      priority: initialData.priority || '',
      dateApplied: initialData.dateApplied || '',
      deadline: initialData.deadline || '',
      compMode,
      compensationMin: initialData.compensationMin ?? '',
      compensationMax: initialData.compensationMax ?? '',
      compensationPeriod: initialData.compensationPeriod || 'monthly',
      recruiterEmail: initialData.recruiterEmail || '',
      companyWebsite: initialData.companyWebsite || '',
      applicationUrl: initialData.applicationUrl || '',
      source: initialData.source || '',
      resumeId: initialData.resumeUsed?.id || '',
      jobDescription: initialData.jobDescription || '',
      notes: initialData.notes || '',
      wishlistItemId: '',
    };
  }
  if (prefillFromWishlist) {
    return {
      companyName: prefillFromWishlist.companyName || '',
      jobRole: prefillFromWishlist.jobRole || '',
      jobTypeId: '',
      location: prefillFromWishlist.location || '',
      stage: 'Saved / Interested',
      priority: prefillFromWishlist.priority || '',
      dateApplied: '',
      deadline: prefillFromWishlist.deadline || '',
      compMode: 'undisclosed',
      compensationMin: '',
      compensationMax: '',
      compensationPeriod: 'monthly',
      recruiterEmail: prefillFromWishlist.contactInfo && prefillFromWishlist.contactInfo.includes('@')
        ? prefillFromWishlist.contactInfo
        : '',
      companyWebsite: prefillFromWishlist.websiteUrl || '',
      applicationUrl: '',
      source: 'Opportunity Wishlist',
      resumeId: '',
      jobDescription: '',
      notes: prefillFromWishlist.notes
        ? `${prefillFromWishlist.notes}${
            prefillFromWishlist.contactInfo && !prefillFromWishlist.contactInfo.includes('@')
              ? `\nContact: ${prefillFromWishlist.contactInfo}`
              : ''
          }`
        : prefillFromWishlist.contactInfo && !prefillFromWishlist.contactInfo.includes('@')
        ? `Contact: ${prefillFromWishlist.contactInfo}`
        : '',
      wishlistItemId: prefillFromWishlist.id || '',
    };
  }
  return {
    companyName: '',
    jobRole: '',
    jobTypeId: '',
    location: '',
    stage: 'Saved / Interested',
    priority: '',
    dateApplied: '',
    deadline: '',
    compMode: 'undisclosed',
    compensationMin: '',
    compensationMax: '',
    compensationPeriod: 'monthly',
    recruiterEmail: '',
    companyWebsite: '',
    applicationUrl: '',
    source: '',
    resumeId: '',
    jobDescription: '',
    notes: '',
    wishlistItemId: '',
  };
}

export function ApplicationFormModal({
  open,
  onOpenChange,
  initialData = null,
  prefillFromWishlist = null,
  onSaved,
}) {
  const { toast } = useToast();
  const isEditing = Boolean(initialData?.id);
  const isConverting = Boolean(!isEditing && prefillFromWishlist?.id);

  const [form, setForm] = useState(() => buildInitialState(initialData, prefillFromWishlist));
  const [jobTypes, setJobTypes] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [duplicates, setDuplicates] = useState([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(buildInitialState(initialData, prefillFromWishlist));
    setError('');
    setDuplicates([]);
    Promise.all([api.listJobTypes(), api.listResumes()])
      .then(([jt, rs]) => {
        setJobTypes(jt || []);
        setResumes(rs || []);
      })
      .catch(() => {
        // leave empty lists on failure
      });
  }, [open, initialData, prefillFromWishlist]);

  // Duplicate detection warning when company + role match existing applications.
  useEffect(() => {
    if (!open) return;
    const comp = form.companyName.trim();
    const role = form.jobRole.trim();
    if (comp.length < 2 || role.length < 2) {
      setDuplicates([]);
      return;
    }
    const timer = setTimeout(() => {
      api
        .checkDuplicates({
          companyName: comp,
          jobRole: role,
          excludeId: isEditing ? initialData.id : undefined,
        })
        .then((res) => setDuplicates(res || []))
        .catch(() => setDuplicates([]));
    }, 300);
    return () => clearTimeout(timer);
  }, [open, form.companyName, form.jobRole, isEditing, initialData?.id]);

  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.companyName.trim()) {
      setError('Company name is required.');
      return;
    }
    if (!form.jobRole.trim()) {
      setError('Job / internship role is required.');
      return;
    }

    const payload = {
      companyName: form.companyName.trim(),
      jobRole: form.jobRole.trim(),
      jobTypeId: form.jobTypeId || null,
      location: form.location.trim() || null,
      stage: form.stage,
      priority: form.priority || null,
      dateApplied: form.dateApplied || null,
      deadline: form.deadline || null,
      compensationIsUnpaid: form.compMode === 'unpaid',
      compensationUndisclosed: form.compMode === 'undisclosed',
      compensationMin: form.compMode === 'paid' && form.compensationMin !== '' ? Number(form.compensationMin) : null,
      compensationMax: form.compMode === 'paid' && form.compensationMax !== '' ? Number(form.compensationMax) : null,
      compensationPeriod: form.compMode === 'paid' || form.compMode === 'unpaid' ? form.compensationPeriod : null,
      recruiterEmail: form.recruiterEmail.trim() || null,
      companyWebsite: form.companyWebsite.trim() || null,
      applicationUrl: form.applicationUrl.trim() || null,
      source: form.source.trim() || null,
      resumeId: form.resumeId || null,
      jobDescription: form.jobDescription.trim() || null,
      notes: form.notes.trim() || null,
      ...(form.wishlistItemId ? { wishlistItemId: form.wishlistItemId } : {}),
    };

    setSaving(true);
    try {
      const saved = isEditing
        ? await api.updateApplication(initialData.id, payload)
        : await api.createApplication(payload);

      toast({
        variant: 'success',
        title: isEditing
          ? 'Application updated'
          : isConverting
          ? 'Wishlist idea converted to application'
          : 'Application created',
        description: `${saved.companyName} — ${saved.jobRole}`,
      });
      onOpenChange(false);
      onSaved?.(saved);
    } catch (err) {
      // Never close form or clear entered information on failure.
      setError(err.message || 'Could not save application.');
      toast({ variant: 'error', title: 'Save failed', description: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={
        isEditing
          ? 'Edit Application'
          : isConverting
          ? 'Convert Wishlist Idea to Application'
          : 'New Application'
      }
      description={
        isConverting
          ? 'Review and edit the prefilled fields. Confirming creates a new application and keeps the original wishlist entry intact.'
          : 'Track company details, pipeline stage, deadlines, compensation (INR), and linked resume version.'
      }
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="application-form" disabled={saving}>
            {saving
              ? 'Saving...'
              : isEditing
              ? 'Save Changes'
              : isConverting
              ? 'Confirm & Create Application'
              : 'Create Application'}
          </Button>
        </>
      }
    >
      <form id="application-form" onSubmit={handleSubmit} className="stack-md">
        {error ? <div className="alert alert-danger">{error}</div> : null}

        {duplicates.length > 0 ? (
          <div className="alert alert-warning">
            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <div className="font-semibold">Possible duplicate detected</div>
              <div className="text-xs" style={{ marginTop: 2 }}>
                A similar application already exists:{' '}
                {duplicates.map((d) => `${d.companyName} — ${d.jobRole} (${d.stage})`).join('; ')}.
                You may still proceed if this is a separate record.
              </div>
            </div>
          </div>
        ) : null}

        <div className="form-grid">
          <Field label="Company name" required>
            <Input
              value={form.companyName}
              onChange={(e) => set('companyName', e.target.value)}
              placeholder="e.g. Razorpay"
              required
            />
          </Field>

          <Field label="Job / internship role" required>
            <Input
              value={form.jobRole}
              onChange={(e) => set('jobRole', e.target.value)}
              placeholder="e.g. Software Engineering Intern"
              required
            />
          </Field>

          <Field label="Pipeline stage" required>
            <Select value={form.stage} onChange={(e) => set('stage', e.target.value)}>
              {PIPELINE_STAGES.map((stage) => (
                <option key={stage} value={stage}>
                  {stage}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Job / internship type">
            <Select value={form.jobTypeId} onChange={(e) => set('jobTypeId', e.target.value)}>
              <option value="">Not specified</option>
              {jobTypes.map((jt) => (
                <option key={jt.id} value={jt.id}>
                  {jt.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Location / Remote">
            <Input
              value={form.location}
              onChange={(e) => set('location', e.target.value)}
              placeholder="e.g. Bengaluru / Remote"
            />
          </Field>

          <Field label="Priority (optional)">
            <Select value={form.priority} onChange={(e) => set('priority', e.target.value)}>
              <option value="">None</option>
              <option value="Important">Important</option>
              <option value="Normal">Normal</option>
            </Select>
          </Field>

          <Field label="Date applied" hint="Leave empty if not yet submitted">
            <Input
              type="date"
              value={form.dateApplied}
              onChange={(e) => set('dateApplied', e.target.value)}
            />
          </Field>

          <Field label="Application deadline" hint="Optional">
            <Input
              type="date"
              value={form.deadline}
              onChange={(e) => set('deadline', e.target.value)}
            />
          </Field>

          <Field label="Compensation (INR)" className="full-span">
            <div className="form-grid" style={{ gap: 10 }}>
              <Select value={form.compMode} onChange={(e) => set('compMode', e.target.value)}>
                <option value="undisclosed">Undisclosed</option>
                <option value="paid">Paid (INR range)</option>
                <option value="unpaid">Unpaid (₹0)</option>
              </Select>

              {form.compMode !== 'undisclosed' ? (
                <Select
                  value={form.compensationPeriod}
                  onChange={(e) => set('compensationPeriod', e.target.value)}
                >
                  <option value="monthly">Monthly</option>
                  <option value="annual">Annual</option>
                </Select>
              ) : (
                <div />
              )}

              {form.compMode === 'paid' ? (
                <>
                  <Input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="Minimum (₹)"
                    value={form.compensationMin}
                    onChange={(e) => set('compensationMin', e.target.value)}
                  />
                  <Input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="Maximum (₹)"
                    value={form.compensationMax}
                    onChange={(e) => set('compensationMax', e.target.value)}
                  />
                </>
              ) : null}
            </div>
          </Field>

          <Field label="Resume used" hint="Manual selection showing name and version">
            <Select value={form.resumeId} onChange={(e) => set('resumeId', e.target.value)}>
              <option value="">None selected</option>
              {resumes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} — {r.versionLabel}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Where opportunity was found">
            <Input
              value={form.source}
              onChange={(e) => set('source', e.target.value)}
              placeholder="e.g. Company Careers, LinkedIn, Referral"
            />
          </Field>

          <Field label="Recruiter / HR email">
            <Input
              type="email"
              value={form.recruiterEmail}
              onChange={(e) => set('recruiterEmail', e.target.value)}
              placeholder="recruiter@company.com"
            />
          </Field>

          <Field label="Company website">
            <Input
              type="url"
              value={form.companyWebsite}
              onChange={(e) => set('companyWebsite', e.target.value)}
              placeholder="https://company.com"
            />
          </Field>

          <Field label="Application submission URL" className="full-span">
            <Input
              type="url"
              value={form.applicationUrl}
              onChange={(e) => set('applicationUrl', e.target.value)}
              placeholder="https://careers.company.com/jobs/..."
            />
          </Field>

          <Field label="Job description" className="full-span">
            <Textarea
              value={form.jobDescription}
              onChange={(e) => set('jobDescription', e.target.value)}
              placeholder="Paste role responsibilities or requirements..."
              rows={3}
            />
          </Field>

          <Field label="Personal notes" className="full-span">
            <Textarea
              value={form.notes}
              onChange={(e) => set('notes', e.target.value)}
              placeholder="Prep ideas, referral details, key highlights..."
              rows={3}
            />
          </Field>
        </div>
      </form>
    </Dialog>
  );
}
