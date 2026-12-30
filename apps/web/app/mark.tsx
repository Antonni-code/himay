/** The same drawing as public/himay.svg, which browsers show in the tab. A test keeps the two alike. */
export const LINES = [
  'M5 9C10 5.5 16 3.5 23 3.5M15.5 27C17.5 19.5 22 14.5 29 12',
  'M25.5 7.5C15.5 9.5 8 15 6.3 21.5C5 27 10.5 29 16.5 29C21.5 29 26.5 28.2 30 26',
];

/** A ball of yarn with one strand taken out: what Himay does to a page. */
export function Mark() {
  const [wound, loose] = LINES;
  return (
    <svg className="mark" viewBox="2 0 30 32" aria-hidden="true">
      <mask id="himay-gaps" maskUnits="userSpaceOnUse" x="0" y="0" width="34" height="34">
        <path fill="#fff" d="M0 0h34v34H0z" />
        <path d={wound} fill="none" stroke="#000" strokeWidth="1.7" />
        <path d={loose} fill="none" stroke="#000" strokeWidth="6.2" strokeLinecap="round" />
      </mask>
      <circle cx="16" cy="13.5" r="11.5" fill="currentColor" mask="url(#himay-gaps)" />
      <path d={loose} fill="none" stroke="var(--strand)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
