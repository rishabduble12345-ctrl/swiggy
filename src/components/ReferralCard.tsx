import { useEffect, useState } from 'react';
import { useStore } from '../store';
import { inviteMessage } from '../lib/pass';
import { Button, Card } from './ui';

export function ReferralCard({ code, campusName }: { code: string; campusName: string }) {
  const [note, setNote] = useState('');
  // Persist the code on first view: zustand only writes storage on a state change, so a
  // code that was never written would be regenerated on the next load.
  useEffect(() => { useStore.setState({ referralCode: code }); }, [code]);
  const copy = async (text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setNote(done);
    } catch {
      setNote('Copying is blocked in this browser. Select the text and copy it by hand.');
    }
  };
  return (
    <Card className="space-y-4 p-5" aria-labelledby="referral-title">
      <div>
        <h2 id="referral-title" className="font-extrabold">Invite a hostel mate</h2>
        <p className="mt-1 text-sm text-ink-muted">Share your code. It is random and does not show who you are.</p>
      </div>
      <p className="rounded-xl bg-brand-soft px-4 py-3 font-mono text-lg font-black tracking-widest text-brand-dark" aria-label={`Your invite code is ${code.split('').join(' ')}`}>{code}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => copy(code, 'Code copied.')}>Copy code</Button>
        <Button variant="outline" onClick={() => copy(inviteMessage(code, campusName), 'Invite message copied. Paste it into your hostel group.')}>Copy invite message</Button>
      </div>
      <p className="text-sm text-ink-muted" aria-live="polite">{note}</p>
      <p className="text-xs text-ink-muted">This build does not track invites or credit any reward for them.</p>
    </Card>
  );
}
