import { Button, Menu, MenuItem, Popover } from '@blueprintjs/core'
import type { IconName } from '@blueprintjs/icons'
import type { ReactNode } from 'react'

export interface DropdownItem { key: string; text: string; icon?: IconName | ReactNode; active?: boolean; onSelect: () => void }

/** A button that opens a menu. */
export function Dropdown({ label, icon, items }: { label: string; icon?: IconName | ReactNode; items: DropdownItem[] }) {
  return (
    <Popover minimal placement="bottom-start" content={
      <Menu className="tl-menu">
        {items.map((i) => <MenuItem key={i.key} text={i.text} icon={i.icon as IconName} active={i.active} onClick={i.onSelect} />)}
      </Menu>
    }>
      <Button className="tl-dd" icon={icon as IconName} rightIcon="caret-down" text={label} title={label} />
    </Popover>
  )
}
