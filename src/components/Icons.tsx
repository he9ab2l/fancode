import type { SVGProps } from 'react'

type P = { size?: number } & SVGProps<SVGSVGElement>

function I({ size = 16, children, ...rest }: P) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  )
}

export const Mark = ({ size = 18, ...rest }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" {...rest}>
    <path
      d="M9.2 7.4 5.6 12l3.6 4.6M14.8 7.4 18.4 12l-3.6 4.6"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="12" cy="12" r="1.4" fill="currentColor" />
  </svg>
)

export const OverviewIcon = (p: P) => (
  <I {...p}>
    <rect x="3.5" y="3.5" width="7" height="7" rx="1.8" />
    <rect x="13.5" y="3.5" width="7" height="7" rx="1.8" />
    <rect x="3.5" y="13.5" width="7" height="7" rx="1.8" />
    <rect x="13.5" y="13.5" width="7" height="7" rx="1.8" />
  </I>
)

export const CodeIcon = (p: P) => (
  <I {...p}>
    <path d="M9 8l-4 4 4 4M15 8l4 4-4 4" />
  </I>
)

export const BugIcon = (p: P) => (
  <I {...p}>
    <path d="M8.5 8.5a3.5 3.5 0 0 1 7 0v4.5a3.5 3.5 0 0 1-7 0z" />
    <path d="M8.5 10.5H5.5M8.5 13.5H5M15.5 10.5h3M15.5 13.5H19M9.5 5 8 3.5M14.5 5 16 3.5" />
  </I>
)

export const CanvasIcon = (p: P) => (
  <I {...p}>
    <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
    <path d="M7.5 14.5l3.2-3.5 2.8 2.6 3.2-3.6" />
    <circle cx="8.5" cy="8.5" r="1" fill="currentColor" stroke="none" />
  </I>
)

export const SparkleIcon = (p: P) => (
  <I {...p}>
    <path d="M11 3.8l1.5 4.2 4.2 1.5-4.2 1.5L11 15.2l-1.5-4.2-4.2-1.5 4.2-1.5z" />
    <path d="M17.5 14.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" />
  </I>
)

export const LibraryIcon = (p: P) => (
  <I {...p}>
    <path d="M4.5 5.5A1.5 1.5 0 0 1 6 4h3.5v16H6a1.5 1.5 0 0 1-1.5-1.5z" />
    <path d="M9.5 4h5A1.5 1.5 0 0 1 16 5.5V20H9.5z" />
    <path d="m17.8 5.4 2 13.2" />
  </I>
)

export const NoteIcon = (p: P) => (
  <I {...p}>
    <path d="M5 6.5A2 2 0 0 1 7 4.5h10a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z" />
    <path d="M8.5 9h7M8.5 13h5" />
  </I>
)

export const SearchIcon = (p: P) => (
  <I {...p}>
    <circle cx="10.8" cy="10.8" r="6" />
    <path d="m19.5 19.5-4.2-4.2" />
  </I>
)

export const PlusIcon = (p: P) => (
  <I {...p}>
    <path d="M12 5v14M5 12h14" />
  </I>
)

export const PlayIcon = (p: P) => (
  <I {...p}>
    <path d="M8 5.5 19 12 8 18.5z" fill="currentColor" stroke="none" />
  </I>
)

export const PauseIcon = (p: P) => (
  <I {...p}>
    <path d="M9 5.5v13M15 5.5v13" strokeWidth="2.2" />
  </I>
)

export const RestartIcon = (p: P) => (
  <I {...p}>
    <path d="M20 12a8 8 0 1 1-2.6-5.9" />
    <path d="M20 4.5V9h-4.5" />
  </I>
)

export const StepOverIcon = (p: P) => (
  <I {...p}>
    <path d="M5 17a7 7 0 0 1 7-7h5.5" />
    <path d="m15 7 3 3-3 3" />
    <circle cx="7" cy="19.5" r="1.3" fill="currentColor" stroke="none" />
  </I>
)

export const StepInIcon = (p: P) => (
  <I {...p}>
    <path d="M12 4v9" />
    <path d="m8.4 9.4 3.6 3.7 3.6-3.7" />
    <path d="M5 19h14" />
  </I>
)

