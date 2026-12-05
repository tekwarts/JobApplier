import { PLANS } from '../config.js';
import { Page } from '../components/Layout.jsx';

// Stripe Checkout's success page (supabase/functions/billing success_url).
export function Thanks() {
  const pass = new URLSearchParams(location.search).get('plan') === 'pass';
  return <Page><div className="wrap simple"><div className="card">
    <img src="/icon.svg" alt="" /><h1>{pass ? 'Your Sprint Pass is on.' : 'You’re on Pro.'}</h1>
    <p>{pass ? `Thanks. For the next ${PLANS.pass.days} days you have everything in Pro and ${PLANS.pass.aiApps} applications with JobFiller AI. It never renews.`
      : `Thanks for upgrading. You now have ${PLANS.pro.aiApps} applications a month with JobFiller AI, unlimited profiles, and JobFiller AI reads your résumé.`} Go back to JobFiller; your plan updates there within a few seconds.</p>
    <a className="btn btn-primary" href="/">Back to JobFiller</a>
  </div></div></Page>;
}
