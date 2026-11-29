export type User = {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  role: string;
};

export type Session = {
  access: string;
  refresh: string;
  user: User;
};

const KEY = "auth";

// remember = true  -> localStorage (survives closing the browser)
// remember = false -> sessionStorage (cleared when the tab closes)
export const saveSession = (session: Session, remember: boolean) => {
  clearSession();
  const storage = remember ? localStorage : sessionStorage;
  storage.setItem(KEY, JSON.stringify(session));
};

export const getSession = (): Session | null => {
  const raw = localStorage.getItem(KEY) ?? sessionStorage.getItem(KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Session;
  } catch {
    return null;
  }
};

export const clearSession = () => {
  localStorage.removeItem(KEY);
  sessionStorage.removeItem(KEY);
};