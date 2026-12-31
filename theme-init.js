(function () {
  try {
    var saved = localStorage.getItem('kampus-theme');
    var dark = saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#070b14' : '#f4efe7');
    var acc = localStorage.getItem('kampus_accent');
    if (acc === 'navy' || acc === 'forest' || acc === 'lavender') {
      document.documentElement.setAttribute('data-accent', acc);
    }
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'light');
  }
})();
