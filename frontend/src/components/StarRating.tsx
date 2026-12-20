'use client';

import { Star } from 'lucide-react';

interface StarRatingProps {
  rating: number;
  count?: number;
  size?: 'sm' | 'md' | 'lg';
  interactive?: boolean;
  onChange?: (value: number) => void;
}

export function StarRating({
  rating,
  count,
  size = 'sm',
  interactive = false,
  onChange,
}: StarRatingProps) {
  const iconClass = size === 'lg' ? 'w-6 h-6' : size === 'md' ? 'w-5 h-5' : 'w-4 h-4';

  return (
    <div className="inline-flex items-center gap-1">
      <div className="flex items-center" aria-label={`Rated ${rating} out of 5 stars`}>
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = rating >= star - 0.25;
          const half = !filled && rating >= star - 0.75;
          const starEl = (
            <Star
              className={`${iconClass} ${
                filled || half ? 'fill-[#ffa41c] text-[#de7921]' : 'fill-transparent text-[#de7921]/50'
              }`}
            />
          );
          if (interactive && onChange) {
            return (
              <button
                key={star}
                type="button"
                onClick={() => onChange(star)}
                className="hover:scale-110 transition-transform focus:outline-none"
                aria-label={`Rate ${star} stars`}
              >
                {starEl}
              </button>
            );
          }
          return <span key={star}>{starEl}</span>;
        })}
      </div>
      {count !== undefined && (
        <span className="text-xs text-[#007185] font-medium ml-0.5">{count.toLocaleString()}</span>
      )}
    </div>
  );
}
