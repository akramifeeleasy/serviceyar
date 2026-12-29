import React, { createContext, useContext, useMemo, useState, useCallback, useRef } from 'react';
import { DBShape, loadDB, saveDB, isGold } from '../lib/db';

interface Ctx {
  db: DBShape;
  setDB: (updater: (db: DBShape) => DBShape) => void;
  gold: boolean;
  toast: (msg: string, type?: 'success' | 'error' | '') => void;
  refresh: () => void;
}

const AppCtx = createContext<Ctx | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  // مرجع همگام از دیتابیس تا ذخیره‌سازی بلافاصله انجام شود و ناوبری بعدی داده تازه ببیند
  const dbRef = useRef<DBShape>(loadDB());
  const [db, setDbState] = useState<DBShape>(dbRef.current);
  const [toastMsg, setToastMsg] = useState<{ msg: string; type: string; key: number } | null>(null);

  const setDB = useCallback((updater: (db: DBShape) => DBShape) => {
    const next = updater(dbRef.current);
    dbRef.current = next;
    saveDB(next);
    setDbState(next);
  }, []);

  const refresh = useCallback(() => {
    const fresh = loadDB();
    dbRef.current = fresh;
    setDbState(fresh);
  }, []);

  const toast = useCallback((msg: string, type: 'success' | 'error' | '' = '') => {
    const key = Date.now();
    setToastMsg({ msg, type, key });
    setTimeout(() => {
      setToastMsg((cur) => (cur && cur.key === key ? null : cur));
    }, 2600);
  }, []);

  const gold = useMemo(() => isGold(db), [db]);

  return (
    <AppCtx.Provider value={{ db, setDB, gold, toast, refresh }}>
      {children}
      {toastMsg && <div className={`toast ${toastMsg.type}`}>{toastMsg.msg}</div>}
    </AppCtx.Provider>
  );
}

export function useApp(): Ctx {
  const ctx = useContext(AppCtx);
  if (!ctx) throw new Error('AppProvider missing');
  return ctx;
}
