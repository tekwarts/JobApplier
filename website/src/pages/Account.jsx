import { Page } from '../components/Layout.jsx';

// Where Stripe's billing portal returns (supabase/functions/billing return_url). The account itself lives in the extension.
export function Account() {
  return <Page><div className="wrap simple"><div className="card">
    <img src="/icon.svg" alt="" /><h1>Manage your account in JobFiller.</h1>
    <p>Your plan, sync and billing live in the extension. Click the JobFiller icon in Chrome’s toolbar, then open <b>JobFiller account</b>.</p>
    <a className="btn btn-ghost" href="/">JobFiller home</a>
  </div></div></Page>;
}
