'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  cancelImageTask,
  enqueueImageTask,
  finishImageTask,
  type ImageLoadTask,
} from '@/lib/image-load-queue';

export function useQueuedImage(src: string | undefined, priority = false) {
  const [readySrc, setReadySrc] = useState<string | null>(null);
  const taskRef = useRef<ImageLoadTask | null>(null);

  useEffect(() => {
    if (!src) return;

    let cancelled = false;
    const task = enqueueImageTask((startedTask) => {
      if (cancelled) return;
      taskRef.current = startedTask;
      setReadySrc(src);
    }, priority);

    return () => {
      cancelled = true;
      if (taskRef.current === task) {
        taskRef.current = null;
      }
      cancelImageTask(task);
    };
  }, [src, priority]);

  const release = useCallback(() => {
    const task = taskRef.current;
    if (!task) return;
    taskRef.current = null;
    finishImageTask(task);
  }, []);

  const queuedSrc = src && readySrc === src ? src : null;
  return { src: queuedSrc, release };
}
