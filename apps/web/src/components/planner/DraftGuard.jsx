import { useEffect, useRef, useState } from 'react';
import { useBlocker } from 'react-router-dom';
import Modal, { primaryButton, secondaryButton } from './Modal.jsx';

function DiscardDialog({ busy, onKeep, onDiscard }) {
  return <Modal title={busy ? 'Saving your event…' : 'Leave this draft?'} busy={busy} onClose={onKeep}>
    <p className="text-sm text-muted">{busy ? 'Wait for this save to finish before leaving.' : 'Your changes have not been saved.'}</p>
    {!busy && <div className="mt-5 flex justify-end gap-3">
      <button className={secondaryButton} onClick={onKeep}>Keep editing</button>
      <button className={primaryButton} onClick={onDiscard}>Discard draft</button>
    </div>}
  </Modal>;
}

// Only dirty/busy editors register a router blocker. A sidebar and its edit dialog
// can coexist without competing blockers while only one of them has a draft.
function NavigationGuard({ approved, blockerRef, busy, onDiscard }) {
  const blocker = useBlocker(({ currentLocation, nextLocation }) => !approved.current
    && (currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search));
  blockerRef.current = blocker;
  useEffect(() => () => { blockerRef.current = null; }, [blockerRef]);
  return blocker.state === 'blocked' && <DiscardDialog busy={busy} onKeep={() => blocker.reset()} onDiscard={() => {
    approved.current = true;
    onDiscard?.();
    blocker.proceed();
    queueMicrotask(() => { approved.current = false; });
  }} />;
}

/** Router back/forward, page actions and local selection share the same decision. */
export function useDraftGuard(dirty, busy = false, onDiscard) {
  const approved = useRef(false);
  const blockerRef = useRef(null);
  const [nextAction, setNextAction] = useState(null);
  const active = dirty || busy;
  useEffect(() => {
    if (!active) return;
    const warn = e => { e.preventDefault(); e.returnValue = ''; };
    const guardAction = event => { event.preventDefault(); if (!busy) setNextAction(() => event.detail); };
    window.addEventListener('beforeunload', warn);
    window.addEventListener('jadoo:before-plan-action', guardAction);
    return () => { window.removeEventListener('beforeunload', warn); window.removeEventListener('jadoo:before-plan-action', guardAction); };
  }, [active, busy]);
  function allow(action) {
    blockerRef.current?.reset?.();
    approved.current = true;
    try { action?.(); } finally { approved.current = false; }
  }
  return {
    allow,
    attempt: action => { if (busy) return; if (dirty) setNextAction(() => action); else allow(action); },
    dialog: <>
      {active && <NavigationGuard approved={approved} blockerRef={blockerRef} busy={busy} onDiscard={onDiscard} />}
      {nextAction && <DiscardDialog busy={busy} onKeep={() => setNextAction(null)} onDiscard={() => { const action = nextAction; setNextAction(null); onDiscard?.(); allow(action); }} />}
    </>,
  };
}

/** Shared header actions must ask an active editor before changing its context. */
export function requestPlanAction(action) {
  const event = new window.CustomEvent('jadoo:before-plan-action', { cancelable: true, detail: action });
  if (window.dispatchEvent(event)) action();
}
