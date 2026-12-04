import { useEffect, useMemo, useState } from 'react';
import {
  ServerOption,
  StartTestRunRequest,
  TestCaseId,
  TestCaseOption,
  TestRunOptions,
  extractErrorMessage,
  testRunsApi,
} from '../api/client';
import { Modal } from './Modal';

/** The last selection, so the dialog opens with what was run before (per browser). */
const STORAGE_KEY = 'autotest.runSelection';

interface StoredSelection {
  testCases: TestCaseId[];
  pairs: string[];
}

function pairKey(homeId: number, hostId: number): string {
  return `${homeId}:${hostId}`;
}

function loadStored(): StoredSelection | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredSelection) : null;
  } catch {
    return null;
  }
}

function saveStored(selection: StoredSelection) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(selection));
  } catch {
    // not remembering the selection is fine
  }
}

/** The test case plus everything it needs, directly or indirectly. */
function withPrerequisites(ids: Iterable<TestCaseId>, byId: Map<TestCaseId, TestCaseOption>): Set<TestCaseId> {
  const result = new Set<TestCaseId>();
  const add = (id: TestCaseId) => {
    if (result.has(id)) return;
    result.add(id);
    byId.get(id)?.requires.forEach(add);
  };
  for (const id of ids) add(id);
  return result;
}

function institutionOf(s: ServerOption): string {
  return s.institution ?? '';
}

