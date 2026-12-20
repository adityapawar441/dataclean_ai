import {
  LayoutDashboard, CloudUpload, Database, ChartColumn, BrushCleaning,
  FileChartColumn, History, Settings, UserRound, KeyRound,
} from 'lucide-react'

export const workspace = [
  { path: '/dashboard', title: 'Dashboard', icon: LayoutDashboard },
  { path: '/upload', title: 'Upload Dataset', icon: CloudUpload },
  { path: '/datasets', title: 'My Datasets', icon: Database },
  { path: '/analysis', title: 'Data Analysis', icon: ChartColumn },
  { path: '/cleaning', title: 'Data Cleaning', icon: BrushCleaning },
  { path: '/reports', title: 'Reports', icon: FileChartColumn },
]

export const management = [
  { path: '/history', title: 'Activity History', icon: History },
  { path: '/settings', title: 'Settings', icon: Settings },
]

export const account = [
  { path: '/profile', title: 'My Profile', icon: UserRound },
  { ...management[1], title: 'Account Settings' },
  { path: '/change-password', title: 'Change Password', icon: KeyRound },
]

export const pages = [...workspace, ...management, ...account.filter(item => item.path !== '/settings')]
