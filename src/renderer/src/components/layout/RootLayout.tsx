import { Outlet } from 'react-router-dom'
import { MilestoneToast } from './MilestoneToast'

export function RootLayout() {
  return (
    <>
      <Outlet />
      <MilestoneToast />
    </>
  )
}
