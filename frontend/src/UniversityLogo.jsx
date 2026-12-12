import mauLogo from './assets/mau.jpg';

// Shared university branding used by public pages and portal headers.
export default function UniversityLogo({
  className = 'h-11 w-11',
  objectFit = 'object-contain',
}) {
  return (
    <img
      src={mauLogo}
      alt="Mekdela Amba University logo"
      className={`${className} shrink-0 rounded-full border-2 border-white bg-white ${objectFit}`}
    />
  );
}
