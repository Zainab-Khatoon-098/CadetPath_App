import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const USERS_KEY = 'cadetpath.users';
const SESSION_KEY = 'cadetpath.session';

export type Student = {
  name: string;
  email: string;
  phone: string;
  password: string;
};

export type AppPreferences = {
  colorScheme: 'Light' | 'Dark';
};

const defaultPreferences: AppPreferences = {
  colorScheme: 'Light',
};

type AuthContextValue = {
  user: Student | null;
  ready: boolean;
  preferences: AppPreferences;
  updatePreferences: (preferences: AppPreferences) => Promise<void>;
  signUp: (student: Student) => Promise<void>;
  signIn: (email: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function preferencesKey(email: string) {
  return `cadetpath.preferences.${encodeURIComponent(email)}`;
}

async function getPreferences(email: string): Promise<AppPreferences> {
  const saved = await AsyncStorage.getItem(preferencesKey(email));
  if (!saved) return defaultPreferences;
  const parsed: unknown = JSON.parse(saved);
  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('Saved preferences are not valid.');
  }
  const value = parsed as Partial<AppPreferences>;
  return { colorScheme: value.colorScheme === 'Dark' ? 'Dark' : 'Light' };
}

async function getUsers(): Promise<Student[]> {
  const saved = await AsyncStorage.getItem(USERS_KEY);
  if (!saved) return [];
  const parsed: unknown = JSON.parse(saved);
  if (!Array.isArray(parsed)) throw new Error('Saved account data is not valid.');
  return parsed as Student[];
}

export function AuthProvider({ children }: React.PropsWithChildren) {
  const [user, setUser] = useState<Student | null>(null);
  const [ready, setReady] = useState(false);
  const [preferences, setPreferences] = useState<AppPreferences>(defaultPreferences);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      try {
        const [sessionEmail, users] = await Promise.all([
          AsyncStorage.getItem(SESSION_KEY),
          getUsers(),
        ]);
        if (active && sessionEmail) {
          const restoredUser = users.find((savedUser) => savedUser.email === sessionEmail) ?? null;
          setUser(restoredUser);
          if (restoredUser) setPreferences(await getPreferences(restoredUser.email));
        }
      } catch (error) {
        console.error('Unable to restore the saved session.', error);
      } finally {
        if (active) setReady(true);
      }
    }
    void restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const signUp = useCallback(async (student: Student) => {
    const users = await getUsers();
    const email = student.email.trim().toLowerCase();
    if (users.some((savedUser) => savedUser.email.toLowerCase() === email)) {
      throw new Error('An account with this email already exists.');
    }
    const nextStudent = { ...student, email };
    await AsyncStorage.setItem(USERS_KEY, JSON.stringify([...users, nextStudent]));
    await AsyncStorage.setItem(SESSION_KEY, email);
    setPreferences(await getPreferences(email));
    setUser(nextStudent);
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const normalizedEmail = email.trim().toLowerCase();
    const users = await getUsers();
    const match = users.find(
      (savedUser) => savedUser.email.toLowerCase() === normalizedEmail && savedUser.password === password,
    );
    if (!match) return false;
    await AsyncStorage.setItem(SESSION_KEY, match.email);
    setPreferences(await getPreferences(match.email));
    setUser(match);
    return true;
  }, []);

  const updatePreferences = useCallback(async (nextPreferences: AppPreferences) => {
    if (!user) throw new Error('A signed-in account is required to save preferences.');
    await AsyncStorage.setItem(preferencesKey(user.email), JSON.stringify(nextPreferences));
    setPreferences(nextPreferences);
  }, [user]);

  const signOut = useCallback(async () => {
    await AsyncStorage.removeItem(SESSION_KEY);
    setUser(null);
    setPreferences(defaultPreferences);
  }, []);

  const value = useMemo(
    () => ({ user, ready, preferences, updatePreferences, signUp, signIn, signOut }),
    [user, ready, preferences, updatePreferences, signUp, signIn, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider.');
  return context;
}
