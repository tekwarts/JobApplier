import { PLANS } from '../config.js';
import { Page } from '../components/Layout.jsx';

// Stripe Checkout's success page (supabase/functions/billing success_url).
export function Thanks() {
  return <Page><div className="wrap simple"><div className="card">
    <img src="/icon.svg" alt="" /><h1>You’re on Pro.</h1>
    <p>Thanks for upgrading. You now have {PLANS.pro.toLocaleString()} ApplyKit AI requests a month. Go back to ApplyKit; your plan updates there within a few seconds.</p>
    <a className="btn btn-primary" href="/">Back to ApplyKit</a>
  </div></div></Page>;
}
