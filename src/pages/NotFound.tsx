import { Link } from 'react-router-dom';
import { Card } from '../components/ui';

export default function NotFound() {
  return (
    <Card className="mx-auto max-w-md p-8 text-center">
      <h1 className="text-xl font-black">Page not found</h1>
      <p className="mt-2 text-ink-muted">That page doesn't exist.</p>
      <Link to="/" className="mt-4 inline-block font-bold text-brand-dark">Back to home</Link>
    </Card>
  );
}
