import type { SVGProps } from 'react'

type P = { size?: number } & SVGProps<SVGSVGElement>

function I({ size = 18, children, ...rest }: P) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  )
}

/* brand mark: a lens over a bracket */
export const Mark = ({ size = 22, ...rest }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" {...rest}>
    <path d="M9.2 7.4 5.6 12l3.6 4.6M14.8 7.4 18.4 12l-3.6 4.6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="12" cy="12" r="1.35" fill="currentColor" />
  </svg>
)

export const Dashboard = (p: P) => <I {...p}><rect x="3.5" y="3.5" width="7" height="7" rx="2" /><rect x="13.5" y="3.5" width="7" height="7" rx="2" /><rect x="3.5" y="13.5" width="7" height="7" rx="2" /><rect x="13.5" y="13.5" width="7" height="7" rx="2" /></I>
export const Code = (p: P) => <I {...p}><path d="M9 8l-4 4 4 4M15 8l4 4-4 4" /></I>
export const Bug = (p: P) => <I {...p}><path d="M8.5 8a3.5 3.5 0 0 1 7 0v5a3.5 3.5 0 0 1-7 0z" /><path d="M8.5 10H5.5M8.5 13.5H5M15.5 10h3M15.5 13.5H19M12 4.5V2.8M9.4 5.2 8 3.6M14.6 5.2 16 3.6" /><path d="M8.5 17.2c0 1.6 1.6 2.8 3.5 2.8s3.5-1.2 3.5-2.8" /></I>
export const Library = (p: P) => <I {...p}><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H9v16H5.5A1.5 1.5 0 0 1 4 18.5z" /><path d="M9 4h5.5A1.5 1.5 0 0 1 16 5.5V20H9z" /><path d="m17.6 5.2 2.2 13.2" /></I>
export const Canvas = (p: P) => <I {...p}><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5z" /><path d="M4 15.6l4.2-3.9 3.3 2.9 3-3.4 5.5 5.2" /><circle cx="15.4" cy="9.4" r="1.1" /></I>
export const Insight = (p: P) => <I {...p}><path d="M4 20V13M9.3 20V7M14.7 20v-5M20 20V4" /><path d="M3 20h18" opacity=".35" /></I>
export const Search = (p: P) => <I {...p}><circle cx="10.8" cy="10.8" r="6.2" /><path d="m20 20-4.4-4.4" /></I>
export const Plus = (p: P) => <I {...p}><path d="M12 5.5v13M5.5 12h13" /></I>
export const Play = (p: P) => <I {...p}><path d="M8 5.4 19 12 8 18.6z" fill="currentColor" stroke="none" /></I>
export const Pause = (p: P) => <I {...p}><path d="M9 5.5v13M15 5.5v13" strokeWidth="2.2" /></I>
export const Stop = (p: P) => <I {...p}><rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="currentColor" stroke="none" /></I>
export const Restart = (p: P) => <I {...p}><path d="M20 12a8 8 0 1 1-2.6-5.9" /><path d="M20 4.2V9h-4.7" /></I>
export const StepOver = (p: P) => <I {...p}><path d="M5 17a7 7 0 0 1 7-7h5.5" /><path d="m15 7 3 3-3 3" /><circle cx="7" cy="19.5" r="1.3" fill="currentColor" stroke="none" /></I>
export const StepIn = (p: P) => <I {...p}><path d="M12 4v9" /><path d="m8.4 9.4 3.6 3.7 3.6-3.7" /><path d="M5 19h14" /></I>
export const StepOut = (p: P) => <I {...p}><path d="M12 15V6" /><path d="m8.4 9.6 3.6-3.7 3.6 3.7" /><path d="M5 19h14" /></I>
export const Check = (p: P) => <I {...p}><path d="m5 12.8 4.4 4.4L19 6.6" /></I>
export const CheckCircle = (p: P) => <I {...p}><circle cx="12" cy="12" r="8.4" /><path d="m8.4 12.3 2.5 2.5 4.7-5" /></I>
export const X = (p: P) => <I {...p}><path d="m6.5 6.5 11 11M17.5 6.5l-11 11" /></I>
export const ChevronDown = (p: P) => <I {...p}><path d="m6.5 9.5 5.5 5.5 5.5-5.5" /></I>
export const ChevronRight = (p: P) => <I {...p}><path d="m9.5 6.5 5.5 5.5-5.5 5.5" /></I>
export const ChevronLeft = (p: P) => <I {...p}><path d="M14.5 6.5 9 12l5.5 5.5" /></I>
export const ArrowRight = (p: P) => <I {...p}><path d="M4.5 12h15M14 6.5l5.5 5.5-5.5 5.5" /></I>
export const ArrowUpRight = (p: P) => <I {...p}><path d="M7 17 17 7M9 7h8v8" /></I>
export const Sun = (p: P) => <I {...p}><circle cx="12" cy="12" r="4.2" /><path d="M12 2.8v2.2M12 19v2.2M2.8 12h2.2M19 12h2.2M5.5 5.5l1.5 1.5M17 17l1.5 1.5M18.5 5.5 17 7M7 17l-1.5 1.5" /></I>
export const Moon = (p: P) => <I {...p}><path d="M20 14.4A8.4 8.4 0 0 1 9.6 4 8.4 8.4 0 1 0 20 14.4z" /></I>
export const Terminal = (p: P) => <I {...p}><rect x="3" y="4.5" width="18" height="15" rx="3" /><path d="m7.5 9.5 2.8 2.6-2.8 2.6M12.8 15h3.7" /></I>
export const Folder = (p: P) => <I {...p}><path d="M3.5 7.2A2.2 2.2 0 0 1 5.7 5h3.1l1.9 2.2h6.9a2.2 2.2 0 0 1 2.2 2.2v7.4a2.2 2.2 0 0 1-2.2 2.2H5.7a2.2 2.2 0 0 1-2.2-2.2z" /></I>
export const FileCode = (p: P) => <I {...p}><path d="M13.5 3.5H7.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8.5z" /><path d="M13.5 3.6V8.4h5" /><path d="m10 12.6-1.6 1.7 1.6 1.7M14 12.6l1.6 1.7-1.6 1.7" /></I>
export const CloudCheck = (p: P) => <I {...p}><path d="M7 18.5a4 4 0 0 1-.6-7.95A5.5 5.5 0 0 1 17.2 9.8 3.9 3.9 0 0 1 17 18.5" /><path d="m9.4 14.6 1.9 1.9 3.5-3.8" /></I>
export const Settings = (p: P) => <I {...p}><path d="M4 7h6M14 7h6M4 17h4M12 17h8" /><circle cx="12" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></I>
export const Trash = (p: P) => <I {...p}><path d="M4.5 6.5h15M9.5 6.5V4.8a1.3 1.3 0 0 1 1.3-1.3h2.4a1.3 1.3 0 0 1 1.3 1.3v1.7" /><path d="M6.5 6.5 7.4 19a1.8 1.8 0 0 0 1.8 1.6h5.6a1.8 1.8 0 0 0 1.8-1.6l.9-12.5" /><path d="M10.5 10v7M13.5 10v7" /></I>
export const Copy = (p: P) => <I {...p}><rect x="9" y="9" width="11" height="11" rx="2.4" /><path d="M15 9V6.4A2.4 2.4 0 0 0 12.6 4H6.4A2.4 2.4 0 0 0 4 6.4v6.2A2.4 2.4 0 0 0 6.4 15H9" /></I>
export const Download = (p: P) => <I {...p}><path d="M12 4v10.5" /><path d="m7.8 10.6 4.2 4.2 4.2-4.2" /><path d="M4.5 19.5h15" /></I>
export const LinkIcon = (p: P) => <I {...p}><path d="M10.2 13.8a3.6 3.6 0 0 0 5.1 0l2.6-2.6a3.6 3.6 0 0 0-5.1-5.1l-1.2 1.2" /><path d="M13.8 10.2a3.6 3.6 0 0 0-5.1 0L6.1 12.8a3.6 3.6 0 0 0 5.1 5.1l1.2-1.2" /></I>
export const More = (p: P) => <I {...p}><circle cx="5.5" cy="12" r="1.15" fill="currentColor" /><circle cx="12" cy="12" r="1.15" fill="currentColor" /><circle cx="18.5" cy="12" r="1.15" fill="currentColor" /></I>
export const Filter = (p: P) => <I {...p}><path d="M4 6.5h16M7 12h10M10 17.5h4" /></I>
export const Clock = (p: P) => <I {...p}><circle cx="12" cy="12" r="8.4" /><path d="M12 7.5V12l3.2 2" /></I>
export const Flame = (p: P) => <I {...p}><path d="M12 3.2c3.1 3 4.6 5.6 4.6 7.9 0 2.9-2 5.2-4.6 5.2s-4.6-2.3-4.6-5.2c0-1.4.5-2.6 1.5-4 .5 1.2 1.2 1.9 2.1 2.2-.2-2 .1-3.9 1-6.1z" /><path d="M12 21.4v-2.4" /></I>
export const Target = (p: P) => <I {...p}><circle cx="12" cy="12" r="8.2" /><circle cx="12" cy="12" r="4.4" /><circle cx="12" cy="12" r="1.1" fill="currentColor" /></I>
export const Layers = (p: P) => <I {...p}><path d="m12 3.6 8.4 4.5-8.4 4.5L3.6 8.1z" /><path d="m3.6 12.4 8.4 4.5 8.4-4.5M3.6 16.6l8.4 4.5 8.4-4.5" opacity=".55" /></I>
export const Sparkle = (p: P) => <I {...p}><path d="M11 3.6l1.5 4.1 4.1 1.5-4.1 1.5L11 14.8 9.5 10.7 5.4 9.2l4.1-1.5z" /><path d="M17.6 14.4l.8 2.1 2.1.8-2.1.8-.8 2.1-.8-2.1-2.1-.8 2.1-.8z" /></I>
export const Keyboard = (p: P) => <I {...p}><rect x="2.6" y="6.4" width="18.8" height="11.2" rx="2.6" /><path d="M6.4 10h.01M9.6 10h.01M12.8 10h.01M16 10h.01M8 14h8" strokeWidth="2" /></I>
export const ListTree = (p: P) => <I {...p}><path d="M8.5 5.5H20M8.5 12H20M8.5 18.5H20" /><path d="M4.5 5.5h.01M4.5 12h.01M4.5 18.5h.01" strokeWidth="2.2" /></I>
export const Note = (p: P) => <I {...p}><path d="M4.5 6.4A1.9 1.9 0 0 1 6.4 4.5h11.2a1.9 1.9 0 0 1 1.9 1.9v11.2a1.9 1.9 0 0 1-1.9 1.9h-5.1L4.5 13.6z" /><path d="M12.5 19.5v-4a1.9 1.9 0 0 1 1.9-1.9h4.9" /></I>
export const Hand = (p: P) => <I {...p}><path d="M8 12.4V6.6a1.4 1.4 0 0 1 2.8 0v4.6M10.8 11V5.4a1.4 1.4 0 0 1 2.8 0V11M13.6 11V6.8a1.4 1.4 0 0 1 2.8 0v6.4" /><path d="M16.4 9.6a1.4 1.4 0 0 1 2.8 0v5.2c0 3.1-2.2 5.6-5.2 5.6-2.6 0-3.9-1-5.1-2.6L5.7 13a1.4 1.4 0 0 1 2.2-1.7l1.4 1.6" /></I>
export const SquareShape = (p: P) => <I {...p}><rect x="4" y="4" width="16" height="16" rx="3" /></I>
export const CircleShape = (p: P) => <I {...p}><circle cx="12" cy="12" r="8" /></I>
export const TextIcon = (p: P) => <I {...p}><path d="M5 6.5V5h14v1.5M12 5v14M9 19h6" /></I>
export const ArrowLine = (p: P) => <I {...p}><path d="M4.5 19.5 19 5" /><path d="M11.6 5H19v7.4" /></I>
export const ZoomIn = (p: P) => <I {...p}><circle cx="10.8" cy="10.8" r="6.2" /><path d="m20 20-4.4-4.4M8.4 10.8h4.8M10.8 8.4v4.8" /></I>
export const ZoomOut = (p: P) => <I {...p}><circle cx="10.8" cy="10.8" r="6.2" /><path d="m20 20-4.4-4.4M8.4 10.8h4.8" /></I>
export const Maximize = (p: P) => <I {...p}><path d="M4.5 9V4.5H9M15 4.5h4.5V9M19.5 15v4.5H15M9 19.5H4.5V15" /></I>
export const Bell = (p: P) => <I {...p}><path d="M6.5 10a5.5 5.5 0 0 1 11 0c0 4 1.4 5.4 1.4 5.4H5.1S6.5 14 6.5 10z" /><path d="M10 18.6a2.2 2.2 0 0 0 4 0" /></I>
export const Group = (p: P) => <I {...p}><rect x="3" y="3" width="6" height="6" rx="1.4" /><rect x="15" y="3" width="6" height="6" rx="1.4" /><rect x="3" y="15" width="6" height="6" rx="1.4" /><rect x="15" y="15" width="6" height="6" rx="1.4" /><path d="M9 6h6M9 18h6M6 9v6M18 9v6" opacity=".4" /></I>
export const Tree = (p: P) => <I {...p}><circle cx="12" cy="4.8" r="1.9" /><circle cx="6" cy="18" r="1.9" /><circle cx="18" cy="18" r="1.9" /><path d="M12 6.7v4.6M12 11.3H6v4.8M12 11.3h6v4.8" /></I>
export const Undo = (p: P) => <I {...p}><path d="M4.5 9.5h9.2a5.3 5.3 0 0 1 0 10.6H8.4" /><path d="m8.6 5.2-4.1 4.3 4.1 4.3" /></I>
export const Redo = (p: P) => <I {...p}><path d="M19.5 9.5h-9.2a5.3 5.3 0 0 0 0 10.6h5.3" /><path d="m15.4 5.2 4.1 4.3-4.1 4.3" /></I>
export const Save = (p: P) => <I {...p}><path d="M5.5 5.5A2 2 0 0 1 7.5 3.5h7.4l3.6 3.6v11.4a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2z" /><path d="M8.5 3.8v4.7h6.2M8.5 20.3v-5.4h7v5.4" /></I>
export const User = (p: P) => <I {...p}><circle cx="12" cy="8.4" r="3.6" /><path d="M5 20.2c.6-3.2 3.5-5.4 7-5.4s6.4 2.2 7 5.4" /></I>
export const Minus = (p: P) => <I {...p}><path d="M5.5 12h13" /></I>
export const Select = (p: P) => <I {...p}><path d="M5.5 3.8 18 11.4l-5.5 1.4-2.6 5.4z" /></I>
