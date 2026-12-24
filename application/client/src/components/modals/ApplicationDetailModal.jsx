import React, { useEffect, useState, useCallback } from 'react';
import {
  ExternalLink,
  Pencil,
  Trash2,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Paperclip,
  MessageSquarePlus,
  Award,
  XCircle,
} from 'lucide-react';
import {
  Dialog,
  Button,
  Badge,
  StageBadge,
  PriorityBadge,
  Select,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  FileChip,
  Input,
  Textarea,
  Field,
} from '../ui';
import { PIPELINE_STAGES, ATTACHMENT_ACCEPT } from '../../lib/constants';
import { api } from '../../lib/api';
import {
  formatCompensation,
  formatDate,
  formatDateTime,
  getExternalUrl,
  getLocalToday,
} from '../../lib/format';
import { useToast } from '../../hooks/useToast';
import { FollowUpModal } from './FollowUpModal';
import { OfferFormModal } from './OfferFormModal';
import { RejectionFormModal } from './RejectionFormModal';
import { ConfirmDialog } from './ConfirmDialog';

export function ApplicationDetailModal({
  open,
  onOpenChange,
  applicationId,
  onEdit,
  onChanged,
}) {
  const { toast } = useToast();
  const [app, setApp] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Sub-modals
  const [followUpOpen, setFollowUpOpen] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [offerOpen, setOfferOpen] = useState(false);
  const [rejectionOpen, setRejectionOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  // Communication form state
  const [commSubject, setCommSubject] = useState('');
  const [commEmail, setCommEmail] = useState('');
  const [commDate, setCommDate] = useState(getLocalToday());
  const [commBody, setCommBody] = useState('');
  const [commFile, setCommFile] = useState(null);
  const [commSaving, setCommSaving] = useState(false);

  // Attachment form state
  const [attFile, setAttFile] = useState(null);
  const [attLabel, setAttLabel] = useState('');
  const [attSaving, setAttSaving] = useState(false);

  const load = useCallback(async () => {
    if (!applicationId) return;
    setLoading(true);
    setError('');
    try {
      const data = await api.getApplication(applicationId);
      setApp(data);
    } catch (err) {
      setError(err.message || 'Failed to load application details.');
    } finally {
      setLoading(false);
    }
  }, [applicationId]);

  useEffect(() => {
    if (open && applicationId) {
      load();
    }
  }, [open, applicationId, load]);

  const handleStageChange = async (newStage) => {
    if (!app) return;
    try {
      const updated = await api.changeApplicationStage(app.id, newStage);
      setApp(updated);
      toast({ variant: 'success', title: 'Stage updated', description: `${app.companyName} → ${newStage}` });
      onChanged?.();
    } catch (err) {
      toast({ variant: 'error', title: 'Stage update failed', description: err.message });
    }
  };

  const handleCompleteFollowUp = async (fu) => {
    try {
      await api.completeFollowUp(fu.id);
      toast({ variant: 'success', title: 'Follow-up marked completed' });
      await load();
      onChanged?.();
    } catch (err) {
      toast({ variant: 'error', title: 'Action failed', description: err.message });
    }
  };

  const handleAddComm = async (e) => {
    e.preventDefault();
    if (!app) return;
    if (!commSubject.trim() && !commBody.trim() && !commFile) {
      toast({ variant: 'warning', title: 'Add a subject, note, or file attachment.' });
      return;
    }
    setCommSaving(true);
    try {
      const fd = new FormData();
      fd.append('applicationId', app.id);
      fd.append('communicationDate', commDate || getLocalToday());
      if (commEmail.trim()) fd.append('contactEmail', commEmail.trim());
      if (commSubject.trim()) fd.append('subject', commSubject.trim());
      if (commBody.trim()) fd.append('body', commBody.trim());
      if (commFile) fd.append('file', commFile);
      await api.createCommunication(fd);
      setCommSubject('');
      setCommEmail('');
      setCommBody('');
      setCommFile(null);
      toast({ variant: 'success', title: 'Communication saved' });
      await load();
      onChanged?.();
    } catch (err) {
      toast({ variant: 'error', title: 'Failed to save communication', description: err.message });
    } finally {
      setCommSaving(false);
    }
  };

  const handleAddAttachment = async (e) => {
    e.preventDefault();
    if (!app || !attFile) return;
    setAttSaving(true);
    try {
      const fd = new FormData();
      fd.append('file', attFile);
      if (attLabel.trim()) fd.append('label', attLabel.trim());
      await api.uploadAttachment(app.id, fd);
      setAttFile(null);
      setAttLabel('');
      toast({ variant: 'success', title: 'Attachment uploaded' });
      await load();
    } catch (err) {
      toast({ variant: 'error', title: 'Upload failed', description: err.message });
    } finally {
      setAttSaving(false);
    }
  };

  const handleSoftDelete = async () => {
    if (!app) return;
    try {
      await api.deleteApplication(app.id);
      toast({ variant: 'success', title: 'Moved to Trash', description: `${app.companyName} — ${app.jobRole}` });
      setDeleteOpen(false);
      onOpenChange(false);
      onChanged?.();
    } catch (err) {
      toast({ variant: 'error', title: 'Delete failed', description: err.message });
    }
  };

  const companyUrl = getExternalUrl(app?.companyWebsite);
  const submitUrl = getExternalUrl(app?.applicationUrl);

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={onOpenChange}
        title={app ? `${app.companyName} — ${app.jobRole}` : 'Application Details'}
        description={
          app ? `${app.jobTypeName || 'Unspecified type'}${app.location ? ` • ${app.location}` : ''}` : ''
        }
        size="xl"
        footer={
          app ? (
            <div className="row-between" style={{ width: '100%' }}>
              <Button variant="ghost" style={{ color: 'var(--danger)' }} onClick={() => setDeleteOpen(true)}>
                <Trash2 size={14} /> Move to Trash
              </Button>
              <div className="row-flex">
                <Button variant="outline" onClick={() => { setRescheduleTarget(null); setFollowUpOpen(true); }}>
                  <CalendarPlus size={14} /> Follow-up
                </Button>
                <Button variant="outline" onClick={() => { onOpenChange(false); onEdit?.(app); }}>
                  <Pencil size={14} /> Edit
                </Button>
                <Button variant="primary" onClick={() => onOpenChange(false)}>
                  Close
                </Button>
              </div>
            </div>
          ) : null
        }
      >
        {loading && !app ? (
          <div className="muted" style={{ padding: 30, textAlign: 'center' }}>Loading application...</div>
        ) : error ? (
          <div className="alert alert-danger">{error}</div>
        ) : app ? (
          <div className="stack-md">
            {/* Stage quick control */}
            <div className="row-between" style={{ padding: '10px 14px', background: 'var(--surface-subtle)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
              <div className="row-flex">
                <StageBadge stage={app.stage} />
                <PriorityBadge priority={app.priority} />
                {app.overdueFollowUpCount > 0 ? (
                  <Badge variant="danger">{app.overdueFollowUpCount} overdue follow-up</Badge>
                ) : null}
              </div>
              <div className="row-flex">
                <span className="text-xs muted">Change stage:</span>
                <Select
                  className="select-sm"
                  style={{ width: 190 }}
                  value={app.stage}
                  onChange={(e) => handleStageChange(e.target.value)}
                >
                  {PIPELINE_STAGES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </Select>
              </div>
            </div>

            <Tabs defaultValue="overview">
              <TabsList>
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="follow_ups">Follow-ups ({app.followUps?.length || 0})</TabsTrigger>
                <TabsTrigger value="outcomes">
                  Offers & Rejections ({(app.offers?.length || 0) + (app.rejections?.length || 0)})
                </TabsTrigger>
                <TabsTrigger value="comms">
                  Comms & Files ({(app.communications?.length || 0) + (app.attachments?.length || 0)})
                </TabsTrigger>
                <TabsTrigger value="history">Activity ({app.activity?.length || 0})</TabsTrigger>
              </TabsList>

              <TabsContent value="overview">
                <div className="detail-grid">
                  <div>
                    <div className="detail-field-label">Company</div>
                    <div className="detail-field-value font-medium">{app.companyName}</div>
                  </div>
                  <div>
                    <div className="detail-field-label">Role</div>
                    <div className="detail-field-value font-medium">{app.jobRole}</div>
                  </div>
                  <div>
                    <div className="detail-field-label">Category</div>
                    <div className="detail-field-value">{app.jobTypeName || '—'}</div>
                  </div>
                  <div>
                    <div className="detail-field-label">Location / Remote</div>
                    <div className="detail-field-value">{app.location || '—'}</div>
                  </div>
                  <div>
                    <div className="detail-field-label">Date Applied</div>
                    <div className="detail-field-value">{formatDate(app.dateApplied)}</div>
                  </div>
                  <div>
                    <div className="detail-field-label">Application Deadline</div>
                    <div className="detail-field-value">{formatDate(app.deadline)}</div>
                  </div>
                  <div>
                    <div className="detail-field-label">Compensation (INR)</div>
                    <div className="detail-field-value font-medium">{formatCompensation(app)}</div>
                  </div>
                  <div>
                    <div className="detail-field-label">Source</div>
                    <div className="detail-field-value">{app.source || '—'}</div>
                  </div>
                  <div>
                    <div className="detail-field-label">Recruiter / HR Email</div>
                    <div className="detail-field-value">{app.recruiterEmail || '—'}</div>
                  </div>
                  <div>
                    <div className="detail-field-label">Links</div>
                    <div className="detail-field-value row-flex">
                      {companyUrl ? (
                        <a href={companyUrl} target="_blank" rel="noopener noreferrer" className="link-btn row-flex" style={{ gap: 4 }}>
                          Company site <ExternalLink size={12} />
                        </a>
                      ) : null}
                      {submitUrl ? (
                        <a href={submitUrl} target="_blank" rel="noopener noreferrer" className="link-btn row-flex" style={{ gap: 4 }}>
                          Application URL <ExternalLink size={12} />
                        </a>
                      ) : null}
                      {!companyUrl && !submitUrl ? <span className="muted">—</span> : null}
                    </div>
                  </div>
                </div>

                {app.resumes && app.resumes.length > 0 ? (
                  <div className="detail-section">
                    <div className="detail-field-label">Linked Resume Version(s)</div>
                    <div className="stack-sm">
                      {app.resumes.map((r) => (
                        <div key={r.id} className="record-item-card">
                          <div className="row-between">
                            <div>
                              <strong>{r.name}</strong> <Badge>{r.versionLabel}</Badge>{' '}
                              {r.deletedAt ? <Badge variant="danger">In Trash</Badge> : null}
                            </div>
                            <FileChip file={{ id: r.fileId, originalName: r.originalName, sizeBytes: r.sizeBytes }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {app.linkedWishlistItems && app.linkedWishlistItems.length > 0 ? (
                  <div className="detail-section">
                    <div className="detail-field-label">Converted From Wishlist</div>
                    <div className="row-flex">
                      {app.linkedWishlistItems.map((w) => (
                        <Badge key={w.id} variant="neutral">
                          {w.companyName} — {w.jobRole} ({w.priority})
                        </Badge>
                      ))}
                    </div>
                  </div>
                ) : null}

                {app.jobDescription ? (
                  <div className="detail-section">
                    <div className="detail-field-label">Job Description</div>
                    <div className="text-sm secondary" style={{ whiteSpace: 'pre-wrap' }}>{app.jobDescription}</div>
                  </div>
                ) : null}

                {app.notes ? (
                  <div className="detail-section">
                    <div className="detail-field-label">Personal Notes</div>
                    <div className="text-sm secondary" style={{ whiteSpace: 'pre-wrap' }}>{app.notes}</div>
                  </div>
                ) : null}
              </TabsContent>

              <TabsContent value="follow_ups">
                <div className="stack-sm">
                  <div className="row-between">
                    <span className="text-sm muted">Multiple follow-ups are preserved with full history.</span>
                    <Button size="sm" variant="primary" onClick={() => { setRescheduleTarget(null); setFollowUpOpen(true); }}>
                      <CalendarPlus size={14} /> Schedule Follow-up
                    </Button>
                  </div>
                  {(!app.followUps || app.followUps.length === 0) ? (
                    <div className="muted text-sm" style={{ padding: 20, textAlign: 'center' }}>
                      No follow-ups scheduled for this application.
                    </div>
                  ) : (
                    app.followUps.map((fu) => (
                      <div key={fu.id} className="record-item-card">
                        <div className="record-item-header">
                          <div className="row-flex">
                            <strong>{formatDate(fu.scheduledDate)}</strong>
                            {fu.status === 'completed' ? (
                              <Badge variant="success"><CheckCircle2 size={11} /> Completed</Badge>
                            ) : fu.isOverdue ? (
                              <Badge variant="danger"><Clock size={11} /> Overdue</Badge>
                            ) : (
                              <Badge variant="info">Pending</Badge>
                            )}
                            {fu.rescheduleCount > 0 ? (
                              <span className="text-xs muted">
                                Rescheduled {fu.rescheduleCount}× (from {formatDate(fu.rescheduledFromDate)})
                              </span>
                            ) : null}
                          </div>
                          {fu.status === 'pending' ? (
                            <div className="row-flex" style={{ gap: 6 }}>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => { setRescheduleTarget({ ...fu, companyName: app.companyName, jobRole: app.jobRole }); setFollowUpOpen(true); }}
                              >
                                Reschedule
                              </Button>
                              <Button size="sm" variant="primary" onClick={() => handleCompleteFollowUp(fu)}>
                                Mark Completed
                              </Button>
                            </div>
                          ) : (
                            <span className="text-xs muted">Done {formatDateTime(fu.completedAt)}</span>
                          )}
                        </div>
                        {fu.notes ? <div className="text-sm secondary" style={{ whiteSpace: 'pre-wrap' }}>{fu.notes}</div> : null}
                      </div>
                    ))
                  )}
                </div>
              </TabsContent>

              <TabsContent value="outcomes">
                <div className="stack-md">
                  <div className="stack-sm">
                    <div className="row-between">
                      <strong>Offers ({app.offers?.length || 0})</strong>
                      <Button size="sm" variant="outline" onClick={() => setOfferOpen(true)}>
                        <Award size={14} /> Record Offer
                      </Button>
                    </div>
                    {(!app.offers || app.offers.length === 0) ? (
                      <div className="muted text-sm">No offers recorded.</div>
                    ) : (
                      app.offers.map((o) => (
                        <div key={o.id} className="record-item-card">
                          <div className="row-between">
                            <strong>{formatCompensation(o)}</strong>
                            <span className="text-xs muted">Received: {formatDate(o.offerReceivedDate)}</span>
                          </div>
                          <div className="row-flex text-xs secondary">
                            <span>Acceptance deadline: <strong>{formatDate(o.acceptanceDeadline)}</strong></span>
                            <span>• Joining: <strong>{formatDate(o.joiningDate)}</strong></span>
                            {o.internshipDuration ? <span>• Duration: <strong>{o.internshipDuration}</strong></span> : null}
                          </div>
                          {o.notes ? <div className="text-sm secondary">{o.notes}</div> : null}
                          {o.offerLetterFile ? <FileChip file={o.offerLetterFile} /> : null}
                        </div>
                      ))
                    )}
                  </div>

                  <div className="separator" />

                  <div className="stack-sm">
                    <div className="row-between">
                      <strong>Rejections ({app.rejections?.length || 0})</strong>
                      <Button size="sm" variant="outline" onClick={() => setRejectionOpen(true)}>
                        <XCircle size={14} /> Record Rejection
                      </Button>
                    </div>
                    {(!app.rejections || app.rejections.length === 0) ? (
                      <div className="muted text-sm">No rejections recorded.</div>
                    ) : (
                      app.rejections.map((rj) => (
                        <div key={rj.id} className="record-item-card">
                          <div className="row-between">
                            <Badge variant="danger">Rejected on {formatDate(rj.rejectionDate)}</Badge>
                            {rj.reason ? <span className="text-xs secondary">Reason: {rj.reason}</span> : null}
                          </div>
                          {rj.interviewFeedback ? (
                            <div className="text-sm secondary"><strong>Feedback:</strong> {rj.interviewFeedback}</div>
                          ) : null}
                          {rj.communicationText ? (
                            <div className="text-xs secondary" style={{ whiteSpace: 'pre-wrap' }}>{rj.communicationText}</div>
                          ) : null}
                          {rj.notes ? <div className="text-xs muted">{rj.notes}</div> : null}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="comms">
                <div className="stack-md">
                  {/* Manual Communication Log */}
                  <div className="stack-sm">
                    <strong>Manual Communications</strong>
                    <form onSubmit={handleAddComm} className="record-item-card stack-sm">
                      <div className="form-grid" style={{ gap: 8 }}>
                        <Input placeholder="Subject" value={commSubject} onChange={(e) => setCommSubject(e.target.value)} />
                        <Input placeholder="Contact email" type="email" value={commEmail} onChange={(e) => setCommEmail(e.target.value)} />
                        <Input type="date" value={commDate} onChange={(e) => setCommDate(e.target.value)} />
                        <Input type="file" accept={ATTACHMENT_ACCEPT} onChange={(e) => setCommFile(e.target.files?.[0] || null)} />
                        <Textarea
                          className="full-span"
                          rows={2}
                          placeholder="Manually record email content or HR notes (PDF, PNG, JPG, JPEG, TXT max 20 MB)"
                          value={commBody}
                          onChange={(e) => setCommBody(e.target.value)}
                        />
                      </div>
                      <div className="row-flex" style={{ justifyContent: 'flex-end' }}>
                        <Button size="sm" variant="primary" type="submit" disabled={commSaving}>
                          <MessageSquarePlus size={14} /> {commSaving ? 'Saving...' : 'Log Communication'}
                        </Button>
                      </div>
                    </form>

                    {(app.communications || []).map((c) => (
                      <div key={c.id} className="record-item-card">
                        <div className="row-between">
                          <strong>{c.subject || 'Communication Note'}</strong>
                          <span className="text-xs muted">{formatDate(c.communicationDate)}</span>
                        </div>
                        {c.contactEmail ? <div className="text-xs muted">{c.contactEmail}</div> : null}
                        {c.body ? <div className="text-sm secondary" style={{ whiteSpace: 'pre-wrap' }}>{c.body}</div> : null}
                        {c.file ? <FileChip file={c.file} /> : null}
                      </div>
                    ))}
                  </div>

                  <div className="separator" />

                  {/* General Attachments */}
                  <div className="stack-sm">
                    <strong>General Attachments</strong>
                    <form onSubmit={handleAddAttachment} className="row-flex" style={{ alignItems: 'flex-end' }}>
                      <Field label="Label (optional)" style={{ flex: 1 }}>
                        <Input placeholder="e.g. Portfolio PDF" value={attLabel} onChange={(e) => setAttLabel(e.target.value)} />
                      </Field>
                      <Field label="File (PDF, PNG, JPG, JPEG, TXT — max 20 MB)" style={{ flex: 1 }}>
                        <Input type="file" accept={ATTACHMENT_ACCEPT} onChange={(e) => setAttFile(e.target.files?.[0] || null)} required />
                      </Field>
                      <Button size="sm" variant="secondary" type="submit" disabled={attSaving || !attFile}>
                        <Paperclip size={14} /> {attSaving ? 'Uploading...' : 'Attach'}
                      </Button>
                    </form>
                    {(app.attachments || []).map((att) => (
                      <div key={att.id} className="row-between record-item-card">
                        <span className="text-sm font-medium">{att.label || att.originalName}</span>
                        <FileChip file={{ id: att.fileId, originalName: att.originalName, sizeBytes: att.sizeBytes }} />
                      </div>
                    ))}
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="history">
                {(!app.activity || app.activity.length === 0) ? (
                  <div className="muted text-sm" style={{ padding: 20, textAlign: 'center' }}>No activity recorded yet.</div>
                ) : (
                  <div className="activity-list">
                    {app.activity.map((ev) => (
                      <div key={ev.id} className="activity-item">
                        <div>{ev.summary}</div>
                        <span className="activity-time">{formatDateTime(ev.createdAt)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </div>
        ) : null}
      </Dialog>

      <FollowUpModal
        open={followUpOpen}
        onOpenChange={setFollowUpOpen}
        defaultApplicationId={app?.id || ''}
        rescheduleRecord={rescheduleTarget}
        onSaved={async () => {
          await load();
          onChanged?.();
        }}
      />

      <OfferFormModal
        open={offerOpen}
        onOpenChange={setOfferOpen}
        defaultApplicationId={app?.id || ''}
        onSaved={async () => {
          await load();
          onChanged?.();
        }}
      />

      <RejectionFormModal
        open={rejectionOpen}
        onOpenChange={setRejectionOpen}
        defaultApplicationId={app?.id || ''}
        onSaved={async () => {
          await load();
          onChanged?.();
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Move application to Trash?"
        description="The application and its linked history will be preserved and can be restored anytime from Trash."
        confirmLabel="Move to Trash"
        destructive
        onConfirm={handleSoftDelete}
      />
    </>
  );
}
