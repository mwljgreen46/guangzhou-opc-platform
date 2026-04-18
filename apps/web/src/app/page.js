'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getToken, getUser, isAdmin } from '../lib/api';

export default function HomePage() {
  const router = useRouter();
  useEffect(() => {
    const token = getToken();
    if (!token) { router.replace('/login'); return; }
    const user = getUser();
    if (isAdmin(user)) {
      router.replace('/admin/dashboard');
    } else {
      router.replace('/dashboard');
    }
  }, []);
  return null;
}
