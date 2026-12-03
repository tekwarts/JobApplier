(() => {
  function create(container, onChange) {
    function read() { return [...container.children].filter(el => el.dataset.answerRow).map(row => ({ question: row.querySelector('[data-key="question"]').value.trim(), answer: row.querySelector('[data-key="answer"]').value.trim() })); }
    function render(entries = []) {
      container.replaceChildren();
      for (const entry of entries) {
        const row = document.createElement('fieldset'); row.dataset.answerRow = 'true'; row.className = 'history-entry';
        const legend = document.createElement('legend'); legend.textContent = 'Saved answer'; row.append(legend);
        for (const [key, caption] of [['question','Exact application question'], ['answer','Your answer (use the option text for dropdowns)']]) {
          const id = `answer-${crypto.randomUUID()}-${key}`, label = document.createElement('label'); label.htmlFor = id; label.textContent = caption;
          const input = document.createElement('textarea'); input.id = id; input.dataset.key = key; input.value = entry[key] || ''; input.maxLength = key === 'question' ? 1000 : 5000; input.rows = key === 'question' ? 2 : 3;
          const field = document.createElement('div'); field.className = 'field'; field.append(label, input); row.append(field);
        }
        const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Remove answer'; remove.onclick = () => { const next = read(); next.splice([...container.children].indexOf(row),1); render(next); onChange(); }; row.append(remove); container.append(row);
      }
    }
    container.addEventListener('input', onChange);
    return { render, read, add() { const entries = read(); if (entries.length >= 100) throw new Error('Keep saved answers to 100 or fewer.'); entries.push({}); render(entries); onChange(); } };
  }
  function validate(entries) {
    if (!Array.isArray(entries) || entries.length > 100) throw new Error('Keep saved answers to 100 or fewer.');
    const seen = new Set();
    return entries.map((entry, index) => {
      const question = String(entry.question || '').trim(), answer = String(entry.answer || '').trim();
      if (!question || !answer) throw new Error(`Saved answer ${index + 1}: enter both a question and an answer, or remove it.`);
      const key = question.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
      if (seen.has(key)) throw new Error('Keep one saved answer per application question.'); seen.add(key);
      if (question.length > 1000 || answer.length > 5000) throw new Error('A saved question or answer is too long.');
      return { question, answer };
    });
  }
  const api = { create, validate }; globalThis.ApplyKitAnswersEditor = api; if (typeof module !== 'undefined') module.exports = api;
})();
