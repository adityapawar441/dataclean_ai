function DataTable({ clean, x }) {
  const color = clean ? '#34d399' : '#94a3b8'
  return (
    <g transform={`translate(${x}, 18)`}>
      <rect width="182" height="172" rx="14" fill="#16233a" stroke={clean ? '#2e5863' : '#35445e'} />
      <path d="M1 43V14Q1 1 14 1H168Q181 1 181 14V43Z" fill={clean ? '#19323f' : '#202f48'} />
      <path d="M0 43H182M0 75H182M0 107H182M0 139H182M61 43V172M125 43V172" stroke="#30405a" />
      <g transform="translate(15 13)" stroke={color} strokeWidth="1.6" fill="none">
        <rect width="17" height="17" rx="3" />
        <path d="M0 6H17M6 6V17M0 11.5H17" />
      </g>
      <text x="42" y="27" fontSize="14" fontWeight="600" fill={clean ? '#8ceccd' : '#e1e9f5'}>
        {clean ? 'Clean dataset' : 'Raw dataset'}
      </text>

      {[0, 1, 2, 3].map((row) => (
        <g key={row} transform={`translate(0, ${59 + row * 32})`}>
          {row === 1 && !clean ? (
            <rect x="12" y="-6" width="36" height="12" rx="3" fill="#483a29" stroke="#fbbf24" strokeDasharray="3 3" />
          ) : (
            <rect x="12" y="-3" width={clean ? 36 : [28, 36, 36, 21][row]} height="6" rx="3" fill="#6c83a6" />
          )}
          <rect x="74" y="-3" width={clean ? 38 : [36, 25, 32, 22][row]} height="6" rx="3"
            fill={!clean && row === 2 ? '#fb7185' : '#526886'} />
          {clean ? (
            <g>
              <circle cx="153" r="9" fill="#10483f" />
              <path d="m149.5 0 2.5 2.5 4.8-5" fill="none" stroke="#4adeb3" strokeWidth="1.9"
                strokeLinecap="round" strokeLinejoin="round" />
            </g>
          ) : row === 1 ? (
            <path d="M141 0h24" stroke="#6c83a6" strokeWidth="6" strokeLinecap="round" />
          ) : (
            <g>
              <circle cx="153" r="9" fill={row === 2 ? '#503042' : '#483a29'} />
              {row === 2
                ? <path d="m150 -3 6 6m0-6-6 6" stroke="#fb7185" strokeWidth="1.8" strokeLinecap="round" />
                : <path d="M153 -4v4m0 3v.5" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" />}
            </g>
          )}
        </g>
      ))}
    </g>
  )
}

export default function DatasetIllustration() {
  return (
    <svg viewBox="0 0 540 208" role="img" aria-label="DataClean turns missing and inconsistent cells into checked rows"
      className="w-full overflow-visible">
      <defs>
        <radialGradient id="glow">
          <stop stopColor="#2563eb" stopOpacity=".5" />
          <stop offset="1" stopColor="#2563eb" stopOpacity="0" />
        </radialGradient>
        <pattern id="matrix" width="13" height="13" patternUnits="userSpaceOnUse">
          <circle cx="6" cy="6" r="1" fill="#4e6995" opacity=".5" />
        </pattern>
      </defs>
      <rect x="0" y="0" width="540" height="208" fill="url(#matrix)" />
      <circle cx="270" cy="104" r="105" fill="url(#glow)" />
      <g fill="none" stroke="#5385ed" strokeWidth="1.6">
        <path d="M182 59h19q12 0 12 12v12q0 10 11 10h21M182 149h19q12 0 12-12v-12q0-10 11-10h21"
          opacity=".65" strokeDasharray="4 4" />
        <path d="M295 93h21q11 0 11-10V71q0-12 12-12h19M295 115h21q11 0 11 10v12q0 12 12 12h19"
          opacity=".8" />
        <path d="M182 104h175" />
        <path d="m344 99 6 5-6 5" stroke="#93c5fd" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <DataTable x={2} />
      <DataTable clean x={356} />
      <g fill="#93c5fd">
        <circle cx="184" cy="59" r="3" /><circle cx="184" cy="104" r="3" /><circle cx="184" cy="149" r="3" />
        <circle cx="356" cy="59" r="3" /><circle cx="356" cy="149" r="3" />
      </g>
      <circle cx="270" cy="104" r="36" fill="#1e40af" fillOpacity=".25" stroke="#4674c5" strokeOpacity=".6" />
      <circle cx="270" cy="104" r="28" fill="#2563eb" stroke="#60a5fa" strokeWidth="1.5" />
      <path d="M267 90Q268 104 281 107Q268 109 267 122Q265 109 252 107Q265 104 267 90Z
        M280 85Q281 92 288 93Q281 94 280 101Q279 94 272 93Q279 92 280 85Z" fill="#fff" />
    </svg>
  )
}
