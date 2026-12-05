// Optional practice from the onboarding's last screen: loads the same scripts JobFiller registers on job sites (background.js
// automaticScripts) and follows the dock to coach fill → answer what's left → submit. The background fills this page
// as the practice candidate and never tracks, learns or saves anything here (isPractice in background.js).
const $ = id => document.getElementById(id);
const OB = globalThis.ApplyKitOnboarding;
const SCRIPTS = ['rules.js', 'history-rules.js', 'adapters.js', 'application-policy.js', 'question-engine.js', 'page-context.js', 'language-model.js', 'history-platforms.js', 'form-engine.js', 'upload-manager.js', 'application-tracker.js', 'profile-match.js', 'dock.js', 'auto-bootstrap.js'];
const load = src => new Promise((resolve, reject) => { const s = document.createElement('script'); s.src = src; s.onload = resolve; s.onerror = () => reject(new Error(src)); document.body.append(s); });
let step = '', done = false, screen = 'intro';

function to(next) { if (screen === next) return; screen = next; OB.transition(() => { for (const id of ['intro', 'coach', 'ask']) $(id).hidden = id !== next; }); }
function show(next) {
  if (step === next || done) return;
  step = next;
  const order = ['fill', 'answer', 'review'], at = order.indexOf(next);
  for (const li of document.querySelectorAll('#steps li')) {
    const i = order.indexOf(li.dataset.step);
    li.classList.toggle('on', i === at); li.classList.toggle('ok', i < at);
  }
}
function finish() {
  if (done) return; done = true;
  for (const li of document.querySelectorAll('#steps li')) { li.classList.remove('on'); li.classList.add('ok'); }
  setTimeout(() => { to('ask'); setTimeout(() => $('yes').focus(), 600); }, 1100);
  // The dock's "Application sent" card has made its point; it would only cover the coach (and nothing was sent).
  setTimeout(() => { for (const el of document.querySelectorAll('[data-applykit-ui="true"]')) el.style.display = 'none'; }, 2600);
}
// Follows the dock: filling → questions or guesses waiting for you → ready to submit.
function watch() {
  const s = globalThis.__applyKitAutomatic?.inspect?.() || {}, kind = s.capsule || '';
  const waiting = (s.review || []).filter(r => r.level === 'needs').length, guesses = (s.review || []).filter(r => r.level === 'check').length;
  if (kind === 'submitting' || kind === 'submitted') return finish();
  if (kind === 'ready') show('review');
  else if (step && kind && kind !== 'filling' && kind !== 'hidden') {
    show('answer');
    $('answer-tip').textContent = waiting === 1 ? 'One question is waiting for you in the dock at the bottom. Tap an answer and it goes straight into the form.'
      : waiting > 1 ? `${waiting} questions are waiting for you in the dock at the bottom. Tap an answer and it goes straight into the form.`
      : guesses ? `JobFiller made ${guesses === 1 ? 'one guess' : guesses + ' guesses'} it wants you to confirm. In the dock, tap Looks right, or change the answer on the page.`
      : 'Anything JobFiller isn’t sure about waits for you in the dock. Tap an answer and it goes straight into the form.';
  }
}

$('start').onclick = async () => {
  to('coach'); show('fill');
  try { for (const src of SCRIPTS) await load(src); }
  catch (error) { $('answer-tip').textContent = `JobFiller couldn’t start (${error.message}). Reload the extension and try again.`; return; }
  setInterval(watch, 400);
};
// The made-up employer "receives" the application: the form gives way to a thank-you, as a real site would.
$('application').addEventListener('submit', event => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.checkValidity()) { form.reportValidity(); return; }
  form.hidden = true; $('thanks').hidden = false;
  finish();
});
$('yes').onclick = () => OB.leave('app/window.html#profiles');
$('again').onclick = () => { try { sessionStorage.clear(); } catch {} location.reload(); };
