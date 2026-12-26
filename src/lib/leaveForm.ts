import { router, useNavigation, usePreventRemove } from 'expo-router';
import { useEffect, useState } from 'react';

import { confirm } from './confirm';
import { showNotice, type Notice } from './notice';

type Leave = () => void;

/** The open forms, newest last. Each entry stops its form from asking, then leaves. */
const openForms: ((leave: Leave) => void)[] = [];

const goBack: Leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Closes a form after it was saved or its item deleted, and says what happened. */
export function finishForm(message: string, action?: Notice['action']) {
  leaveOpenForm(goBack);
  showNotice(message, action);
}

/** Leaves the page without asking about an open form, for when the form can no longer be saved. */
export function leaveOpenForm(leave: Leave) {
  const form = openForms.at(-1);
  if (form) form(leave);
  else leave();
}

/** Closes the open form when its change has to wait for a connection. Does nothing when no form is open. */
export function leaveQueuedForm() {
  const form = openForms.at(-1);
  if (!form) return;
  form(goBack);
  showNotice("You’re offline. This will save when you’re back online, as long as Kinroot stays open.");
}

/**
 * Asks before leaving a form when its values differ from the ones it opened with, or from `saved` when
 * those can change while it's open. Also covers closing the browser tab.
 */
export function useUnsavedGuard(values: unknown, saved?: unknown) {
  const navigation = useNavigation();
  const now = JSON.stringify(values);
  const [first] = useState(now);
  const opened = saved === undefined ? first : JSON.stringify(saved);
  const [leaving, setLeaving] = useState<{ leave: Leave } | null>(null);
  const asks = now !== opened && !leaving;

  usePreventRemove(asks, async ({ data }) => {
    if (await confirm('Leave without saving?', 'What you typed will be lost.', 'Leave')) {
      setLeaving({ leave: () => navigation.dispatch(data.action) });
    }
  });

  // Leaves only after the form has stopped asking, or it would ask again. Keep this below usePreventRemove.
  useEffect(() => {
    leaving?.leave();
  }, [leaving]);

  useEffect(() => {
    const finish = (leave: Leave) => setLeaving({ leave });
    openForms.push(finish);
    return () => {
      openForms.splice(openForms.indexOf(finish), 1);
    };
  }, []);
}
