import { useEffect, useRef, useState } from 'react';

import { useSession } from '@/hooks/use-session';
import { summarize } from '@/services/ai-summary';
import { getErrorMessage } from '@/services/api';
import { getAppSettings } from '@/services/app-settings';
import { toast } from '@/services/toast';

export type AiSummaryState =
  | { status: 'idle' }
  | { status: 'loading'; step: string }
  | { status: 'done'; text: string }
  | { status: 'failed'; message: string };

/**
 * A report's AI summary, asked for on request and cancelled when the screen closes. As on the web it
 * is `available` when the server has AI on and the report has content, and needs a subscription (or
 * the admin role).
 */
export function useAiSummary(content: string) {
  const session = useSession();
  const [state, setState] = useState<AiSummaryState>({ status: 'idle' });
  const [enabled, setEnabled] = useState(true);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    let open = true;
    void getAppSettings().then((settings) => {
      if (open) setEnabled(settings.aiEnabled);
    });
    return () => {
      open = false;
      request.current?.abort();
    };
  }, []);

  const text = content.trim();

  const run = () => {
    if (state.status === 'loading' || !text || session.status !== 'signed_in') return;
    if (session.session.role !== 'admin' && !session.session.hasSubscription) {
      toast.warning('AI summary needs an active subscription');
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setState({ status: 'loading', step: '' });
    summarize(text, {
      signal: controller.signal,
      onStep: (step) => {
        if (!controller.signal.aborted) setState({ status: 'loading', step });
      },
    })
      .then((summary) => {
        if (!controller.signal.aborted) setState({ status: 'done', text: summary });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setState({ status: 'failed', message: getErrorMessage(error) });
      });
  };

  return { available: enabled && text !== '', state, run };
}
