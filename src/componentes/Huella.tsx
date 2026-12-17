/** Huella de perro (decorativa). Hereda el color del texto. */
export function Huella() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
      <ellipse cx="5.2" cy="10.2" rx="2.1" ry="2.8" transform="rotate(-18 5.2 10.2)" />
      <ellipse cx="9.4" cy="5.6" rx="2.1" ry="2.9" transform="rotate(-6 9.4 5.6)" />
      <ellipse cx="14.6" cy="5.6" rx="2.1" ry="2.9" transform="rotate(6 14.6 5.6)" />
      <ellipse cx="18.8" cy="10.2" rx="2.1" ry="2.8" transform="rotate(18 18.8 10.2)" />
      <path d="M12 11c-3 0-6.1 3.6-6.1 6.3 0 2 1.5 2.9 3.1 2.9 1.2 0 2-.5 3-.5s1.8.5 3 .5c1.6 0 3.1-.9 3.1-2.9C18.1 14.6 15 11 12 11z" />
    </svg>
  );
}
