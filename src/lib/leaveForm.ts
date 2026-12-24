import { router, useNavigation, usePreventRemove } from 'expo-router';
import { useEffect, useState } from 'react';

import { confirm } from './confirm';
import { showNotice } from './notice';

type Leave = () => void;

/** The open forms, newest last. Each entry stops its form from asking, then leaves. */
const openForms: ((leave: Leave) => void)[] = [];

/** Closes a form after it was saved or its item deleted, and says what happened. */
export function finishForm(message: string) {
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const form = openForms.at(-1);
  if (form) form(leave);
  else leave();
  showNotice(message);
}

/** Asks before leaving a form when its values differ from the ones it opened with. Also covers closing the browser tab. */
export function useUnsavedGuard(values: unknown) {
  const navigation = useNavigation();
  const now = JSON.stringify(values);
  const [opened] = useState(now);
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
