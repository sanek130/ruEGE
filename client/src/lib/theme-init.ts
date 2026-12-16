(() => {
  let saved: string | null = null;
  try { saved = localStorage.getItem('ruege-theme'); } catch { /* localStorage unavailable */ }
  document.documentElement.dataset.theme = saved === 'light' || saved === 'dark'
    ? saved
    : (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
})();
