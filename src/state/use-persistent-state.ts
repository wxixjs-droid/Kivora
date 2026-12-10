import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createSnapshotWriter } from './snapshot-writer';

export function usePersistentState<T>(key: string, fallback: T, restore: (value: string | null) => T) {
  const [value, setValue] = useState(fallback);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const writer = useMemo(() => createSnapshotWriter(
    (snapshot) => AsyncStorage.setItem(key, snapshot), () => setStorageError(true),
  ), [key]);
  const readFailed = useRef(false);

  useEffect(() => {
    let current = true;
    AsyncStorage.getItem(key).then((saved) => {
      if (current) setValue(restore(saved));
    }).catch(() => {
      if (current) {
        readFailed.current = true;
        setStorageError(true);
      }
    }).finally(() => {
      if (current) setReady(true);
    });
    return () => { current = false; };
  }, [key, restore]);

  useEffect(() => {
    if (!ready || readFailed.current) return;
    const snapshot = JSON.stringify(value);
    void writer.schedule(snapshot);
  }, [ready, value, writer]);

  return { value, setValue, ready, storageError };
}
