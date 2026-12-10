import { Card, SectionTitle } from '../components/ui';
import { PHOTO_CREDITS, photoPath } from '../data/photos';

export default function PhotoCredits() {
  const entries = Object.entries(PHOTO_CREDITS).sort(([a], [b]) => a.localeCompare(b));
  return (
    <div className="space-y-6">
      <SectionTitle
        title="Photo credits"
        page
        sub="Food photos come from Wikimedia Commons under open licences. They show the type of dish, not the exact plate a restaurant serves."
      />
      {entries.length === 0 ? (
        <Card className="p-6 text-ink-muted">No photos are bundled in this build. Pictures are drawn illustrations.</Card>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {entries.map(([key, c]) => (
            <li key={key}>
              <Card className="h-full overflow-hidden">
                <img src={photoPath(key)} alt={key.replace(/-/g, ' ')} width={800} height={500} loading="lazy" className="h-40 w-full object-cover" />
                <div className="space-y-1 p-3 text-sm">
                  <p className="font-bold capitalize">{key.replace(/-/g, ' ')}</p>
                  <p className="text-ink-muted">By {c.author}</p>
                  <p className="text-ink-muted">
                    {c.licenseUrl ? <a className="font-bold text-brand-dark underline" href={c.licenseUrl} target="_blank" rel="noreferrer">{c.license}</a> : c.license}
                    {' · '}
                    <a className="font-bold text-brand-dark underline" href={c.source} target="_blank" rel="noreferrer">Source</a>
                  </p>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
