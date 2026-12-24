import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatDate, formatDateTime, getLocalToday } from '../lib/format';
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Badge,
  Input,
  Select,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '../components/ui';
import { FollowUpModal } from '../components/modals/FollowUpModal';
import { useToast } from '../hooks/useToast';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function buildMonthGrid(year, month) {
  const firstDay = new Date(year, month - 1, 1);
  const startWeekday = firstDay.getDay();
  const daysInMonth = new Date(year, month, 0).getDate();

  const cells = [];
  // Previous month padding
  const prevMonthDays = new Date(year, month - 1, 0).getDate();
  for (let i = startWeekday - 1; i >= 0; i--) {
    const d = prevMonthDays - i;
    const prevDate = new Date(year, month - 2, d);
    const key = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({ dateKey: key, day: d, isCurrentMonth: false });
  }
  // Current month
  for (let d = 1; d <= daysInMonth; d++) {
    const key = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({ dateKey: key, day: d, isCurrentMonth: true });
  }
  // Next month padding to complete 6 rows (or clean multiple of 7)
  const remainder = cells.length % 7;
  if (remainder !== 0) {
    const fill = 7 - remainder;
    for (let d = 1; d <= fill; d++) {
      const nextDate = new Date(year, month, d);
      const key = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ dateKey: key, day: d, isCurrentMonth: false });
    }
  }
  return cells;
}

