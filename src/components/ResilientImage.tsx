import { useState } from 'react';
import { Gift } from 'lucide-react';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackTitle = 'Ashayam Secret Santa 2026',
}: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#113626] via-[#14422E] to-[#4A121C] text-[#FAF8F4] p-8 text-center ${className}`}
      >
        <Gift className="w-10 h-10 text-[#CFA75E] mb-3" strokeWidth={1.5} />
        <p className="font-serif text-lg tracking-tight">{fallbackTitle}</p>
        <p className="text-xs text-[#E5DEC9]/80 mt-1">Spread Joy. Share Smiles.</p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
