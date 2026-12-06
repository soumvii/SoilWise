import React from 'react';

/**
 * Lightweight, zero-dependency editorial SVG artwork depicting terraced farm fields,
 * soil horizons (topsoil, subsoil, bedrock), and young crop shoots.
 * Designed for instant rendering even in low-bandwidth rural environments.
 */
export function SoilHorizonIllustration({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 640 400"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Minimalist topographic hillside and botanical root-horizon illustration"
      className={`w-full h-auto block ${className}`}
    >
      <defs>
        <linearGradient id="swSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FAF8F3" />
          <stop offset="100%" stopColor="#EFECE2" />
        </linearGradient>
        <radialGradient id="swSunGlow" cx="0.78" cy="0.24" r="0.34">
          <stop offset="0%" stopColor="#E9CC82" stopOpacity="0.48" />
          <stop offset="55%" stopColor="#E9CC82" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#E9CC82" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="swRidgeFar" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E3ECE2" />
          <stop offset="100%" stopColor="#D3E1D1" />
        </linearGradient>
        <linearGradient id="swRidgeMid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#C1D5BE" />
          <stop offset="100%" stopColor="#A9C4A6" />
        </linearGradient>
        <linearGradient id="swRidgeFore" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#5D8C6A" />
          <stop offset="100%" stopColor="#41704E" />
        </linearGradient>
        <linearGradient id="swEarthA" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#EFE9DA" />
          <stop offset="100%" stopColor="#E5DEC9" />
        </linearGradient>
        <linearGradient id="swEarthB" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#DFD6C2" />
          <stop offset="100%" stopColor="#D4C9B2" />
        </linearGradient>
      </defs>

      {/* Atmospheric morning sky */}
      <rect width="640" height="400" fill="url(#swSky)" />
      <rect width="640" height="280" fill="url(#swSunGlow)" />

      {/* Subtle topographic horizon rings */}
      <circle cx="500" cy="96" r="24" fill="#E8C97A" fillOpacity="0.55" />
      <circle cx="500" cy="96" r="44" stroke="#D9B15F" strokeOpacity="0.24" strokeWidth="1" />
      <circle cx="500" cy="96" r="68" stroke="#D9B15F" strokeOpacity="0.12" strokeWidth="1" strokeDasharray="3 5" />

      {/* Distant mist ridge */}
      <path
        d="M0 162C96 126 192 134 286 164C386 196 492 122 640 144V260H0V162Z"
        fill="url(#swRidgeFar)"
      />

      {/* Mid sage terrace */}
      <path
        d="M0 192C126 166 244 206 374 178C474 156 562 168 640 184V276H0V192Z"
        fill="url(#swRidgeMid)"
      />

      {/* Delicate contour lines across hillside */}
      <path
        d="M0 206C136 184 252 218 386 194C482 176 564 186 640 198"
        stroke="#FAF8F3"
        strokeOpacity="0.48"
        strokeWidth="1"
      />
      <path
        d="M0 220C148 202 276 232 414 212C504 198 578 204 640 214"
        stroke="#FAF8F3"
        strokeOpacity="0.34"
        strokeWidth="1"
      />

      {/* Cultivated crest */}
      <path
        d="M0 232C152 214 304 246 462 224C530 214 588 218 640 228V288H0V232Z"
        fill="url(#swRidgeFore)"
      />

      {/* Minimalist botanical sprouts along the crest */}
      <g stroke="#1B4332" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
        {/* Stem 1 */}
        <path d="M128 225V188" />
        <path d="M128 207C116 203 110 194 111 185C120 186 127 195 128 207Z" fill="#89B390" fillOpacity="0.88" />
        <path d="M128 199C139 194 146 185 147 176C137 177 130 187 128 199Z" fill="#B2D1B7" fillOpacity="0.92" />

        {/* Stem 2 (featured blossom/seed head) */}
        <path d="M254 228V176" />
        <path d="M254 202C240 197 233 186 234 176C244 177 252 188 254 202Z" fill="#7CA884" fillOpacity="0.9" />
        <path d="M254 192C268 186 276 175 277 165C265 166 257 178 254 192Z" fill="#B2D1B7" fillOpacity="0.95" />
        <circle cx="254" cy="173" r="3" fill="#E9CC82" />

        {/* Stem 3 */}
        <path d="M388 230V189" />
        <path d="M388 209C377 205 371 196 372 188C381 189 387 197 388 209Z" fill="#89B390" fillOpacity="0.88" />
        <path d="M388 201C399 196 406 187 407 179C397 180 390 189 388 201Z" fill="#B2D1B7" fillOpacity="0.92" />

        {/* Stem 4 */}
        <path d="M508 222V183" />
        <path d="M508 202C497 198 491 190 492 181C500 182 506 190 508 202Z" fill="#89B390" fillOpacity="0.88" />
        <path d="M508 194C519 189 525 181 526 173C516 174 510 182 508 194Z" fill="#B2D1B7" fillOpacity="0.92" />
      </g>

      {/* Warm mineral soil horizons (soft sand & limestone palette) */}
      <path
        d="M0 268C164 256 336 278 498 263C552 258 598 261 640 266V336H0V268Z"
        fill="url(#swEarthA)"
      />
      <path
        d="M0 326C184 316 364 338 526 323C568 319 606 322 640 326V400H0V326Z"
        fill="url(#swEarthB)"
      />

      {/* Horizon separator hairlines */}
      <path
        d="M0 268C164 256 336 278 498 263C552 258 598 261 640 266"
        stroke="#1B4332"
        strokeOpacity="0.16"
        strokeWidth="1"
      />
      <path
        d="M0 326C184 316 364 338 526 323C568 319 606 322 640 326"
        stroke="#1B4332"
        strokeOpacity="0.12"
        strokeWidth="1"
        strokeDasharray="4 4"
      />

      {/* Fine botanical root traceries */}
      <g stroke="#1B4332" strokeOpacity="0.22" strokeWidth="1.15" strokeLinecap="round">
        <path d="M128 265C126 286 119 302 109 316" />
        <path d="M128 279C136 294 143 306 148 317" />
        <path d="M254 268C252 296 243 324 230 350" />
        <path d="M254 287C266 308 275 328 284 344" />
        <path d="M388 269C388 292 380 310 370 326" />
        <path d="M508 263C510 292 518 318 528 344" />
        <path d="M508 285C498 302 490 316 483 328" />
      </g>

      {/* Subtle survey pin marker at key crest stem */}
      <g stroke="#1B4332" strokeOpacity="0.28" strokeWidth="1">
        <circle cx="254" cy="228" r="7" />
        <path d="M254 218V222M254 234V238M244 228H248M260 228H264" />
      </g>
    </svg>
  );
}

export function SoilwiseMark({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <rect width="32" height="32" rx="8" fill="#1B4332" />
      <path
        d="M16 23V12"
        stroke="#FAF8F3"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M16 17C12 16.5 9.5 13.5 9.5 10C13 10.2 15.6 12.8 16 17Z"
        fill="#A3C9A8"
      />
      <path
        d="M16 14.5C19.8 13.8 22.5 11 22.5 7.5C19 7.8 16.4 10.5 16 14.5Z"
        fill="#FAF8F3"
      />
      <path
        d="M7 23.5C10.5 22.5 21.5 22.5 25 23.5"
        stroke="#E8C97A"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
