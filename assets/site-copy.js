(async () => {
  const blocks = [...document.querySelectorAll('[data-copy]')];
  if (!blocks.length) return;
  try {
    const response = await fetch('/api/site-content');
    if (!response.ok) return;
    const { values } = await response.json();
    for (const element of blocks) {
      const text = values?.[element.dataset.copy];
      if (typeof text === 'string' && text.trim()) element.textContent = text;
    }
  } catch {
    // The page already contains its published fallback text.
  }
})();
