export default function CommonLoader({ label }) {
  if (label) {
    return (
      <div role="status" className="vastra-section">
        {label}
      </div>
    );
  }

  return (
    <div role="status" className="vastra-splash" aria-label="Loading Vastra">
      <svg
        className="vastra-bloom"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 144 110"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="zari-loader" x2="0.8" y2="1">
            <stop stopColor="#936024" />
            <stop offset=".42" stopColor="#d6ad59" />
            <stop offset=".7" stopColor="#b48330" />
            <stop offset="1" stopColor="#835325" />
          </linearGradient>
          <linearGradient id="silk-loader" x2="0" y2="1">
            <stop stopColor="#fffbf2" />
            <stop offset="1" stopColor="#f4e4bf" />
          </linearGradient>
        </defs>
        <g
          stroke="url(#zari-loader)"
          strokeWidth="2.2"
          strokeLinejoin="round"
          fill="url(#silk-loader)"
        >
          <path d="M72 91Q27 102 10 56Q53 56 72 91Z" />
          <path d="M72 91Q117 102 134 56Q91 56 72 91Z" />
          <path d="M72 91Q25 85 29 33Q72 47 72 91Z" />
          <path d="M72 91Q119 85 115 33Q72 47 72 91Z" />
          <path d="M72 91Q32 60 72 23Q112 60 72 91Z" />
          <path
            d="M72 85Q57 65 72 45Q87 65 72 85Z"
            fill="url(#zari-loader)"
            stroke="none"
          />
          <path
            d="M45 102Q72 93 99 102"
            strokeLinecap="round"
            fill="none"
          />
        </g>
        <path
          fill="#b28437"
          d="M72 1Q73 9 79 10Q73 11 72 19Q71 11 65 10Q71 9 72 1Z"
        />
      </svg>
      <span aria-hidden="true">VASTRA</span>
    </div>
  );
}
