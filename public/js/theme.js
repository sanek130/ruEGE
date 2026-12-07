(() => {
  let saved;
  try { saved = localStorage.getItem('ruege-theme'); } catch { /* local storage unavailable */ }
  document.documentElement.dataset.theme = saved === 'light' || saved === 'dark'
    ? saved : (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
})();
