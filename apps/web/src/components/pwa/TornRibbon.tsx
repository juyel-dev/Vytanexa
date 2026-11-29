import { useId } from 'react';

/**
 * "Torn-Edge Black Ribbon": a solid black band with white content, square
 * corners, and irregular torn-paper ends — small white flecks near the tips
 * that fade out into soft grey fibres. Purely decorative SVG behind the
 * children; the straight middle is a plain rect so only the ends are rough.
 */
export function TornRibbon({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const torn = `${uid}-torn`;
  const fibre = `${uid}-fibre`;
  const fleck = `${uid}-fleck`;
  const fadeL = `${uid}-fadeL`;
  const fadeR = `${uid}-fadeR`;
  const maskL = `${uid}-maskL`;
  const maskR = `${uid}-maskR`;

  return (
    <div className={`relative isolate ${className}`}>
      <svg
        aria-hidden="true"
        focusable="false"
        className="pointer-events-none absolute inset-0 -z-10 h-full w-full overflow-visible"
        viewBox="0 0 400 60"
        preserveAspectRatio="none"
      >
        <defs>
          {/* Ragged, torn boundary for the end caps. */}
          <filter id={torn} x="-30%" y="-30%" width="160%" height="160%">
            <feTurbulence type="fractalNoise" baseFrequency="0.05 0.16" numOctaves="4" seed="11" result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="30" xChannelSelector="R" yChannelSelector="G" />
          </filter>

          {/* Soft grey fibres trailing past the torn ends. */}
          <linearGradient id={fadeL} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#000" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity="0.75" />
          </linearGradient>
          <linearGradient id={fadeR} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#000" stopOpacity="0.75" />
            <stop offset="1" stopColor="#000" stopOpacity="0" />
          </linearGradient>
          <filter id={fibre} x="0" y="-20%" width="100%" height="140%">
            <feTurbulence type="fractalNoise" baseFrequency="0.01 0.22" numOctaves="3" seed="4" result="n" />
            <feColorMatrix
              in="n"
              type="matrix"
              values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  2.2 0 0 0 -0.45"
              result="a"
            />
            <feComposite in="SourceGraphic" in2="a" operator="in" result="c" />
            <feGaussianBlur in="c" stdDeviation="2.2 0.7" />
          </filter>

          {/* Small white flecks, only near the ends. */}
          <filter id={fleck} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="1" seed="23" result="n" />
            <feColorMatrix
              in="n"
              type="matrix"
              values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  9 0 0 0 -6.1"
            />
          </filter>
          <linearGradient id={`${maskL}-g`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#fff" />
            <stop offset="1" stopColor="#000" />
          </linearGradient>
          <linearGradient id={`${maskR}-g`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#000" />
            <stop offset="1" stopColor="#fff" />
          </linearGradient>
          <mask id={maskL} maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="60">
            <rect x="26" y="0" width="52" height="60" fill={`url(#${maskL}-g)`} />
          </mask>
          <mask id={maskR} maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="60">
            <rect x="322" y="0" width="52" height="60" fill={`url(#${maskR}-g)`} />
          </mask>
        </defs>

        {/* fibres beyond the tips */}
        <rect x="-8" y="7" width="46" height="46" fill={`url(#${fadeL})`} filter={`url(#${fibre})`} />
        <rect x="362" y="7" width="46" height="46" fill={`url(#${fadeR})`} filter={`url(#${fibre})`} />

        {/* torn end caps */}
        <rect x="30" y="5" width="44" height="50" fill="#050505" filter={`url(#${torn})`} />
        <rect x="326" y="5" width="44" height="50" fill="#050505" filter={`url(#${torn})`} />

        {/* straight middle */}
        <rect x="54" y="5" width="292" height="50" fill="#050505" />

        {/* white flecks inside the black, near the torn ends */}
        <g mask={`url(#${maskL})`}>
          <rect x="26" y="5" width="52" height="50" filter={`url(#${fleck})`} />
        </g>
        <g mask={`url(#${maskR})`}>
          <rect x="322" y="5" width="52" height="50" filter={`url(#${fleck})`} />
        </g>
      </svg>
      {children}
    </div>
  );
}
