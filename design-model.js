(() => {
  const key = 'sangnyeomspace-design-model';
  const body = document.body;
  const button = document.getElementById('designModelToggle');
  if (!button) return;

  function setModelStyles(model) {
    const existing = document.querySelector('link[data-model-one-styles]');
    if (model !== '1') {
      existing?.remove();
      return;
    }
    if (existing) return;

    const stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = 'instagram.css?v=br11-20261225';
    stylesheet.dataset.modelOneStyles = '';
    stylesheet.addEventListener('error', () => {
      console.error('Unable to load model-one styles.');
    }, { once: true });
    const themeStyles = document.querySelector('style[data-theme]');
    document.head.insertBefore(stylesheet, themeStyles || null);
  }

  function apply(model) {
    const modelOne = model === '1';
    setModelStyles(modelOne ? '1' : '2');
    body.classList.toggle('theme-model2', !modelOne);
    body.classList.toggle('theme-model1', modelOne);
    button.textContent = modelOne ? '모델 2 보기' : '모델 1 보기';
    button.setAttribute('aria-label', modelOne ? '모델2 디자인 보기' : '모델1 디자인 보기');
    try {
      localStorage.setItem(key, modelOne ? '1' : '2');
    } catch (error) {
      console.warn('Unable to save the selected design model.', error);
    }
  }

  let saved = '2';
  try {
    saved = localStorage.getItem(key) || '2';
  } catch (error) {
    console.warn('Unable to read the selected design model.', error);
  }
  apply(saved);
  button.addEventListener('click', () => {
    apply(body.classList.contains('theme-model2') ? '1' : '2');
  });
})();
