'use client';

export default function YouTubeLogo({ size = 24, showWordmark = false, className = '' }) {
  // Official YouTube Brand Assets:
  // Red: #FF0000
  // Triangle: White (#FFFFFF)
  const height = size;
  const width = showWordmark ? Math.round(size * 4.2) : Math.round(size * 1.4);

  if (showWordmark) {
    return (
      <svg
        width={width}
        height={height}
        viewBox="0 0 116 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        style={{ display: 'inline-block', verticalAlign: 'middle', flexShrink: 0 }}
      >
        <g transform="translate(0, 2)">
          {/* Official YouTube Red Rounded Rectangle */}
          <path
            d="M27.46 3.08C27.13 1.86 26.17 0.9 24.95 0.57C22.74 0 14 0 14 0C14 0 5.26 0 3.05 0.57C1.83 0.9 0.87 1.86 0.54 3.08C0 5.29 0 10 0 10C0 10 0 14.71 0.54 16.92C0.87 18.14 1.83 19.1 3.05 19.43C5.26 20 14 20 14 20C14 20 22.74 20 24.95 19.43C26.17 19.1 27.13 18.14 27.46 16.92C28 14.71 28 10 28 10C28 10 28 5.29 27.46 3.08Z"
            fill="#FF0000"
          />
          {/* Official White Play Triangle */}
          <polygon points="11.2,14.3 18.5,10 11.2,5.7" fill="#FFFFFF" />
        </g>
        {/* Official YouTube Text */}
        <text x="36" y="18" fill="currentColor" fontSize="17" fontWeight="800" letterSpacing="-0.4" fontFamily="system-ui, -apple-system, sans-serif">
          YouTube
        </text>
      </svg>
    );
  }

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 28 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={{ display: 'inline-block', verticalAlign: 'middle', flexShrink: 0 }}
    >
      {/* Official YouTube Red Rounded Rectangle */}
      <path
        d="M27.46 3.08C27.13 1.86 26.17 0.9 24.95 0.57C22.74 0 14 0 14 0C14 0 5.26 0 3.05 0.57C1.83 0.9 0.87 1.86 0.54 3.08C0 5.29 0 10 0 10C0 10 0 14.71 0.54 16.92C0.87 18.14 1.83 19.1 3.05 19.43C5.26 20 14 20 14 20C14 20 22.74 20 24.95 19.43C26.17 19.1 27.13 18.14 27.46 16.92C28 14.71 28 10 28 10C28 10 28 5.29 27.46 3.08Z"
        fill="#FF0000"
      />
      {/* Official White Play Triangle */}
      <polygon points="11.2,14.3 18.5,10 11.2,5.7" fill="#FFFFFF" />
    </svg>
  );
}
