import { useState, type FormEvent } from 'react';
import { SitePage } from '@/components/marketing/SitePage';
import { SUPPORT_EMAIL } from '@/config/brand.mjs';

export function Contact() {
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  // There is no form backend: this opens the visitor's own mail app.
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const subject = encodeURIComponent(`Rampcut message from ${name}`);
    const body = encodeURIComponent(`${message}\n\n${name}`);
    window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`;
    setSent(true);
  };

  return (
    <SitePage
      path="/contact"
      name="Contact"
      title="Contact Rampcut: Support, Billing and Feedback"
      description="Email Rampcut about an export problem, a bill, a privacy request or feedback. Lists what to include so we can help without a second email."
      h1="Contact Rampcut"
      intro={<>Email <a className="site-link" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>, or write your message below.</>}
    >
      <section style={{ padding: '0 24px 80px' }}>
        <div className="site-text clay-body site-prose">
          <h2 className="clay-display">What to include</h2>
          <dl style={{ margin: '0 0 48px' }}>
            <dt>An export that failed</dt>
            <dd>Your browser, the length and resolution of the clip, and the message on screen. Don't send the video.</dd>
            <dt>Billing or a refund</dt>
            <dd>The email address you signed in with and the date of the payment.</dd>
            <dt>Privacy or deleting your account</dt>
            <dd>The email address on the account and what you want exported or deleted.</dd>
          </dl>

          <h2 className="clay-display">Write a message</h2>
          <form onSubmit={handleSubmit} className="site-form">
            <label>Your name<input type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required /></label>
            <label>Message<textarea rows={6} value={message} onChange={(e) => setMessage(e.target.value)} required /></label>
            <button type="submit" className="site-btn">Open in my mail app</button>
          </form>
          {sent && (
            <p role="status" style={{ marginTop: 16 }}>
              Your mail app should now be open with the message. If it isn't, email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
            </p>
          )}
        </div>
      </section>
    </SitePage>
  );
}
