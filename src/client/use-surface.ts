import { useEvent } from '@siberiacancode/reactuse';
import { useEffect, useRef, useState } from 'react';

import type { Reaction } from '../shared/catalog';
import type { HostMessage, State } from '../shared/protocol';

import { readMessage, send } from './bridge';

export function useSurface() {
  const [state, setState] = useState<State>();
  const [active, setActive] = useState(true);
  const [documentVisible, setDocumentVisible] = useState(!document.hidden);
  const [idle, setIdle] = useState(false);
  const [error, setError] = useState('');
  const revisionRef = useRef(-1);
  const reactionRef = useRef<(event: Reaction) => void>(() => {});
  const onMessage = useEvent((message: HostMessage) => {
    if (message.type === 'state' && message.revision >= revisionRef.current) {
      revisionRef.current = message.revision;
      setState(message.state);
    }
    if (message.type === 'runtime') {
      setActive(message.active);
      setIdle(message.idle);
    }
    if (message.type === 'reaction') reactionRef.current(message.event);
    if (message.type === 'error') setError(message.message);
  });
  useEffect(() => {
    const listener = (event: MessageEvent<unknown>) => {
      const result = readMessage(event.data);
      if (result.success) onMessage(result.data);
    };
    const visibility = () => setDocumentVisible(!document.hidden);
    let lastActivity = 0;
    const activity = () => {
      const now = Date.now();
      if (now - lastActivity < 1000) return;
      lastActivity = now;
      send({ type: 'activity' });
    };
    window.addEventListener('message', listener);
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pointerdown', activity);
    window.addEventListener('pointermove', activity, { passive: true });
    window.addEventListener('keydown', activity);
    send({ type: 'ready' });
    return () => {
      window.removeEventListener('message', listener);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pointerdown', activity);
      window.removeEventListener('pointermove', activity);
      window.removeEventListener('keydown', activity);
    };
  }, [onMessage]);
  return {
    state,
    active: active && documentVisible,
    idle,
    error,
    dismissError: () => setError(''),
    reaction: reactionRef
  };
}
