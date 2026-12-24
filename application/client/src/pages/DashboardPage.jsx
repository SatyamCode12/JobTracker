import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Briefcase,
  Activity,
  CalendarClock,
  AlertCircle,
  Clock,
  Award,
  Bookmark,
  History,
  Plus,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatDateTime } from '../lib/format';
import { Button, Card, CardHeader, CardTitle, CardDescription, CardContent, Input, Badge } from '../components/ui';

export function DashboardPage({ refreshKey, onQuickAdd, onOpenApplication }) {
  const navigate = useNavigate();
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getDashboard({ fromDate: fromDate || undefined, toDate: toDate || undefined });
      setData(res);
    } catch (err) {
      setError(err.message || 'Could not load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const w = data?.widgets || {
    totalApplications: 0,
    activeApplications: 0,
    upcomingFollowUps: 0,
    overdueFollowUps: 0,
    upcomingDeadlines: 0,
    offersReceived: 0,
    savedJobIdeas: 0,
    recentActivity: [],
  };

  const rangeQuery = (extra = {}) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(extra)) {
      if (v) sp.set(k, String(v));
    }
    if (fromDate) sp.set('createdFrom', fromDate);
    if (toDate) sp.set('createdTo', toDate);
    const qs = sp.toString();
    return qs ? `?${qs}` : '';
  };

  const cards = [
    {
      label: 'Total Applications',
      value: w.totalApplications,
      hint: 'All recorded applications',
      icon: Briefcase,
      tone: '',
      onClick: () => navigate(`/applications${rangeQuery()}`),
    },
    {
      label: 'Active Applications',
      value: w.activeApplications,
      hint: 'In progress (excludes offers & rejections)',
      icon: Activity,
      tone: 'info',
      onClick: () => navigate(`/applications${rangeQuery({ stage: 'active' })}`),
    },
    {
      label: 'Upcoming Follow-ups',
      value: w.upcomingFollowUps,
      hint: 'Pending today or later',
      icon: CalendarClock,
      tone: 'info',
      onClick: () => navigate('/calendar?filter=upcoming'),
    },
    {
      label: 'Overdue Follow-ups',
      value: w.overdueFollowUps,
      hint: 'Needs completion or reschedule',
      icon: AlertCircle,
      tone: w.overdueFollowUps > 0 ? 'danger' : '',
      onClick: () => navigate('/calendar?filter=overdue'),
    },
    {
      label: 'Upcoming Application Deadlines',
      value: w.upcomingDeadlines,
      hint: 'Active deadlines (expired excluded)',
      icon: Clock,
      tone: w.upcomingDeadlines > 0 ? 'warning' : '',
      onClick: () => navigate('/applications?upcomingDeadlines=true&sort=deadline_asc'),
    },
    {
      label: 'Offers Received',
      value: w.offersReceived,
      hint: 'View and manage recorded offers',
      icon: Award,
      tone: w.offersReceived > 0 ? 'success' : '',
      onClick: () => navigate('/offers'),
    },
    {
      label: 'Saved Job Ideas Count',
      value: w.savedJobIdeas,
      hint: 'Opportunities in your wishlist',
      icon: Bookmark,
      tone: '',
      onClick: () => navigate('/wishlist'),
    },
  ];

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">
            {fromDate || toDate
              ? `Filtered statistics (${fromDate || 'start'} to ${toDate || 'today'})`
              : 'All-time job and internship search overview'}
          </p>
        </div>

        <div className="page-header-actions">
          <div className="row-flex">
            <Input
              type="date"
              className="input-sm"
              style={{ width: 145 }}
              aria-label="Filter from date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
            <span className="muted text-xs">to</span>
            <Input
              type="date"
              className="input-sm"
              style={{ width: 145 }}
              aria-label="Filter to date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
            {(fromDate || toDate) ? (
              <Button size="sm" variant="ghost" onClick={() => { setFromDate(''); setToDate(''); }}>
                All time
              </Button>
            ) : null}
          </div>
          <Button variant="primary" size="sm" onClick={onQuickAdd}>
            <Plus size={14} /> Quick Add
          </Button>
        </div>
      </div>

      {error ? <div className="alert alert-danger">{error}</div> : null}

      {/* 7 Stat Widgets */}
      <div className="dashboard-grid">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button key={card.label} type="button" className="stat-card" onClick={card.onClick}>
              <div className="stat-card-top">
                <span className="stat-card-label">{card.label}</span>
                <span className={`stat-card-icon ${card.tone}`}>
                  <Icon size={15} />
                </span>
              </div>
              <div className="stat-card-value">{loading && !data ? '—' : card.value}</div>
              <div className="stat-card-hint">{card.hint}</div>
            </button>
          );
        })}

        {/* 8th Widget summary shortcut card -> jumps to activity panel below */}
        <button
          type="button"
          className="stat-card"
          onClick={() => document.getElementById('recent-activity-card')?.scrollIntoView({ behavior: 'smooth' })}
        >
          <div className="stat-card-top">
            <span className="stat-card-label">Recent Activity</span>
            <span className="stat-card-icon">
              <History size={15} />
            </span>
          </div>
          <div className="stat-card-value">{loading && !data ? '—' : w.recentActivity.length}</div>
          <div className="stat-card-hint">Latest tracked events</div>
        </button>
      </div>

      {/* Stage breakdown compact row */}
      {data?.stageBreakdown && data.stageBreakdown.length > 0 ? (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Pipeline Breakdown</CardTitle>
              <CardDescription>Click any stage to filter Applications</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="row-flex">
              {data.stageBreakdown.map((item) => (
                <button
                  key={item.stage}
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => navigate(`/applications?stage=${encodeURIComponent(item.stage)}`)}
                >
                  <span>{item.stage}</span>
                  <Badge variant="neutral">{item.count}</Badge>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Recent Activity Timeline */}
      <Card id="recent-activity-card">
        <CardHeader>
          <div>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>Chronological log of applications, stages, follow-ups, resumes, offers, rejections, and wishlist changes</CardDescription>
          </div>
          <Button size="sm" variant="outline" onClick={() => navigate('/applications')}>
            View Applications
          </Button>
        </CardHeader>
        <CardContent>
          {loading && !data ? (
            <div className="muted text-sm" style={{ padding: '16px 0' }}>Loading activity...</div>
          ) : w.recentActivity.length === 0 ? (
            <div className="muted text-sm" style={{ padding: '16px 0' }}>
              No activity recorded yet. Start by adding an application, resume, or job idea.
            </div>
          ) : (
            <div className="activity-list">
              {w.recentActivity.map((ev) => (
                <div key={ev.id} className="activity-item">
                  <div style={{ minWidth: 0 }}>
                    {ev.applicationId ? (
                      <button
                        type="button"
                        className="link-btn"
                        style={{ textAlign: 'left', color: 'var(--foreground)' }}
                        onClick={() => onOpenApplication?.(ev.applicationId)}
                      >
                        {ev.summary}
                      </button>
                    ) : (
                      <span>{ev.summary}</span>
                    )}
                  </div>
                  <span className="activity-time">{formatDateTime(ev.createdAt)}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
