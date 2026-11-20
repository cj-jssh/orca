import React from 'react'

/**
 * The row that carries the source filter and whatever view chips the active source offers.
 *
 * They share one line because both answer "what am I looking at": which sources contribute rows,
 * then which state and kind of work. Keeping them apart made the source filter look like a header
 * rather than a filter.
 */
export function TaskPageSourceFilterRow({
  leading,
  trailing
}: {
  leading: React.ReactNode
  trailing: React.ReactNode
}): React.JSX.Element {
  return (
    <div
      className="flex min-w-0 flex-wrap items-center gap-2"
      data-contextual-tour-target="tasks-source-filters"
    >
      {leading}
      {trailing}
    </div>
  )
}
