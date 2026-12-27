'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { NAV_START_EVENT } from '@/lib/navigation-events';

export default function RouteProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentKey = `${pathname}?${searchParams.toString()}`;
  const [startedKey, setStartedKey] = useState<string | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const handleStart = () => {
      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current);
      }
      setStartedKey(currentKey);
      hideTimerRef.current = setTimeout(() => {
        setStartedKey(null);
        hideTimerRef.current = null;
      }, 15000);
    };

    window.addEventListener(NAV_START_EVENT, handleStart);
    return () => {
      window.removeEventListener(NAV_START_EVENT, handleStart);
      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
    };
  }, [currentKey]);

  if (!startedKey || startedKey !== currentKey) return null;

  return (
    <div
      className='fixed top-0 left-0 right-0 z-[70] h-0.5 overflow-hidden pointer-events-none'
      aria-hidden='true'
    >
      <div className='route-progress-bar h-full w-1/2 bg-gradient-to-r from-green-500 via-emerald-500 to-teal-500' />
    </div>
  );
}
