import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { useAuth } from "@/context/AuthContext";
import { getBookings } from "@/features/bookings/api";
import type { Booking } from "@/features/bookings/types";
import { getRooms } from "@/features/rooms/api";
import type { Room } from "@/features/rooms/types";
import { getUsers } from "@/features/users/api";
import type { UserSummary } from "@/features/users/types";

interface AppDataContextType {
  rooms: Room[];
  bookings: Booking[];
  users: UserSummary[];
  /** true лише поки дані вантажаться вперше — тоді сторінки показують «Loading…». */
  loading: boolean;
  /** Текст помилки останнього завантаження, або null. */
  error: string | null;
  /**
   * Перезавантажити дані «тихо»: сторінка лишається на місці, відкриті діалоги не закриваються.
   * Не кидає помилок — їх видно в `error`.
   */
  refreshData: () => Promise<void>;
}

const AppDataContext = createContext<AppDataContextType | undefined>(undefined);

export function AppDataProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();

  const [rooms, setRooms] = useState<Room[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Номер останнього запиту: відповідь на старіший запит (наприклад, після виходу) ігнорується.
  const requestId = useRef(0);

  const refreshData = useCallback(async () => {
    const id = ++requestId.current;

    if (!user) {
      setRooms([]);
      setBookings([]);
      setUsers([]);
      setLoaded(false);
      setError(null);
      return;
    }

    try {
      const [roomsData, bookingsData, usersData] = await Promise.all([
        getRooms(),
        getBookings(),
        getUsers(),
      ]);
      if (id !== requestId.current) return;

      setRooms(roomsData);
      setBookings(bookingsData);
      setUsers(usersData);
      setError(null);
    } catch (loadError) {
      if (id !== requestId.current) return;
      console.error("Error loading app data:", loadError);
      setError(
        loadError instanceof Error ? loadError.message : "Failed to load data."
      );
    } finally {
      if (id === requestId.current) setLoaded(true);
    }
  }, [user]);

  useEffect(() => {
    if (authLoading) return;
    void refreshData();
  }, [authLoading, refreshData]);

  const loading = authLoading || (user !== null && !loaded);

  return (
    <AppDataContext.Provider
      value={{ rooms, bookings, users, loading, error, refreshData }}
    >
      {children}
    </AppDataContext.Provider>
  );
}

export function useAppData() {
  const context = useContext(AppDataContext);

  if (!context) {
    throw new Error("useAppData must be used within AppDataProvider");
  }

  return context;
}
