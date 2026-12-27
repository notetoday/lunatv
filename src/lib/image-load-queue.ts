'use client';

export const MAX_CONCURRENT_IMAGES = 3;

export interface ImageLoadTask {
  id: number;
  start: (task: ImageLoadTask) => void;
  priority: boolean;
  started: boolean;
  cancelled: boolean;
}

const pendingTasks: ImageLoadTask[] = [];
const activeTasks = new Map<number, ImageLoadTask>();
let nextTaskId = 1;

function pumpQueue() {
  while (activeTasks.size < MAX_CONCURRENT_IMAGES && pendingTasks.length > 0) {
    let nextIndex = pendingTasks.findIndex((task) => task.priority);
    if (nextIndex === -1) nextIndex = 0;
    const [task] = pendingTasks.splice(nextIndex, 1);
    if (task.cancelled) continue;
    task.started = true;
    activeTasks.set(task.id, task);
    task.start(task);
  }
}

export function enqueueImageTask(
  start: (task: ImageLoadTask) => void,
  priority: boolean,
): ImageLoadTask {
  const task: ImageLoadTask = {
    id: nextTaskId++,
    start,
    priority,
    started: false,
    cancelled: false,
  };
  pendingTasks.push(task);
  pumpQueue();
  return task;
}

export function finishImageTask(task: ImageLoadTask) {
  if (!task.started) {
    cancelImageTask(task);
    return;
  }
  if (activeTasks.delete(task.id)) {
    pumpQueue();
  }
}

export function cancelImageTask(task: ImageLoadTask) {
  task.cancelled = true;
  if (task.started) {
    if (activeTasks.delete(task.id)) {
      pumpQueue();
    }
    return;
  }
  const index = pendingTasks.indexOf(task);
  if (index !== -1) {
    pendingTasks.splice(index, 1);
  }
}
