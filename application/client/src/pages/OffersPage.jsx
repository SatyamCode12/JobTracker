import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Search, Award, Pencil, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { formatCompensation, formatDate } from '../lib/format';
import { Button, Input, Select, EmptyState, FileChip, Badge } from '../components/ui';
import { OfferFormModal } from '../components/modals/OfferFormModal';
import { ConfirmDialog } from '../components/modals/ConfirmDialog';
import { useToast } from '../hooks/useToast';

export function OffersPage({ refreshKey, onOpenApplication, onDataChanged }) {
  const { toast } = useToast();
  const [offers, setOffers] = useState([]);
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
      const list = await api.listOffers({ search: search || undefined, sort });
      setOffers(list || []);
    } catch (err) {
      setError(err.message || 'Could not load offers.');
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
      await api.deleteOffer(deleteTarget.id);
      toast({ variant: 'success', title: 'Offer moved to Trash' });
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
          <h1 className="page-title">Offers</h1>
          <p className="page-subtitle">
            Track received offers, INR compensation, acceptance deadlines, joining dates, and offer letter PDFs.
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
            <Plus size={14} /> Record Offer
          </Button>
        </div>
      </div>

      <div className="toolbar">
        <div className="toolbar-row">
          <div className="input-with-icon toolbar-search">
            <Search size={15} />
            <Input
              placeholder="Search offers by company, role, duration, or notes..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select className="select-sm" style={{ width: 185 }} value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="newest">Sort: Received (newest)</option>
            <option value="oldest">Received (oldest)</option>
            <option value="deadline">Acceptance deadline</option>
            <option value="salary_desc">Compensation (high–low)</option>
            <option value="company">Company (A–Z)</option>
          </Select>
        </div>
      </div>

      {error ? <div className="alert alert-danger">{error}</div> : null}

      {!loading && offers.length === 0 ? (
        <EmptyState
          icon={Award}
          title="No offers recorded yet"
          description="Record offers linked to applications to keep offer letters and deadlines organized."
          action={
            <Button variant="primary" size="sm" onClick={() => { setEditTarget(null); setModalOpen(true); }}>
              <Plus size={14} /> Record Offer
            </Button>
          }
        />
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Company & Role</th>
                <th>Compensation (INR)</th>
                <th>Received</th>
                <th>Acceptance Deadline</th>
                <th>Joining Date</th>
                <th>Offer Letter</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {offers.map((o) => (
                <tr key={o.id}>
                  <td>
                    <button
                      type="button"
                      className="table-company-btn"
                      onClick={() => onOpenApplication?.(o.applicationId)}
                    >
                      {o.companyName}
                    </button>
                    <div className="text-xs muted">{o.jobRole}</div>
                    {o.internshipDuration ? (
                      <Badge variant="neutral" style={{ marginTop: 4 }}>{o.internshipDuration}</Badge>
                    ) : null}
                  </td>
                  <td className="font-semibold" style={{ whiteSpace: 'nowrap' }}>
                    {formatCompensation(o)}
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>{formatDate(o.offerReceivedDate)}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{formatDate(o.acceptanceDeadline)}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{formatDate(o.joiningDate)}</td>
                  <td>
                    {o.offerLetterFile ? (
                      <FileChip file={o.offerLetterFile} />
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <div className="table-actions">
                      <Button
                        size="icon"
                        variant="ghost"
                        title="Edit offer"
                        onClick={() => {
                          setEditTarget(o);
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
                        onClick={() => setDeleteTarget(o)}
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

      <OfferFormModal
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
        title="Move offer to Trash?"
        description="The offer and its PDF file will remain preserved and can be restored from Trash."
        confirmLabel="Move to Trash"
        destructive
        onConfirm={handleDelete}
      />
    </div>
  );
}