export const StepOutIcon = (p: P) => (
  <I {...p}>
    <path d="M12 15V6" />
    <path d="m8.4 9.6 3.6-3.7 3.6 3.7" />
    <path d="M5 19h14" />
  </I>
)

export const StepBackIcon = (p: P) => (
  <I {...p}>
    <path d="M19 17a7 7 0 0 0-7-7H6.5" />
    <path d="m9 7-3 3 3 3" />
    <circle cx="17" cy="19.5" r="1.3" fill="currentColor" stroke="none" />
  </I>
)

export const CheckIcon = (p: P) => (
  <I {...p}>
    <path d="m5 12.8 4.4 4.4L19 6.6" />
  </I>
)

export const CloseIcon = (p: P) => (
  <I {...p}>
    <path d="m6.5 6.5 11 11M17.5 6.5l-11 11" />
  </I>
)

export const ChevronRightIcon = (p: P) => (
  <I {...p}>
    <path d="m9.5 6.5 5.5 5.5-5.5 5.5" />
  </I>
)

export const ChevronDownIcon = (p: P) => (
  <I {...p}>
    <path d="m6.5 9.5 5.5 5.5 5.5-5.5" />
  </I>
)

export const ArrowRightIcon = (p: P) => (
  <I {...p}>
    <path d="M4.5 12h15M14 6.5l5.5 5.5-5.5 5.5" />
  </I>
)

export const SunIcon = (p: P) => (
  <I {...p}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" />
  </I>
)

export const MoonIcon = (p: P) => (
  <I {...p}>
    <path d="M20 14.4A8.4 8.4 0 0 1 9.6 4 8.4 8.4 0 1 0 20 14.4z" />
  </I>
)

export const SettingsIcon = (p: P) => (
  <I {...p}>
    <path d="M4 7h6M14 7h6M4 17h4M12 17h8" />
    <circle cx="12" cy="7" r="2" />
    <circle cx="10" cy="17" r="2" />
  </I>
)

export const CopyIcon = (p: P) => (
  <I {...p}>
    <rect x="9" y="9" width="11" height="11" rx="2.2" />
    <path d="M15 9V6.5A2.5 2.5 0 0 0 12.5 4h-6A2.5 2.5 0 0 0 4 6.5v6A2.5 2.5 0 0 0 6.5 15H9" />
  </I>
)

export const PencilIcon = (p: P) => (
  <I {...p}>
    <path d="M4 20h4L18.2 9.8a2.8 2.8 0 0 0-4-4L4 16v4Z" />
    <path d="m13.6 6.6 3.8 3.8" />
  </I>
)

export const TrashIcon = (p: P) => (
  <I {...p}>
    <path d="M4.5 6.5h15M9.5 6.5V4.8a1.3 1.3 0 0 1 1.3-1.3h2.4a1.3 1.3 0 0 1 1.3 1.3v1.7" />
    <path d="M6.5 6.5 7.4 19a1.8 1.8 0 0 0 1.8 1.6h5.6a1.8 1.8 0 0 0 1.8-1.6l.9-12.5" />
  </I>
)

export const MoreIcon = (p: P) => (
  <I {...p}>
    <circle cx="5.5" cy="12" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="18.5" cy="12" r="1.2" fill="currentColor" stroke="none" />
  </I>
)

export const UndoIcon = (p: P) => (
  <I {...p}>
    <path d="M4.5 9.5h9a5 5 0 0 1 0 10H8.5" />
    <path d="m8.5 5.5-4 4 4 4" />
  </I>
)

export const RedoIcon = (p: P) => (
  <I {...p}>
    <path d="M19.5 9.5h-9a5 5 0 0 0 0 10H15.5" />
    <path d="m15.5 5.5 4 4-4 4" />
  </I>
)

export const ZoomInIcon = (p: P) => (
  <I {...p}>
    <circle cx="10.8" cy="10.8" r="6" />
    <path d="m19.5 19.5-4.2-4.2M8.4 10.8h4.8M10.8 8.4v4.8" />
  </I>
)

export const ZoomOutIcon = (p: P) => (
  <I {...p}>
    <circle cx="10.8" cy="10.8" r="6" />
    <path d="m19.5 19.5-4.2-4.2M8.4 10.8h4.8" />
  </I>
)

