import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Filter,
  Eye,
  Pencil,
  CalendarPlus,
  Trash2,
  Briefcase,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { PIPELINE_STAGES } from '../lib/constants';
import { formatCompensation, formatDate } from '../lib/format';
import {
  Button,
  Input,
  Select,
  StageBadge,
  PriorityBadge,
  EmptyState,
  Pagination,
} from '../components/ui';
import { ApplicationFormModal } from '../components/modals/ApplicationFormModal';
import { FollowUpModal } from '../components/modals/FollowUpModal';
import { ConfirmDialog } from '../components/modals/ConfirmDialog';
import { useToast } from '../hooks/useToast';

export function ApplicationsPage({ refreshKey, onOpenApplication, onDataChanged }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useToast();

  // Initialize filters from URL params (preserves filters when returning or clicking dashboard cards)
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [stage, setStage] = useState(searchParams.get('stage') || '');
  const [company, setCompany] = useState(searchParams.get('company') || '');
  const [role, setRole] = useState(searchParams.get('role') || '');
  const [jobTypeId, setJobTypeId] = useState(searchParams.get('jobTypeId') || '');
  const [location, setLocation] = useState(searchParams.get('location') || '');
  const [priority, setPriority] = useState(searchParams.get('priority') || '');
  const [dateFrom, setDateFrom] = useState(searchParams.get('dateFrom') || '');
  const [dateTo, setDateTo] = useState(searchParams.get('dateTo') || '');
  const [minComp, setMinComp] = useState(searchParams.get('minComp') || '');
  const [maxComp, setMaxComp] = useState(searchParams.get('maxComp') || '');
  const [compensationType, setCompensationType] = useState(searchParams.get('compensationType') || '');
  const [upcomingDeadlines, setUpcomingDeadlines] = useState(searchParams.get('upcomingDeadlines') === 'true');
  const [sort, setSort] = useState(searchParams.get('sort') || 'newest');
  const [page, setPage] = useState(Number(searchParams.get('page')) || 1);
  const [showFilters, setShowFilters] = useState(false);

  const [jobTypes, setJobTypes] = useState([]);
  const [result, setResult] = useState({ items: [], total: 0, page: 1, pageSize: 50, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modals
  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [followUpAppId, setFollowUpAppId] = useState('');
  const [followUpOpen, setFollowUpOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    api.listJobTypes().then((list) => setJobTypes(list || [])).catch(() => {});
  }, [refreshKey]);

  // Keep local filter state in sync when URL query changes (e.g. clicking dashboard card while already navigating)
  useEffect(() => {
    const spStage = searchParams.get('stage') || '';
    const spDl = searchParams.get('upcomingDeadlines') === 'true';
    const spSort = searchParams.get('sort') || 'newest';
    if (spStage !== stage && searchParams.has('stage')) setStage(spStage);
    if (spDl !== upcomingDeadlines && searchParams.has('upcomingDeadlines')) setUpcomingDeadlines(spDl);
    if (spSort !== sort && searchParams.has('sort')) setSort(spSort);
  }, [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        search: search || undefined,
        stage: stage || undefined,
        company: company || undefined,
        role: role || undefined,
        jobTypeId: jobTypeId || undefined,
        location: location || undefined,
        priority: priority || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        createdFrom: searchParams.get('createdFrom') || undefined,
        createdTo: searchParams.get('createdTo') || undefined,
        minComp: minComp || undefined,
        maxComp: maxComp || undefined,
        compensationType: compensationType || undefined,
        upcomingDeadlines: upcomingDeadlines ? 'true' : undefined,
        sort,
        page,
        pageSize: 50,
      };
      const data = await api.listApplications(params);
      setResult(data);
    } catch (err) {
      setError(err.message || 'Could not load applications.');
    } finally {
      setLoading(false);
    }
  }, [
    search,
    stage,
    company,
    role,
    jobTypeId,
    location,
    priority,
    dateFrom,
    dateTo,
    minComp,
    maxComp,
    compensationType,
    upcomingDeadlines,
    sort,
    page,
    searchParams,
  ]);

  useEffect(() => {
    const timer = setTimeout(load, 150);
    return () => clearTimeout(timer);
  }, [load, refreshKey]);

  const clearFilters = () => {
    setSearch('');
    setStage('');
    setCompany('');
    setRole('');
    setJobTypeId('');
    setLocation('');
    setPriority('');
    setDateFrom('');
    setDateTo('');
    setMinComp('');
    setMaxComp('');
    setCompensationType('');
    setUpcomingDeadlines(false);
    setSort('newest');
    setPage(1);
    setSearchParams({});
  };

  const handleStageChange = async (app, newStage) => {
    try {
      await api.changeApplicationStage(app.id, newStage);
      toast({ variant: 'success', title: 'Stage updated', description: `${app.companyName} → ${newStage}` });
      load();
      onDataChanged?.();
    } catch (err) {
      toast({ variant: 'error', title: 'Update failed', description: err.message });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.deleteApplication(deleteTarget.id);
      toast({
        variant: 'success',
        title: 'Moved to Trash',
        description: `${deleteTarget.companyName} — ${deleteTarget.jobRole}`,
      });
      setDeleteTarget(null);
      load();
      onDataChanged?.();
    } catch (err) {
      toast({ variant: 'error', title: 'Delete failed', description: err.message });
    }
  };

  const activeFilterCount = [
    stage,
    company,
    role,
    jobTypeId,
    location,
    priority,
    dateFrom,
    dateTo,
    minComp,
    maxComp,
    compensationType,
    upcomingDeadlines ? 'yes' : '',
  ].filter(Boolean).length;

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1 className="page-title">Applications</h1>
          <p className="page-subtitle">
            {result.total} total record{result.total === 1 ? '' : 's'} • 50 per page
          </p>
        </div>
        <div className="page-header-actions">
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setEditTarget(null);
              setFormOpen(true);
            }}
          >
            <Plus size={14} /> New Application
          </Button>
        </div>
      </div>

      {/* Section-specific search, filters, and sorting */}
      <div className="toolbar">
        <div className="toolbar-row">
          <div className="input-with-icon toolbar-search">
            <Search size={15} />
            <Input
              placeholder="Search company, role, recruiter email, notes, website, source..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <Select
            className="select-sm"
            style={{ width: 190 }}
            value={stage}
            onChange={(e) => {
              setStage(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by stage"
          >
            <option value="">All stages</option>
            <option value="active">Active stages only</option>
            {PIPELINE_STAGES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </Select>

          <Select
            className="select-sm"
            style={{ width: 175 }}
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            aria-label="Sort applications"
          >
            <option value="newest">Sort: Newest first</option>
            <option value="oldest">Sort: Oldest first</option>
            <option value="company_asc">Company (A–Z)</option>
            <option value="company_desc">Company (Z–A)</option>
            <option value="date_applied_desc">Applied date (newest)</option>
            <option value="date_applied_asc">Applied date (oldest)</option>
            <option value="deadline_asc">Deadline (soonest)</option>
            <option value="deadline_desc">Deadline (latest)</option>
            <option value="salary_desc">Compensation (high–low)</option>
            <option value="salary_asc">Compensation (low–high)</option>
            <option value="priority">Priority (Important first)</option>
          </Select>

          <Button
            size="sm"
            variant={showFilters || activeFilterCount > 0 ? 'secondary' : 'outline'}
            onClick={() => setShowFilters((v) => !v)}
          >
            <Filter size={14} /> Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
          </Button>

          {activeFilterCount > 0 || search ? (
            <Button size="sm" variant="ghost" onClick={clearFilters}>
              <X size={14} /> Clear
            </Button>
          ) : null}
        </div>

        {showFilters ? (
          <div className="filter-grid">
            <Input
              className="input-sm"
              placeholder="Company name..."
              value={company}
              onChange={(e) => { setCompany(e.target.value); setPage(1); }}
            />
            <Input
              className="input-sm"
              placeholder="Job role..."
              value={role}
              onChange={(e) => { setRole(e.target.value); setPage(1); }}
            />
            <Select
              className="select-sm"
              value={jobTypeId}
              onChange={(e) => { setJobTypeId(e.target.value); setPage(1); }}
            >
              <option value="">All types</option>
              {jobTypes.map((jt) => (
                <option key={jt.id} value={jt.id}>{jt.name}</option>
              ))}
            </Select>
            <Input
              className="input-sm"
              placeholder="Location / Remote..."
              value={location}
              onChange={(e) => { setLocation(e.target.value); setPage(1); }}
            />
            <Select
              className="select-sm"
              value={priority}
              onChange={(e) => { setPriority(e.target.value); setPage(1); }}
            >
              <option value="">Any priority</option>
              <option value="Important">Important</option>
              <option value="Normal">Normal</option>
            </Select>
            <Select
              className="select-sm"
              value={compensationType}
              onChange={(e) => { setCompensationType(e.target.value); setPage(1); }}
            >
              <option value="">Any compensation</option>
              <option value="paid">Paid</option>
              <option value="unpaid">Unpaid (₹0)</option>
              <option value="undisclosed">Undisclosed</option>
            </Select>
            <Input
              className="input-sm"
              type="date"
              title="Applied from date"
              value={dateFrom}
              onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
            />
            <Input
              className="input-sm"
              type="date"
              title="Applied to date"
              value={dateTo}
              onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
            />
            <Input
              className="input-sm"
              type="number"
              min="0"
              placeholder="Min INR"
              value={minComp}
              onChange={(e) => { setMinComp(e.target.value); setPage(1); }}
            />
            <Input
              className="input-sm"
              type="number"
              min="0"
              placeholder="Max INR"
              value={maxComp}
              onChange={(e) => { setMaxComp(e.target.value); setPage(1); }}
            />
            <label className="inline-check">
              <input
                type="checkbox"
                checked={upcomingDeadlines}
                onChange={(e) => { setUpcomingDeadlines(e.target.checked); setPage(1); }}
              />
              <span>Upcoming deadlines only</span>
            </label>
          </div>
        ) : null}
      </div>

      {error ? <div className="alert alert-danger">{error}</div> : null}

      {!loading && result.items.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title={activeFilterCount > 0 || search ? 'No matching applications' : 'No applications yet'}
          description={
            activeFilterCount > 0 || search
              ? 'Try clearing or adjusting your filters.'
              : 'Create your first job or internship application to start tracking your pipeline.'
          }
          action={
            activeFilterCount > 0 || search ? (
              <Button variant="outline" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : (
              <Button variant="primary" size="sm" onClick={() => { setEditTarget(null); setFormOpen(true); }}>
                <Plus size={14} /> New Application
              </Button>
            )
          }
        />
      ) : (
        <>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Role</th>
                  <th>Type</th>
                  <th>Location</th>
                  <th>Stage</th>
                  <th>Applied</th>
                  <th>Deadline</th>
                  <th>Compensation</th>
                  <th>Priority</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((app) => (
                  <tr key={app.id}>
                    <td>
                      <button
                        type="button"
                        className="table-company-btn"
                        onClick={() => onOpenApplication?.(app.id)}
                      >
                        {app.companyName}
                      </button>
                    </td>
                    <td>{app.jobRole}</td>
                    <td>{app.jobTypeName || <span className="muted">—</span>}</td>
                    <td>{app.location || <span className="muted">—</span>}</td>
                    <td>
                      <Select
                        className="select-sm"
                        style={{ minWidth: 155, padding: '4px 7px', fontSize: 12.5 }}
                        value={app.stage}
                        onChange={(e) => handleStageChange(app, e.target.value)}
                        aria-label={`Change stage for ${app.companyName}`}
                      >
                        {PIPELINE_STAGES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </Select>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDate(app.dateApplied)}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDate(app.deadline)}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatCompensation(app)}</td>
                    <td>
                      <PriorityBadge priority={app.priority} />
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div className="table-actions">
                        <Button
                          size="icon"
                          variant="ghost"
                          title="View details"
                          onClick={() => onOpenApplication?.(app.id)}
                        >
                          <Eye size={14} />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Edit application"
                          onClick={() => {
                            setEditTarget(app);
                            setFormOpen(true);
                          }}
                        >
                          <Pencil size={14} />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Schedule follow-up"
                          onClick={() => {
                            setFollowUpAppId(app.id);
                            setFollowUpOpen(true);
                          }}
                        >
                          <CalendarPlus size={14} />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Move to Trash"
                          style={{ color: 'var(--danger)' }}
                          onClick={() => setDeleteTarget(app)}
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

          <Pagination
            page={result.page}
            totalPages={result.totalPages}
            total={result.total}
            pageSize={result.pageSize}
            onPageChange={setPage}
          />
        </>
      )}

      <ApplicationFormModal
        open={formOpen}
        onOpenChange={setFormOpen}
        initialData={editTarget}
        onSaved={() => {
          load();
          onDataChanged?.();
        }}
      />

      <FollowUpModal
        open={followUpOpen}
        onOpenChange={setFollowUpOpen}
        defaultApplicationId={followUpAppId}
        onSaved={() => {
          load();
          onDataChanged?.();
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Move application to Trash?"
        description={
          deleteTarget
            ? `"${deleteTarget.companyName} — ${deleteTarget.jobRole}" will be moved to Trash and can be restored later.`
            : ''
        }
        confirmLabel="Move to Trash"
        destructive
        onConfirm={handleDelete}
      />
    </div>
  );
}
