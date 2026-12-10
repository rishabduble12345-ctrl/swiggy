import { useState } from 'react';
import { IMAGE_HEIGHT, IMAGE_WIDTH } from '../data/images';

type Props = {
  src: string;
  alt: string;
  colors: [string, string];
  className?: string;
  eager?: boolean;
};

// The coloured gradient is the placeholder: it shows at once and the image fades in
// over it when loaded. Images are local files, lazy-loaded, with fixed dimensions.
export function FoodImage({ src, alt, colors, className = '', eager = false }: Props) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <div
      className={`relative overflow-hidden ${className}`}
      style={{ background: `linear-gradient(135deg, ${colors[0]}, ${colors[1]})` }}
    >
      {!failed && (
        <img
          src={src}
          alt={alt}
          width={IMAGE_WIDTH}
          height={IMAGE_HEIGHT}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`h-full w-full object-cover transition-opacity duration-500 ${loaded ? 'opacity-100' : 'opacity-0'}`}
        />
      )}
      {failed && (
        <span className="absolute inset-x-0 bottom-0 p-3 text-sm font-bold text-white">{alt}</span>
      )}
    </div>
  );
}