export const ResetViewIcon = (p: P) => (
  <I {...p}>
    <path d="M4.5 9V4.5H9M15 4.5h4.5V9M19.5 15v4.5H15M9 19.5H4.5V15" />
  </I>
)

export const PointerIcon = (p: P) => (
  <I {...p}>
    <path d="M5.5 3.8 18 11.4l-5.5 1.4-2.6 5.4z" />
  </I>
)

export const HandIcon = (p: P) => (
  <I {...p}>
    <path d="M8 12.4V6.6a1.4 1.4 0 0 1 2.8 0v4.6M10.8 11V5.4a1.4 1.4 0 0 1 2.8 0V11M13.6 11V6.8a1.4 1.4 0 0 1 2.8 0v6.4" />
    <path d="M16.4 9.6a1.4 1.4 0 0 1 2.8 0v5.2c0 3.1-2.2 5.6-5.2 5.6-2.6 0-3.9-1-5.1-2.6L5.7 13a1.4 1.4 0 0 1 2.2-1.7l1.4 1.6" />
  </I>
)

export const PenIcon = (p: P) => (
  <I {...p}>
    <path d="m15.5 5.5 3 3L8 19H5v-3z" />
  </I>
)

export const EraserIcon = (p: P) => (
  <I {...p}>
    <path d="m15 5 5 5-9.5 9.5H5.5l-2-2z" />
    <path d="M9.5 10.5 14.5 15.5" />
  </I>
)

export const PanelLeftIcon = (p: P) => (
  <I {...p}>
    <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
    <path d="M9.5 4.5v15" />
  </I>
)

export const ChartIcon = (p: P) => (
  <I {...p}>
    <path d="M4 20V13M9.3 20V7M14.7 20v-5M20 20V4" />
  </I>
)

export const FileIcon = (p: P) => (
  <I {...p}>
    <path d="M13.5 3.5H7.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8.5z" />
    <path d="M13.5 3.6V8.4h5" />
  </I>
)

export const FolderIcon = (p: P) => (
  <I {...p}>
    <path d="M3.5 7A2 2 0 0 1 5.5 5h3l1.8 2h8.2a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" />
  </I>
)

export const SaveIcon = (p: P) => (
  <I {...p}>
    <path d="M5.5 5.5A2 2 0 0 1 7.5 3.5h7.4l3.6 3.6v11.4a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2z" />
    <path d="M8.5 3.8v4.5h6M8.5 20.2v-5.2h7v5.2" />
  </I>
)

export const DownloadIcon = (p: P) => (
  <I {...p}>
    <path d="M12 4v10.5M7.8 10.6 12 14.8l4.2-4.2M4.5 19.5h15" />
  </I>
)

export const ClockIcon = (p: P) => (
  <I {...p}>
    <circle cx="12" cy="12" r="8.4" />
    <path d="M12 7.5V12l3.2 2" />
  </I>
)

export const StarIcon = ({ filled, ...rest }: P & { filled?: boolean }) => (
  <I {...rest}>
    <path
      d="m12 3.8 2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4-3.9-3.8 5.4-.8z"
      fill={filled ? 'currentColor' : 'none'}
    />
  </I>
)

export const LayersIcon = (p: P) => (
  <I {...p}>
    <path d="m12 4 8 4.2-8 4.2-8-4.2z" />
    <path d="m4 12.2 8 4.2 8-4.2M4 16.4l8 4.2 8-4.2" />
  </I>
)

export const ExpandIcon = (p: P) => (
  <I {...p}>
    <path d="M14.5 4.5H19.5V9.5M9.5 19.5H4.5V14.5M19.5 4.5 14 10M4.5 19.5 10 14" />
  </I>
)

export const GroupIcon = (p: P) => (
  <I {...p}>
    <rect x="3.5" y="3.5" width="6" height="6" rx="1.4" />
    <rect x="14.5" y="3.5" width="6" height="6" rx="1.4" />
    <rect x="3.5" y="14.5" width="6" height="6" rx="1.4" />
    <rect x="14.5" y="14.5" width="6" height="6" rx="1.4" />
  </I>
)
