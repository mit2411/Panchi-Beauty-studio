import { useState } from 'react';
import { Sparkles } from 'lucide-react';

interface StudioImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function StudioImage({
  src,
  alt,
  className = '',
  fallbackLabel,
}: StudioImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#FBF4F3] via-[#F5E6E8] to-[#EFE2D5] text-[#9E4B5A] ${className}`}
      >
        <Sparkles className="w-6 h-6 mb-2 opacity-70" />
        <span className="font-serif text-sm text-[#655553] px-4 text-center">
          {fallbackLabel || alt}
        </span>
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
