interface BrandLogoProps {
  size?: number;
  className?: string;
}

export default function BrandLogo({ size = 22, className = '' }: BrandLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {/* Precision dark capsule backdrop with subtle silver rim */}
      <circle cx="14" cy="14" r="12.75" fill="#1d1d1f" stroke="#86868b" strokeOpacity="0.45" strokeWidth="1" />
      {/* Baseball diamond inlay */}
      <path
        d="M14 5.2L22.8 14L14 22.8L5.2 14L14 5.2Z"
        fill="#0071e3"
        fillOpacity="0.16"
        stroke="#2997ff"
        strokeOpacity="0.65"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      {/* Left & right curved baseball seams */}
      <path
        d="M9.1 7.6C11.4 11.4 11.4 16.6 9.1 20.4"
        stroke="#f5f5f7"
        strokeWidth="1.45"
        strokeLinecap="round"
      />
      <path
        d="M18.9 7.6C16.6 11.4 16.6 16.6 18.9 20.4"
        stroke="#f5f5f7"
        strokeWidth="1.45"
        strokeLinecap="round"
      />
      {/* Crisp seam stitch ticks */}
      <path
        d="M8.7 10.3L10.9 10.8M9.3 14L11.5 14M8.7 17.7L10.9 17.2M19.3 10.3L17.1 10.8M18.7 14L16.5 14M19.3 17.7L17.1 17.2"
        stroke="#2997ff"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      {/* Home plate apex dot */}
      <circle cx="14" cy="14" r="1.4" fill="#ffffff" />
    </svg>
  );
}
