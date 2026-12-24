import React, { useEffect, useState, useCallback } from 'react';
import { Trash2, RotateCcw } from 'lucide-react';
import { api } from '../lib/api';
import { formatDateTime } from '../lib/format';
import { Button, Badge, EmptyState } from '../components/ui';
import { ConfirmDialog } from '../components/modals/ConfirmDialog';
import { useToast } from '../hooks/useToast';

const TYPE_LABELS = {
  application: 'Application',
  wishlist: 'Wishlist Item',
  resume: 'Resume',
  follow_up: 'Follow-up',
  offer: 'Offer',
  rejection: 'Rejection',
  communication: 'Communication',
};

export function TrashPage({ refreshKey, onDataChanged }) {
  const { toast } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [permTarget, setPermTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await api.listTrash();
      setItems(list || []);
    } catch (err) {
      setError(err.message || 'Could not load Trash.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const handleRestore = async (item) => {
    try {
      await api.restoreTrashItem(item.id);
      toast({ variant: 'success', title: 'Record restored', description: item.label });
      load();
      onDataChanged?.();
    } catch (err) {
      toast({ variant: 'error', title: 'Restore failed', description: err.message });
    }
  };

  const handlePermanentDelete = async () => {
    if (!permTarget) return;
    setDeleting(true);
    try {
      await api.permanentlyDeleteTrashItem(permTarget.id);
      toast({ variant: 'success', title: 'Permanently deleted', description: permTarget.label });
      setPermTarget(null);
      load();
      onDataChanged?.();
    } catch (err) {
      toast({ variant: 'error', title: 'Permanent deletion failed', description: err.message });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1 className="page-title">Trash</h1>
          <p className="page-subtitle">
            Soft-deleted records remain safely here until restored or permanently deleted. Associated shared documents are never deleted while still referenced.
          </p>
        </div>
      </div>

      {error ? <div className="alert alert-danger">{error}</div> : null}

      {!loading && items.length === 0 ? (
        <EmptyState
          icon={Trash2}
          title="Trash is empty"
          description="Deleted applications, resumes, offers, rejections, follow-ups, and wishlist ideas appear here."
        />
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Record</th>
                <th>Deleted At</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <Badge variant="neutral">{TYPE_LABELS[item.entityType] || item.entityType}</Badge>
                  </td>
                  <td className="font-medium">{item.label}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(item.deletedAt)}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <div className="table-actions">
                      <Button size="sm" variant="outline" onClick={() => handleRestore(item)}>
                        <RotateCcw size={13} /> Restore
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        style={{ color: 'var(--danger)' }}
                        onClick={() => setPermTarget(item)}
                      >
                        <Trash2 size={13} /> Delete Permanently
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(permTarget)}
        onOpenChange={(open) => !open && setPermTarget(null)}
        title="Permanently delete this record?"
        description={
          permTarget
            ? `"${permTarget.label}" will be permanently removed from SQLite. This cannot be undone. Files still referenced elsewhere remain protected.`
            : ''
        }
        confirmLabel="Delete Permanently"
        destructive
        loading={deleting}
        onConfirm={handlePermanentDelete}
      />
    </div>
  );
}
