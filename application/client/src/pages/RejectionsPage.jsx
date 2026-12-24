import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Search, XCircle, Pencil, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { formatDate } from '../lib/format';
import { Button, Input, Select, EmptyState, FileChip } from '../components/ui';
import { RejectionFormModal } from '../components/modals/RejectionFormModal';
import { ConfirmDialog } from '../components/modals/ConfirmDialog';
import { useToast } from '../hooks/useToast';

export function RejectionsPage({ refreshKey, onOpenApplication, onDataChanged }) {
  const { toast } = useToast();
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('newest');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await api.listRejections({ search: search || undefined, sort });
      setItems(list || []);
    } catch (err) {
      setError(err.message || 'Could not load rejections.');
    } finally {
      setLoading(false);
    }
  }, [search, sort]);

  useEffect(() => {
    const t = setTimeout(load, 150);
    return () => clearTimeout(t);
  }, [load, refreshKey]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.deleteRejection(deleteTarget.id);
      toast({ variant: 'success', title: 'Rejection moved to Trash' });
      setDeleteTarget(null);
      load();
      onDataChanged?.();
    } catch (err) {
      toast({ variant: 'error', title: 'Delete failed', description: err.message });
    }
  };

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1 className="page-title">Rejections</h1>
          <p className="page-subtitle">
            Record rejection details, communications, and interview feedback. Linked applications are never automatically deleted.
          </p>
        </div>
        <div className="page-header-actions">
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setEditTarget(null);
              setModalOpen(true);
            }}
          >
            <Plus size={14} /> Record Rejection
          </Button>
        </div>
      </div>

      <div className="toolbar">
        <div className="toolbar-row">
          <div className="input-with-icon toolbar-search">
            <Search size={15} />
            <Input
              placeholder="Search company, role, reason, feedback, or communication..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select className="select-sm" style={{ width: 175 }} value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="newest">Sort: Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="company">Company (A–Z)</option>
          </Select>
        </div>
      </div>

      {error ? <div className="alert alert-danger">{error}</div> : null}

      {!loading && items.length === 0 ? (
        <EmptyState
          icon={XCircle}
          title="No rejections recorded"
          description="Keeping track of feedback and reasons helps strengthen future applications."
          action={
            <Button variant="primary" size="sm" onClick={() => { setEditTarget(null); setModalOpen(true); }}>
              <Plus size={14} /> Record Rejection
            </Button>
          }
        />
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Company & Role</th>
                <th>Rejection Date</th>
                <th>Reason</th>
                <th>Feedback / Communication</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((rj) => (
                <tr key={rj.id}>
                  <td>
                    <button
                      type="button"
                      className="table-company-btn"
                      onClick={() => onOpenApplication?.(rj.applicationId)}
                    >
                      {rj.companyName}
                    </button>
                    <div className="text-xs muted">{rj.jobRole}</div>
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>{formatDate(rj.rejectionDate)}</td>
                  <td>{rj.reason || <span className="muted">Not specified</span>}</td>
                  <td style={{ maxWidth: 340 }}>
                    {rj.interviewFeedback ? (
                      <div className="text-sm secondary">
                        <strong>Feedback:</strong> {rj.interviewFeedback}
                      </div>
                    ) : null}
                    {rj.communicationText ? (
                      <div className="text-xs muted truncate" title={rj.communicationText}>
                        {rj.communicationText}
                      </div>
                    ) : null}
                    {rj.notes ? (
                      <div className="text-xs muted truncate" title={rj.notes}>
                        {rj.notes}
                      </div>
                    ) : null}
                    {rj.communications?.map((c) =>
                      c.file ? (
                        <div key={c.id} style={{ marginTop: 4 }}>
                          <FileChip file={c.file} />
                        </div>
                      ) : null
                    )}
                    {!rj.interviewFeedback && !rj.communicationText && !rj.notes && (!rj.communications || rj.communications.length === 0) ? (
                      <span className="muted">—</span>
                    ) : null}
                  </td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <div className="table-actions">
                      <Button
                        size="icon"
                        variant="ghost"
                        title="Edit rejection"
                        onClick={() => {
                          setEditTarget(rj);
                          setModalOpen(true);
                        }}
                      >
                        <Pencil size={14} />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        title="Move to Trash"
                        style={{ color: 'var(--danger)' }}
                        onClick={() => setDeleteTarget(rj)}
                      >
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <RejectionFormModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        initialData={editTarget}
        onSaved={() => {
          load();
          onDataChanged?.();
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Move rejection record to Trash?"
        description="The rejection record can be restored from Trash. The linked application is unaffected."
        confirmLabel="Move to Trash"
        destructive
        onConfirm={handleDelete}
      />
    </div>
  );
}
