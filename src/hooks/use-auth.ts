import { useEffect, useState } from 'react';
import { currentUser, pb } from '@/app/cloud/client';

/** Вошедший пользователь или `null`. */
export function useAuth() {
  const [user, setUser] = useState(currentUser);
  useEffect(() => pb.authStore.onChange(() => setUser(currentUser()), true), []);
  return user;
}
