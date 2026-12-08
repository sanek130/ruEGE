export function countdown(startedAt, minutes, now) {
  return Math.max(0, new Date(startedAt).getTime() + minutes * 60000 - now);
}

export function formatDuration(seconds) {
  const full = Math.max(0, Math.floor(seconds || 0));
  const minutes = Math.floor(full / 60);
  return `${minutes}:${String(full % 60).padStart(2, '0')}`;
}