export function CalendarPage({ refreshKey, onOpenApplication, onDataChanged }) {
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const today = getLocalToday();
  const nowDate = new Date();

  const [year, setYear] = useState(nowDate.getFullYear());
  const [month, setMonth] = useState(nowDate.getMonth() + 1);
  const [selectedDate, setSelectedDate] = useState(today);
  const [calendarData, setCalendarData] = useState({ events: [], overdueFollowUps: [] });

  // Follow-up list state (for search & history tab)
  const [fuFilter, setFuFilter] = useState(searchParams.get('filter') || 'pending');
  const [fuSearch, setFuSearch] = useState('');
  const [fuSort, setFuSort] = useState('date_asc');
  const [followUpList, setFollowUpList] = useState([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] = useState(null);

  const loadCalendar = useCallback(async () => {
    try {
      const data = await api.getCalendarMonth(year, month);
      setCalendarData(data);
    } catch (err) {
      toast({ variant: 'error', title: 'Could not load calendar', description: err.message });
    }
  }, [year, month, toast]);

  const loadList = useCallback(async () => {
    try {
      const data = await api.listFollowUps({
        status: fuFilter === 'all' ? undefined : fuFilter,
        search: fuSearch || undefined,
        sort: fuSort,
      });
      setFollowUpList(data || []);
    } catch {
      // keep previous state
    }
  }, [fuFilter, fuSearch, fuSort]);

  useEffect(() => {
    loadCalendar();
  }, [loadCalendar, refreshKey]);

  useEffect(() => {
    const t = setTimeout(loadList, 150);
    return () => clearTimeout(t);
  }, [loadList, refreshKey]);

  const cells = useMemo(() => buildMonthGrid(year, month), [year, month]);

  const eventsByDate = useMemo(() => {
    const map = {};
    for (const ev of calendarData.events || []) {
      if (!map[ev.date]) map[ev.date] = [];
      map[ev.date].push(ev);
    }
    return map;
  }, [calendarData.events]);

  const selectedEvents = eventsByDate[selectedDate] || [];

  const goPrevMonth = () => {
    if (month === 1) {
      setYear((y) => y - 1);
      setMonth(12);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (month === 12) {
      setYear((y) => y + 1);
      setMonth(1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    const d = new Date();
    setYear(d.getFullYear());
    setMonth(d.getMonth() + 1);
    setSelectedDate(getLocalToday());
  };

  const handleComplete = async (fu) => {
    try {
      await api.completeFollowUp(fu.id);
      toast({ variant: 'success', title: 'Follow-up completed', description: fu.companyName });
      loadCalendar();
      loadList();
      onDataChanged?.();
    } catch (err) {
      toast({ variant: 'error', title: 'Action failed', description: err.message });
    }
  };

  const defaultTab = searchParams.get('filter') ? 'list' : 'calendar';

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1 className="page-title">Follow-up Calendar</h1>
          <p className="page-subtitle">
            Monthly view of follow-up reminders and application deadlines.
          </p>
        </div>
        <div className="page-header-actions">
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setRescheduleTarget(null);
              setModalOpen(true);
            }}
          >
            <Plus size={14} /> Schedule Follow-up
          </Button>
        </div>
      </div>

      {calendarData.overdueFollowUps?.length > 0 ? (
        <div className="alert alert-danger" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="row-flex">
            <AlertCircle size={16} />
            <span>
              <strong>{calendarData.overdueFollowUps.length}</strong> overdue follow-up
              {calendarData.overdueFollowUps.length === 1 ? '' : 's'} remain active until manually completed or rescheduled.
            </span>
          </div>
          <Button size="sm" variant="outline" onClick={() => setFuFilter('overdue')}>
            View overdue
          </Button>
        </div>
      ) : null}

      <Tabs defaultValue={defaultTab}>
        <TabsList>
          <TabsTrigger value="calendar">Monthly Calendar</TabsTrigger>
          <TabsTrigger value="list">Follow-ups & History</TabsTrigger>
        </TabsList>

        <TabsContent value="calendar">
          <div className="stack-md">
            <div className="calendar-header">
              <div className="row-flex">
                <Button size="icon" variant="outline" onClick={goPrevMonth} aria-label="Previous month">
                  <ChevronLeft size={16} />
                </Button>
                <h2 style={{ fontSize: 18, fontWeight: 600, minWidth: 165, textAlign: 'center' }}>
                  {MONTH_NAMES[month - 1]} {year}
                </h2>
                <Button size="icon" variant="outline" onClick={goNextMonth} aria-label="Next month">
                  <ChevronRight size={16} />
                </Button>
                <Button size="sm" variant="ghost" onClick={goToday}>
                  Today
                </Button>
              </div>
              <div className="row-flex text-xs">
                <span className="calendar-pill follow_up">Follow-up</span>
                <span className="calendar-pill overdue">Overdue</span>
                <span className="calendar-pill completed">Completed</span>
                <span className="calendar-pill deadline">App Deadline</span>
              </div>
            </div>

            <div className="calendar-grid">
              {WEEKDAYS.map((wd) => (
                <div key={wd} className="calendar-weekday">{wd}</div>
              ))}
              {cells.map((cell) => {
                const evs = eventsByDate[cell.dateKey] || [];
                const isToday = cell.dateKey === today;
                const isSelected = cell.dateKey === selectedDate;
                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    className={`calendar-cell ${cell.isCurrentMonth ? '' : 'other-month'} ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''}`}
                    onClick={() => setSelectedDate(cell.dateKey)}
                  >
                    <span className="calendar-day-num">{cell.day}</span>
                    {evs.slice(0, 3).map((ev) => {
                      let pillClass = 'follow_up';
                      if (ev.type === 'deadline') pillClass = 'deadline';
                      else if (ev.status === 'completed') pillClass = 'completed';
                      else if (ev.isOverdue) pillClass = 'overdue';
                      return (
                        <span key={ev.id} className={`calendar-pill ${pillClass}`} title={`${ev.companyName} — ${ev.jobRole}`}>
                          {ev.type === 'deadline' ? 'DL: ' : ''}{ev.companyName}
                        </span>
                      );
                    })}
                    {evs.length > 3 ? (
                      <span className="text-xs muted">+{evs.length - 3} more</span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            {/* Selected Day Events */}
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Events on {formatDate(selectedDate)}</CardTitle>
                  <CardDescription>{selectedEvents.length} scheduled item{selectedEvents.length === 1 ? '' : 's'}</CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                {selectedEvents.length === 0 ? (
                  <div className="muted text-sm">No follow-ups or deadlines on this date.</div>
                ) : (
                  <div className="stack-sm">
                    {selectedEvents.map((ev) => (
                      <div key={ev.id} className="record-item-card">
                        <div className="record-item-header">
                          <div className="row-flex">
                            {ev.type === 'deadline' ? (
                              <Badge variant="warning">Application Deadline</Badge>
                            ) : ev.status === 'completed' ? (
                              <Badge variant="success"><CheckCircle2 size={11} /> Completed</Badge>
                            ) : ev.isOverdue ? (
                              <Badge variant="danger"><Clock size={11} /> Overdue Follow-up</Badge>
                            ) : (
                              <Badge variant="info">Follow-up</Badge>
                            )}
                            <button
                              type="button"
                              className="link-btn font-semibold"
                              style={{ color: 'var(--foreground)' }}
                              onClick={() => onOpenApplication?.(ev.applicationId)}
                            >
                              {ev.companyName} — {ev.jobRole}
                            </button>
                          </div>

                          {ev.type === 'follow_up' && ev.status === 'pending' ? (
                            <div className="row-flex" style={{ gap: 6 }}>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setRescheduleTarget({
                                    id: ev.id,
                                    applicationId: ev.applicationId,
                                    companyName: ev.companyName,
                                    jobRole: ev.jobRole,
                                    scheduledDate: ev.date,
                                    notes: ev.notes,
                                  });
                                  setModalOpen(true);
                                }}
                              >
                                Reschedule
                              </Button>
                              <Button size="sm" variant="primary" onClick={() => handleComplete(ev)}>
                                Mark Completed
                              </Button>
                            </div>
                          ) : null}
                        </div>
                        {ev.notes ? <div className="text-sm secondary">{ev.notes}</div> : null}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="list">
          <div className="stack-md">
            <div className="toolbar">
              <div className="toolbar-row">
                <div className="input-with-icon toolbar-search">
                  <Search size={15} />
                  <Input
                    placeholder="Search follow-ups by company, role, or notes..."
                    value={fuSearch}
                    onChange={(e) => setFuSearch(e.target.value)}
                  />
                </div>
                <Select
                  className="select-sm"
                  style={{ width: 160 }}
                  value={fuFilter}
                  onChange={(e) => setFuFilter(e.target.value)}
                >
                  <option value="all">All follow-ups</option>
                  <option value="pending">Pending</option>
                  <option value="upcoming">Upcoming</option>
                  <option value="overdue">Overdue</option>
                  <option value="completed">Completed history</option>
                </Select>
                <Select
                  className="select-sm"
                  style={{ width: 165 }}
                  value={fuSort}
                  onChange={(e) => setFuSort(e.target.value)}
                >
                  <option value="date_asc">Date (earliest first)</option>
                  <option value="date_desc">Date (latest first)</option>
                  <option value="company">Company (A–Z)</option>
                  <option value="newest">Recently created</option>
                </Select>
              </div>
            </div>

            {followUpList.length === 0 ? (
              <div className="card muted text-sm" style={{ padding: 28, textAlign: 'center' }}>
                No follow-ups match the selected filter.
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Company & Role</th>
                      <th>Scheduled</th>
                      <th>Status</th>
                      <th>Notes</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {followUpList.map((fu) => (
                      <tr key={fu.id}>
                        <td>
                          <button
                            type="button"
                            className="table-company-btn"
                            onClick={() => onOpenApplication?.(fu.applicationId)}
                          >
                            {fu.companyName}
                          </button>
                          <div className="text-xs muted">{fu.jobRole}</div>
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          <div>{formatDate(fu.scheduledDate)}</div>
                          {fu.rescheduleCount > 0 ? (
                            <div className="text-xs muted">
                              from {formatDate(fu.rescheduledFromDate)}
                            </div>
                          ) : null}
                        </td>
                        <td>
                          {fu.status === 'completed' ? (
                            <div>
                              <Badge variant="success">Completed</Badge>
                              <div className="text-xs muted" style={{ marginTop: 2 }}>
                                {formatDateTime(fu.completedAt)}
                              </div>
                            </div>
                          ) : fu.isOverdue ? (
                            <Badge variant="danger">Overdue</Badge>
                          ) : (
                            <Badge variant="info">Pending</Badge>
                          )}
                        </td>
                        <td style={{ maxWidth: 280 }}>
                          {fu.notes ? (
                            <div className="text-sm secondary truncate" title={fu.notes}>
                              {fu.notes}
                            </div>
                          ) : (
                            <span className="muted">—</span>
                          )}
                        </td>
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                          {fu.status === 'pending' ? (
                            <div className="table-actions">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setRescheduleTarget(fu);
                                  setModalOpen(true);
                                }}
                              >
                                Reschedule
                              </Button>
                              <Button size="sm" variant="primary" onClick={() => handleComplete(fu)}>
                                Complete
                              </Button>
                            </div>
                          ) : (
                            <span className="text-xs muted">History</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>

      <FollowUpModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        rescheduleRecord={rescheduleTarget}
        onSaved={() => {
          loadCalendar();
          loadList();
          onDataChanged?.();
        }}
      />
    </div>
  );
}
