import * as React from 'react'
import * as SwitchPrimitive from '@radix-ui/react-switch'
import { cn } from '../../lib/utils'

export const Switch = React.forwardRef<
  React.ElementRef<typeof SwitchPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>
>(({ className, ...props }, ref) => (
  <SwitchPrimitive.Root
    ref={ref}
    className={cn(
      'peer inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-[var(--line-2)] bg-[var(--surface-3)] transition-[background-color,border-color,box-shadow] duration-[var(--m-state)] ease-[var(--m-ease)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)] disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-transparent data-[state=checked]:bg-[var(--accent)]',
      className,
    )}
    {...props}
  >
    <SwitchPrimitive.Thumb
      className={cn(
        'pointer-events-none block h-3.5 w-3.5 translate-x-0.5 rounded-full bg-white shadow-[var(--shadow-raised)] transition-[transform,background-color] duration-[var(--m-state)] ease-[var(--m-ease)] data-[state=checked]:translate-x-[17px] data-[state=checked]:bg-[var(--on-accent)]',
      )}
    />
  </SwitchPrimitive.Root>
))
Switch.displayName = 'Switch'
