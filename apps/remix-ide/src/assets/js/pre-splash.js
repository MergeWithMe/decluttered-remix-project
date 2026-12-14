(function(){
  try {
    // 1) Determine theme from Remix config stored in localStorage
    var raw = localStorage.getItem('config-v0.8:.remix.config');
    var theme = '';
    var textSize = '';
    if (raw) {
      try {
        var cfg = JSON.parse(raw);
        textSize = cfg['settings/text-size'];
        theme = String((cfg && (cfg['settings/theme'] || (cfg.settings && (cfg.settings.theme || '')))) || '').toLowerCase();
      } catch (_) { theme = ''; }
    }

    var isLight = theme.indexOf('light') !== -1;
    document.documentElement.setAttribute('data-pre-theme', isLight ? 'light' : 'dark');

    // The sizes of the IDE are relative to this one. The settings panel changes it, see libs/remix-ui/settings
    document.documentElement.style.fontSize = textSize || '125%';

    // 2) Ensure the actual theme stylesheet is loaded ASAP (two themes supported)
    var existing = document.getElementById('pre-theme-css');
    if (!existing) {
      var href = isLight
        ? 'assets/css/themes/remix-light_powaqg.css'
        : 'assets/css/themes/remix-dark_tvx1s2.css';
      var link = document.createElement('link');
      link.id = 'pre-theme-css';
      link.rel = 'stylesheet';
      link.href = href;
      document.head.appendChild(link);
    }
  } catch (e) {
    // Last-resort fallback theme
    try { document.documentElement.setAttribute('data-pre-theme','dark'); } catch(_) {}
  }
})();
