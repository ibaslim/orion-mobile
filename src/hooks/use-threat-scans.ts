import { useEffect, useRef, useState } from 'react';

import {
  planThreatScans,
  runDomainScan,
  runLiveLookups,
  type DomainScanResult,
  type LiveFinding,
  type ScanKind,
  type ScanPlan,
} from '@/services/threat-scans';

export type ThreatScansState =
  | { status: 'idle' }
  | {
      status: 'running' | 'done';
      plan: ScanPlan;
      /** Progress the running scans reported, 0 to 100. */
      progress: Partial<Record<ScanKind, number>>;
      /** The scans that have ended, in the order they ended. */
      finished: ScanKind[];
      domainResults: DomainScanResult[];
      liveFindings: LiveFinding[];
    };

const IDLE: ThreatScansState = { status: 'idle' };

/**
 * The "Threats Scans Report" next to a Deep Search: the scans its text calls for (see
 * `services/threat-scans.ts`), run one after another as the web runs them. Starting again, clearing
 * or leaving the screen stops the scans in flight.
 */
export function useThreatScans() {
  const [state, setState] = useState<ThreatScansState>(IDLE);
  const running = useRef<AbortController | null>(null);

  const stop = () => {
    running.current?.abort();
    running.current = null;
  };

  useEffect(() => () => running.current?.abort(), []);

  const clearScans = () => {
    stop();
    setState(IDLE);
  };

  const startScans = (query: string) => {
    stop();
    const plan = planThreatScans(query);
    if (!plan) {
      setState(IDLE);
      return;
    }
    const controller = new AbortController();
    running.current = controller;
    const { signal } = controller;
    setState({ status: 'running', plan, progress: {}, finished: [], domainResults: [], liveFindings: [] });

    /** Changes the report, unless a newer search replaced it meanwhile. */
    const update = (change: (current: Extract<ThreatScansState, { plan: ScanPlan }>) => ThreatScansState) => {
      if (!signal.aborted) setState((current) => (current.status === 'idle' ? current : change(current)));
    };

    void (async () => {
      try {
        for (const kind of plan.kinds) {
          if (kind === 'liveapi') {
            const findings = await runLiveLookups(plan.live, { signal });
            update((current) => ({ ...current, liveFindings: findings, finished: [...current.finished, kind] }));
            continue;
          }
          const target = (kind === 'repo' ? plan.repo : plan.domain) ?? plan.target;
          const result = await runDomainScan(kind, target, {
            signal,
            onProgress: (value) =>
              update((current) => ({ ...current, progress: { ...current.progress, [kind]: value } })),
          });
          update((current) => ({
            ...current,
            domainResults: [...current.domainResults, result],
            finished: [...current.finished, kind],
          }));
        }
        update((current) => ({ ...current, status: 'done' }));
        if (running.current === controller) running.current = null;
      } catch {
        // Stopped by a newer search or by leaving the screen: nothing to show.
      }
    })();
  };

  return { scans: state, startScans, clearScans };
}