export function RunTestsModal({
  onStart,
  onClose,
}: {
  onStart: (selection: StartTestRunRequest) => Promise<void>;
  onClose: () => void;
}) {
  const [options, setOptions] = useState<TestRunOptions | null>(null);
  const [cases, setCases] = useState<Set<TestCaseId>>(new Set());
  const [pairs, setPairs] = useState<Set<string>>(new Set());
  const [fromInst, setFromInst] = useState('');
  const [toInst, setToInst] = useState('');
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    testRunsApi
      .options()
      .then((res) => {
        const opts = res.data;
        setOptions(opts);
        const allCases = opts.testCases.map((t) => t.id);
        const allPairs = onlinePairs(opts);
        const stored = loadStored();
        const byId = new Map(opts.testCases.map((t) => [t.id, t]));
        const storedCases = stored?.testCases.filter((id) => byId.has(id));
        setCases(withPrerequisites(storedCases ?? allCases, byId));
        const storedPairs = stored?.pairs.filter((p) => allPairs.includes(p));
        setPairs(new Set(storedPairs && storedPairs.length ? storedPairs : allPairs));
        const insts = institutions(opts);
        setFromInst(insts[0] ?? '');
        setToInst(insts[1] ?? insts[0] ?? '');
      })
      .catch((err) => setError(extractErrorMessage(err)));
  }, []);

  const byId = useMemo(
    () => new Map((options?.testCases ?? []).map((t) => [t.id, t])),
    [options],
  );

  if (!options) {
    return (
      <Modal title="Run Tests" onClose={onClose} size="lg">
        {error ? <div className="alert alert-error">{error}</div> : <div className="loading">Loading…</div>}
      </Modal>
    );
  }

  const { testCases, homeServers, hostServers } = options;
  const allPairs = onlinePairs(options);
  const insts = institutions(options);

  // ── Test cases ────────────────────────────────────────────────────────────
  /** Selected test cases that need `id` (so it cannot be turned off). */
  function neededBy(id: TestCaseId): TestCaseOption[] {
    return testCases.filter((t) => t.id !== id && cases.has(t.id) && withPrerequisites([t.id], byId).has(id));
  }

  function toggleCase(id: TestCaseId) {
    if (cases.has(id)) {
      const next = new Set(cases);
      next.delete(id);
      setCases(next);
    } else {
      setCases(withPrerequisites([...cases, id], byId));
    }
  }

  // ── Server combinations ───────────────────────────────────────────────────
  function setOnly(keys: string[]) {
    setPairs(new Set(keys.filter((k) => allPairs.includes(k))));
  }

  function pairsBetween(from: string, to: string): string[] {
    return homeServers
      .filter((h) => institutionOf(h) === from)
      .flatMap((h) => hostServers.filter((o) => institutionOf(o) === to).map((o) => pairKey(h.id, o.id)));
  }

  function pairsWith(inst: string): string[] {
    return homeServers.flatMap((h) =>
      hostServers
        .filter((o) => institutionOf(h) === inst || institutionOf(o) === inst)
        .map((o) => pairKey(h.id, o.id)),
    );
  }

  function togglePairs(keys: string[]) {
    const usable = keys.filter((k) => allPairs.includes(k));
    const allOn = usable.length > 0 && usable.every((k) => pairs.has(k));
    const next = new Set(pairs);
    usable.forEach((k) => (allOn ? next.delete(k) : next.add(k)));
    setPairs(next);
  }

  const homeCount = new Map(homeServers.map((h) => [h.id, h.count]));
  const hostCount = new Map(hostServers.map((h) => [h.id, h.count]));
  const testCount = [...pairs].reduce((sum, k) => {
    const [h, o] = k.split(':').map(Number);
    return sum + (homeCount.get(h) ?? 0) * (hostCount.get(o) ?? 0);
  }, 0);

  const cancelOff = cases.has('ENROLLMENT') && !cases.has('CANCELLATION');

  async function handleStart() {
    setError('');
    if (pairs.size === 0) {
      setError('Select at least one home → host combination.');
      return;
    }
    setStarting(true);
    try {
      const allCasesSelected = testCases.every((t) => cases.has(t.id));
      const allPairsSelected = allPairs.every((k) => pairs.has(k));
      const request: StartTestRunRequest = {};
      if (!allCasesSelected) request.testCases = [...cases];
      if (!allPairsSelected) {
        request.pairs = [...pairs].map((k) => {
          const [homeServerId, hostServerId] = k.split(':').map(Number);
          return { homeServerId, hostServerId };
        });
      }
      saveStored({ testCases: [...cases], pairs: [...pairs] });
      await onStart(request);
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setStarting(false);
    }
  }

  return (
    <Modal title="Run Tests" onClose={onClose} size="lg">
      {error && <div className="alert alert-error">{error}</div>}

      <div className="form-section-title">Test cases</div>
      <p className="form-hint run-hint">
        Setup (get a token, <span className="mono">POST /persons/me</span>) always runs. Test cases that another
        selected test case needs are switched on and locked.
      </p>
      <div className="run-select-actions">
        <button type="button" className="btn btn-secondary btn-xs"
          onClick={() => setCases(new Set(testCases.map((t) => t.id)))}>All</button>
        <button type="button" className="btn btn-secondary btn-xs" onClick={() => setCases(new Set())}>
          None (setup only)
        </button>
      </div>
      <div className="run-case-list">
        {testCases.map((t) => {
          const needers = cases.has(t.id) ? neededBy(t.id) : [];
          const locked = needers.length > 0;
          return (
            <label key={t.id} className={`run-case${locked ? ' run-case-locked' : ''}`}>
              <input type="checkbox" checked={cases.has(t.id)} disabled={locked} onChange={() => toggleCase(t.id)} />
              <span>
                <span className="run-case-label">{t.label}</span>
                {t.requires.length > 0 && (
                  <span className="run-case-req">
                    needs {t.requires.map((r) => byId.get(r)?.label ?? r).join(', ')}
                  </span>
                )}
                {locked && (
                  <span className="run-case-req">needed by {needers.map((n) => n.label).join(', ')}</span>
                )}
                <span className="run-case-desc">{t.description}</span>
              </span>
            </label>
          );
        })}
      </div>
      {cancelOff && (
        <div className="alert alert-warning">
          Cancellation is off: every successful enrollment stays open on the home server, so the next run's
          enrollment of the same user for the same offering may be denied as a duplicate.
        </div>
      )}

      <div className="form-section-title">Home → host servers</div>
      {insts.length > 0 ? (
        <div className="run-shortcuts">
          <select className="form-input" value={fromInst} onChange={(e) => setFromInst(e.target.value)}>
            {insts.map((i) => <option key={i} value={i}>{i}</option>)}
          </select>
          <span>→</span>
          <select className="form-input" value={toInst} onChange={(e) => setToInst(e.target.value)}>
            {insts.map((i) => <option key={i} value={i}>{i}</option>)}
          </select>
          <button type="button" className="btn btn-secondary btn-xs"
            onClick={() => setOnly(pairsBetween(fromInst, toInst))}>
            Only {fromInst} → {toInst}
          </button>
          <button type="button" className="btn btn-secondary btn-xs"
            onClick={() => setOnly([...pairsBetween(fromInst, toInst), ...pairsBetween(toInst, fromInst)])}>
            Only both directions
          </button>
          <button type="button" className="btn btn-secondary btn-xs" onClick={() => setOnly(pairsWith(fromInst))}>
            Only everything with {fromInst}
          </button>
        </div>
      ) : (
        <p className="form-hint run-hint">
          Set the Institution field on the home and host servers to get shortcuts like "DTU → TalTech" here.
        </p>
      )}
      <div className="run-select-actions">
        <button type="button" className="btn btn-secondary btn-xs" onClick={() => setPairs(new Set(allPairs))}>
          All
        </button>
        <button type="button" className="btn btn-secondary btn-xs" onClick={() => setPairs(new Set())}>
          None
        </button>
        <span className="form-hint">
          Click a row or column header to switch a whole home or host server on or off.
        </span>
      </div>

      <div className="run-grid-wrap">
        <table className="run-grid">
          <thead>
            <tr>
              <th className="run-grid-corner">home ↓ / host →</th>
              {hostServers.map((o) => (
                <th key={o.id} className={o.offline ? 'run-grid-offline' : undefined}>
                  <button type="button" className="run-grid-head" disabled={o.offline}
                    onClick={() => togglePairs(homeServers.map((h) => pairKey(h.id, o.id)))}>
                    {o.name}
                    <span className="run-grid-sub">
                      {o.institution ?? 'no institution'} · {o.offline ? 'offline' : `${o.count} offering${o.count === 1 ? '' : 's'}`}
                    </span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {homeServers.map((h) => (
              <tr key={h.id}>
                <th className={h.offline ? 'run-grid-offline' : undefined}>
                  <button type="button" className="run-grid-head" disabled={h.offline}
                    onClick={() => togglePairs(hostServers.map((o) => pairKey(h.id, o.id)))}>
                    {h.name}
                    <span className="run-grid-sub">
                      {h.institution ?? 'no institution'} · {h.offline ? 'offline' : `${h.count} user${h.count === 1 ? '' : 's'}`}
                    </span>
                  </button>
                </th>
                {hostServers.map((o) => {
                  const key = pairKey(h.id, o.id);
                  const offline = h.offline || o.offline;
                  const empty = h.count === 0 || o.count === 0;
                  return (
                    <td key={o.id} className={offline ? 'run-grid-offline' : empty ? 'run-grid-empty' : undefined}
                      title={offline ? 'Server offline' : empty ? 'No test users or no offerings: nothing to test' : `${h.name} → ${o.name}`}>
                      <input type="checkbox" checked={!offline && pairs.has(key)} disabled={offline}
                        onChange={() => togglePairs([key])} />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="run-summary">
        {pairs.size} combination{pairs.size === 1 ? '' : 's'} selected · {testCount} test user × offering
        test{testCount === 1 ? '' : 's'} · {cases.size} of {testCases.length} test cases
      </div>

      <div className="form-actions">
        <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
        <button type="button" className="btn btn-primary" onClick={handleStart}
          disabled={starting || pairs.size === 0}>
          {starting ? 'Starting…' : 'Start Test Run'}
        </button>
      </div>
    </Modal>
  );
}

/** Every home → host combination where both servers are online. */
function onlinePairs(opts: TestRunOptions): string[] {
  return opts.homeServers
    .filter((h) => !h.offline)
    .flatMap((h) => opts.hostServers.filter((o) => !o.offline).map((o) => pairKey(h.id, o.id)));
}

/** All institutions set on a home or host server, sorted. */
function institutions(opts: TestRunOptions): string[] {
  const set = new Set<string>();
  [...opts.homeServers, ...opts.hostServers].forEach((s) => s.institution && set.add(s.institution));
  return [...set].sort();
}
