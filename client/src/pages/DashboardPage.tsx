import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { EmptyState } from '../components/EmptyState';
import { Logo } from '../components/Logo';
import { Modal } from '../components/Modal';
import { ReadingForm } from '../components/ReadingForm';
import { ReadingsList } from '../components/ReadingsList';
import { Spinner } from '../components/Spinner';
import { StatCards } from '../components/StatCards';
import { TrendChart } from '../components/TrendChart';
import { api, ApiError, type Paginated, type Reading, type ReadingInput, type Reports } from '../lib/api';
import { formatLongDate, formatMonth, formatRange, localToday, monthBounds } from '../lib/dates';
import { SLOT_LABELS, TIME_SLOTS } from '../lib/slots';

type Tab = 'daily' | 'monthToDate' | 'monthly';
const TABS: { id: Tab; label: string }[] = [
  { id: 'daily', label: 'Daily' },
  { id: 'monthToDate', label: 'Month-to-date' },
  { id: 'monthly', label: 'Monthly' },
];
const PAGE_SIZE = 10;

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

const loadDayReadings = (date: string) =>
  api.listReadings({ from: date, to: date, limit: 4 }).then((r) => r.data);

export function DashboardPage() {
  const { user, logout } = useAuth();
  const [date, setDate] = useState(localToday);
  const [tab, setTab] = useState<Tab>('daily');

  const [reports, setReports] = useState<Reports | null>(null);
  const [reportsError, setReportsError] = useState<string | null>(null);
  const [reportsLoading, setReportsLoading] = useState(true);

  const [list, setList] = useState<Paginated<Reading> | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [listLoading, setListLoading] = useState(true);
  const [page, setPage] = useState(1);

  const [editing, setEditing] = useState<Reading | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Reading | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const month = monthBounds(date);

  useEffect(() => {
    let cancelled = false;
    setReportsLoading(true);
    setReportsError(null);
    api
      .reports(date)
      .then((r) => !cancelled && setReports(r))
      .catch((e: ApiError) => !cancelled && setReportsError(e.message))
      .finally(() => !cancelled && setReportsLoading(false));
    return () => {
      cancelled = true;
    };
  }, [date, refreshKey]);

  useEffect(() => {
    let cancelled = false;
    setListLoading(true);
    setListError(null);
    api
      .listReadings({ from: month.from, to: month.to, page, limit: PAGE_SIZE })
      .then((r) => {
        if (cancelled) return;
        // If the last item on a page was deleted, step back a page.
        if (r.data.length === 0 && page > 1) setPage(page - 1);
        else setList(r);
      })
      .catch((e: ApiError) => !cancelled && setListError(e.message))
      .finally(() => !cancelled && setListLoading(false));
    return () => {
      cancelled = true;
    };
  }, [month.from, month.to, page, refreshKey]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 3500);
    return () => clearTimeout(t);
  }, [notice]);

  const refresh = () => setRefreshKey((k) => k + 1);
  const closeForm = useCallback(() => setEditing(null), []);
  const closeDelete = useCallback(() => {
    setDeleting(null);
    setDeleteError(null);
  }, []);

  const changeDate = (value: string) => {
    if (!value) return;
    setDate(value);
    setPage(1);
  };

  const saveReading = async (input: ReadingInput) => {
    if (editing && editing !== 'new') {
      await api.updateReading(editing.id, input);
      setNotice('Reading updated.');
    } else {
      await api.createReading(input);
      setNotice('Reading added.');
    }
    setEditing(null);
    refresh();
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      await api.deleteReading(deleting.id);
      setDeleting(null);
      setNotice('Reading deleted.');
      refresh();
    } catch (e) {
      setDeleteError(e instanceof ApiError ? e.message : 'Could not delete the reading.');
    } finally {
      setDeleteBusy(false);
    }
  };

  const active = reports?.[tab];
  const trendSource = tab === 'monthly' ? reports?.monthly : reports?.monthToDate;
  const firstName = user?.name.split(' ')[0] ?? '';

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <Logo />
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-slate-600 sm:inline">{user?.email}</span>
            <button type="button" onClick={logout} className="btn btn-secondary py-2">
              Log out
            </button>
          </div>
        </div>
      </header>

      {notice && (
        <div role="status" className="fixed inset-x-0 top-4 z-40 mx-auto w-fit rounded-xl bg-teal-800 px-4 py-2.5 text-sm font-medium text-white shadow-lg">
          {notice}
        </div>
      )}

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              {greeting()}, {firstName}
            </h1>
            <p className="mt-1 text-slate-500">Here is a summary of your glucose readings.</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div>
              <label htmlFor="report-date" className="label">Report date</label>
              <input
                id="report-date"
                type="date"
                className="input sm:w-48"
                value={date}
                max={localToday()}
                onChange={(e) => changeDate(e.target.value)}
              />
            </div>
            <button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>
              <span aria-hidden>+</span> Add reading
            </button>
          </div>
        </section>

        {/* Reports */}
        <section aria-labelledby="reports-heading" className="space-y-4">
          <h2 id="reports-heading" className="sr-only">Reports</h2>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div role="tablist" aria-label="Report period" className="inline-flex w-full rounded-xl border border-slate-200 bg-white p-1 sm:w-auto">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  role="tab"
                  type="button"
                  aria-selected={tab === t.id}
                  onClick={() => setTab(t.id)}
                  className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium transition-colors sm:flex-none sm:px-4 ${
                    tab === t.id ? 'bg-teal-700 text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            {active && <p className="text-sm text-slate-500">{formatRange(active.range.start, active.range.end)}</p>}
          </div>

          {reportsError ? (
            <div role="alert" className="card flex items-center justify-between gap-4 p-5 text-sm text-rose-700">
              <span>{reportsError}</span>
              <button className="btn btn-secondary" onClick={refresh}>Retry</button>
            </div>
          ) : !reports ? (
            <div className="card p-8 text-center"><Spinner label="Loading reports" /></div>
          ) : active && active.stats.count === 0 ? (
            <EmptyState title="No readings for this period">
              {tab === 'daily'
                ? `Nothing recorded on ${formatLongDate(date)}.`
                : tab === 'monthly'
                  ? `Nothing recorded in ${formatMonth(active.range.start)}.`
                  : 'Nothing recorded so far this month.'}
            </EmptyState>
          ) : (
            active && (
              <div className={reportsLoading ? 'opacity-60 transition-opacity' : ''}>
                <StatCards stats={active.stats} />
              </div>
            )
          )}

          {reports && tab === 'daily' && reports.daily.stats.count > 0 && (
            <div className="card p-5">
              <h3 className="font-semibold text-slate-900">Readings on {formatLongDate(date)}</h3>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {TIME_SLOTS.map((slot) => {
                  const r = reports.daily.readings.find((x) => x.time_slot === slot);
                  return (
                    <li key={slot} className={`rounded-xl border px-4 py-3 ${r ? 'border-teal-100 bg-teal-50/60' : 'border-slate-200'}`}>
                      <p className="text-sm text-slate-500">{SLOT_LABELS[slot]}</p>
                      <p className="mt-1 tabular-nums">
                        {r ? (
                          <>
                            <span className="text-xl font-semibold text-slate-900">{r.glucose_value}</span>
                            <span className="ml-1 text-sm text-slate-500">mg/dl</span>
                          </>
                        ) : (
                          <span className="text-sm text-slate-400">No reading</span>
                        )}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>

        {/* Trend chart */}
        {reports && trendSource && (
          <section className="card p-5" aria-labelledby="trend-heading">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="trend-heading" className="font-semibold text-slate-900">
                Monthly trend · {formatMonth(trendSource.range.start)}
              </h2>
              <p className="text-sm text-slate-500">{formatRange(trendSource.range.start, trendSource.range.end)}</p>
            </div>
            {trendSource.trend.length === 0 ? (
              <EmptyState title="No data to chart yet">Add readings to see your daily averages over the month.</EmptyState>
            ) : (
              <TrendChart data={trendSource.trend} />
            )}
          </section>
        )}

        {/* Reading management */}
        <section className="card p-5" aria-labelledby="readings-heading">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="readings-heading" className="font-semibold text-slate-900">Readings in {formatMonth(date)}</h2>
              <p className="text-sm text-slate-500">Oldest first, ordered by date and time slot.</p>
            </div>
            <button type="button" className="btn btn-secondary" onClick={() => setEditing('new')}>
              Add reading
            </button>
          </div>

          <div className="mt-3">
            {listError ? (
              <div role="alert" className="flex items-center justify-between gap-4 py-6 text-sm text-rose-700">
                <span>{listError}</span>
                <button className="btn btn-secondary" onClick={refresh}>Retry</button>
              </div>
            ) : !list ? (
              <div className="py-8 text-center"><Spinner label="Loading readings" /></div>
            ) : list.data.length === 0 ? (
              <div className="pt-2">
                <EmptyState title="No readings this month">Use “Add reading” to record your first value.</EmptyState>
              </div>
            ) : (
              <div className={listLoading ? 'opacity-60 transition-opacity' : ''}>
                <ReadingsList readings={list.data} onEdit={setEditing} onDelete={setDeleting} />
                {list.pagination.totalPages > 1 && (
                  <nav className="mt-3 flex items-center justify-between border-t border-slate-100 pt-4" aria-label="Pagination">
                    <button className="btn btn-secondary" disabled={page <= 1 || listLoading} onClick={() => setPage(page - 1)}>
                      Previous
                    </button>
                    <span className="text-sm text-slate-500">
                      Page {list.pagination.page} of {list.pagination.totalPages} · {list.pagination.total} readings
                    </span>
                    <button
                      className="btn btn-secondary"
                      disabled={page >= list.pagination.totalPages || listLoading}
                      onClick={() => setPage(page + 1)}
                    >
                      Next
                    </button>
                  </nav>
                )}
              </div>
            )}
          </div>
        </section>
      </main>

      {editing && (
        <Modal
          title={editing === 'new' ? 'Add reading' : 'Edit reading'}
          description="Values are recorded in mg/dl."
          onClose={closeForm}
        >
          <ReadingForm
            reading={editing === 'new' ? undefined : editing}
            defaultDate={date}
            loadDayReadings={loadDayReadings}
            onSubmit={saveReading}
            onCancel={closeForm}
          />
        </Modal>
      )}

      {deleting && (
        <Modal title="Delete reading?" size="sm" onClose={closeDelete}>
          <p className="text-sm text-slate-600">
            This will permanently delete your <strong>{deleting.slot_label}</strong> reading of{' '}
            <strong>{deleting.glucose_value} mg/dl</strong> on {formatLongDate(deleting.reading_date)}.
          </p>
          {deleteError && <p role="alert" className="field-error">{deleteError}</p>}
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" className="btn btn-secondary" onClick={closeDelete} disabled={deleteBusy}>
              Cancel
            </button>
            <button type="button" className="btn btn-danger" onClick={confirmDelete} disabled={deleteBusy}>
              {deleteBusy ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
