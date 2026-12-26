import React from 'react';

interface IconProps {
  size?: number;
}

export const BackIcon: React.FC<IconProps> = ({ size = 22 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.1"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <polyline points="15 18 9 12 15 6" />
  </svg>
);

export const CloseIcon: React.FC<IconProps> = ({ size = 14 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

export const SpeakerIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
    {size >= 18 && <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />}
  </svg>
);

export const SearchDualIcon: React.FC<IconProps> = ({ size = 22 }) => (
  <>
    <svg
      className="state-icon-outline"
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m21 21-4.34-4.34" />
      <circle cx="11" cy="11" r="8" />
    </svg>
    <svg
      className="state-icon-filled"
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M11 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm-3.1 3.7a.85.85 0 0 1 1.15.35.85.85 0 0 1-.35 1.15A3.6 3.6 0 0 0 6.8 11a.85.85 0 1 1-1.7 0 5.3 5.3 0 0 1 2.8-4.3z"
      />
      <path d="m21 21-4.34-4.34" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  </>
);

export const HomeDualIcon: React.FC<IconProps> = ({ size = 22 }) => (
  <>
    <svg
      className="state-icon-outline"
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
      <path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    </svg>
    <svg
      className="state-icon-filled"
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H15v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8H5a2 2 0 0 1-2-2z" />
    </svg>
  </>
);

export const LibraryDualIcon: React.FC<IconProps> = ({ size = 22 }) => (
  <>
    <svg
      className="state-icon-outline"
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M10 18v-7" />
      <path d="M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z" />
      <path d="M14 18v-7" />
      <path d="M18 18v-7" />
      <path d="M3 22h18" />
      <path d="M6 18v-7" />
    </svg>
    <svg
      className="state-icon-filled"
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M11.119 1.95a2 2 0 0 1 1.762 0l7.95 3.9A.7.7 0 0 1 20.52 7.2H3.48a.7.7 0 0 1-.31-1.35z" />
      <rect x="4.85" y="9" width="2.3" height="8.8" rx="0.95" />
      <rect x="8.85" y="9" width="2.3" height="8.8" rx="0.95" />
      <rect x="12.85" y="9" width="2.3" height="8.8" rx="0.95" />
      <rect x="16.85" y="9" width="2.3" height="8.8" rx="0.95" />
      <rect x="2.5" y="19.6" width="19" height="2.6" rx="1.2" />
    </svg>
  </>
);

export const SettingsDualIcon: React.FC<IconProps> = ({ size = 22 }) => (
  <>
    <svg
      className="state-icon-outline"
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915" />
      <circle cx="12" cy="12" r="3" />
    </svg>
    <svg
      className="state-icon-filled"
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915zM15.2 12a3.2 3.2 0 1 0-6.4 0 3.2 3.2 0 0 0 6.4 0z"
      />
    </svg>
  </>
);

export const BookDualIcon: React.FC<IconProps> = ({ size = 22 }) => (
  <>
    <svg
      className="state-icon-outline"
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 7v14" />
      <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />
    </svg>
    <svg
      className="state-icon-filled"
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M3 3h4.8a3.8 3.8 0 0 1 3.4 2.1V20a3.2 3.2 0 0 0-2.6-1.3H3a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" />
      <path d="M21 3h-4.8a3.8 3.8 0 0 0-3.4 2.1V20a3.2 3.2 0 0 1 2.6-1.3H21a1 1 0 0 0 1-1V4a1 1 0 0 0-1-1z" />
    </svg>
  </>
);

export const MicDualIcon: React.FC<IconProps> = ({ size = 22 }) => (
  <>
    <svg
      className="state-icon-outline"
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" x2="12" y1="19" y2="22" />
    </svg>
    <svg
      className="state-icon-filled"
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path fill="currentColor" d="M12 1.8A3.4 3.4 0 0 0 8.6 5.2v6.6a3.4 3.4 0 0 0 6.8 0V5.2A3.4 3.4 0 0 0 12 1.8Z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
    </svg>
  </>
);

export const PenNibDualIcon: React.FC<IconProps> = ({ size = 22 }) => (
  <>
    <svg
      className="state-icon-outline"
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M15.707 21.293a1 1 0 0 1-1.414 0l-1.586-1.586a1 1 0 0 1 0-1.414l5.586-5.586a1 1 0 0 1 1.414 0l1.586 1.586a1 1 0 0 1 0 1.414z" />
      <path d="m18 13-1.375-6.874a1 1 0 0 0-.746-.776L3.235 2.028a1 1 0 0 0-1.207 1.207L5.35 15.879a1 1 0 0 0 .776.746L13 18" />
      <path d="m2.3 2.3 7.286 7.286" />
      <circle cx="11" cy="11" r="2" />
    </svg>
    <svg
      className="state-icon-filled"
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M15.707 21.293a1 1 0 0 1-1.414 0l-1.586-1.586a1 1 0 0 1 0-1.414l5.586-5.586a1 1 0 0 1 1.414 0l1.586 1.586a1 1 0 0 1 0 1.414z" />
      <path
        fillRule="evenodd"
        d="M3.235 2.028a1 1 0 0 0-1.08.35L9.3 9.52a2.2 2.2 0 1 1-1.13 1.13L1.9 3.51a1 1 0 0 0 .128.725L5.35 15.88a1 1 0 0 0 .776.746l6.45 1.29 5.34-5.34-1.29-6.45a1 1 0 0 0-.746-.776z"
      />
    </svg>
  </>
);

export const PracticeDualIcon: React.FC<IconProps> = ({ size = 22 }) => (
  <>
    <svg
      className="state-icon-outline"
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M10.378 12.622a1 1 0 0 1 3 3.003L8.36 20.637a2 2 0 0 1-.854.506l-2.867.837a.5.5 0 0 1-.62-.62l.836-2.869a2 2 0 0 1 .506-.853z" />
      <path d="M12.659 22H18a2 2 0 0 0 2-2V8a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 14 2H6a2 2 0 0 0-2 2v9.34" />
      <path d="M14 2v5a1 1 0 0 0 1 1h5" />
    </svg>
    <svg
      className="state-icon-filled"
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M10.378 12.622a1.42 1.42 0 0 1 3 3.003L8.36 20.637a2 2 0 0 1-.854.506l-2.867.837a.5.5 0 0 1-.62-.62l.836-2.869a2 2 0 0 1 .506-.853z" />
      <path d="M6 2h7.2v5a1.8 1.8 0 0 0 1.8 1.8h5V20a2 2 0 0 1-2 2h-6.2l3.1-3.1a3.15 3.15 0 0 0-4.45-4.45L4 20.9V4a2 2 0 0 1 2-2z" />
      <path d="M14.8 2.3 19.7 7.2H15a.2.2 0 0 1-.2-.2z" />
    </svg>
  </>
);

export const ListDualIcon: React.FC<IconProps> = ({ size = 22 }) => (
  <>
    <svg
      className="state-icon-outline"
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7 12h10" />
      <path d="M7 16h6" />
      <path d="M7 8h8" />
      <rect x="3" y="3" width="18" height="18" rx="2" />
    </svg>
    <svg
      className="state-icon-filled"
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        d="M5.5 3h13A2.5 2.5 0 0 1 21 5.5v13a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18.5v-13A2.5 2.5 0 0 1 5.5 3zM7 7.05h8a.95.95 0 0 1 0 1.9H7a.95.95 0 0 1 0-1.9zm0 4h10a.95.95 0 0 1 0 1.9H7a.95.95 0 0 1 0-1.9zm0 4h6a.95.95 0 0 1 0 1.9H7a.95.95 0 0 1 0-1.9z"
      />
    </svg>
  </>
);

export const QuizzesDualIcon: React.FC<IconProps> = ({ size = 22 }) => (
  <>
    <svg
      className="state-icon-outline"
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <path d="m9 14 2 2 4-4" />
    </svg>
    <svg
      className="state-icon-filled"
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <rect width="8" height="4" x="8" y="1.8" rx="1.2" />
      <path
        fillRule="evenodd"
        d="M6 4.2h.6v1.2a2.2 2.2 0 0 0 2.2 2.2h6.4a2.2 2.2 0 0 0 2.2-2.2V4.2h.6A2.2 2.2 0 0 1 20.2 6.4v13.4A2.2 2.2 0 0 1 18 22H6a2.2 2.2 0 0 1-2.2-2.2V6.4A2.2 2.2 0 0 1 6 4.2zm9.72 7.52a.95.95 0 0 0-1.34-1.34L11 13.76l-1.38-1.38a.95.95 0 0 0-1.34 1.34l2.05 2.05a.95.95 0 0 0 1.34 0z"
      />
    </svg>
  </>
);


export const CollocationDualIcon: React.FC<IconProps> = ({ size = 22 }) => (
  <>
    <svg
      className="state-icon-outline"
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z" />
      <path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65" />
      <path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65" />
    </svg>
    <svg
      className="state-icon-filled"
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z" />
      <path d="M21.4 11.75 12.83 15.65a2 2 0 0 1-1.66 0L2.6 11.75a1 1 0 0 0-.82 1.82l8.57 3.9a4 4 0 0 0 3.3 0l8.57-3.9a1 1 0 0 0-.82-1.82Z" />
      <path d="M21.4 16.75 12.83 20.65a2 2 0 0 1-1.66 0L2.6 16.75a1 1 0 0 0-.82 1.82l8.57 3.9a4 4 0 0 0 3.3 0l8.57-3.9a1 1 0 0 0-.82-1.82Z" />
    </svg>
  </>
);
