import { PLANS } from '../config.js';
import { Page } from '../components/Layout.jsx';

// Stripe Checkout's success page (supabase/functions/billing success_url).
export function Thanks() {
  return <Page><div className="wrap simple"><div className="card">
    <img src="/icon.svg" alt="" /><h1>You’re on Premium.</h1>
    <p>{`Thanks for upgrading. You now have ${PLANS.premium.aiResponses.toLocaleString('en-US')} JobFiller AI responses a month and unlimited profiles.`} Go back to JobFiller; your plan updates there within a few seconds.</p>
    <a className="btn btn-primary" href="/">Back to JobFiller</a>
  </div></div></Page>;
}
