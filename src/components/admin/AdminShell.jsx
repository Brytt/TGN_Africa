'use client'

import { useEffect, useRef, useState } from 'react'
import { startNotificationPolling } from '../../lib/notification-polling'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { signOut } from '../../../app/auth/actions'

const navGroups = [
  {
    label: 'Workspace',
    items: [
      { label: 'Analytics', icon: 'monitoring', href: '/admin', permission: 'analytics' },
      { label: 'Content', icon: 'article', href: '/admin/content', permission: 'content' },
      { label: 'Sermons', icon: 'podcasts', href: '/admin/sermons', permission: 'content' },
      { label: 'Comments', icon: 'forum', href: '/admin/comments', permission: 'comments' },
    ],
  },
  {
    label: 'Manage',
    items: [
      { label: 'Authors', icon: 'group', href: '/admin/authors', permission: 'authors' },
      { label: 'Subscribers', icon: 'mark_email_read', href: '/admin/subscribers', permission: 'subscribers' },
      { label: 'Email updates', icon: 'outgoing_mail', href: '/admin/email-updates', permission: 'subscribers' },
      { label: 'Topics', icon: 'category', href: '/admin/topics', permission: 'topics' },
      { label: 'Activity', icon: 'history', href: '/admin/activity', permission: 'analytics' },
      { label: 'My account', icon: 'manage_accounts', href: '/admin/account' },
      { label: 'General settings', icon: 'settings', href: '/admin/settings', permission: 'settings' },
    ],
  },
]

const pageHeaders = {
  '/admin': ['Dashboard', 'Overview of your platform activity and analytics'],
  '/admin/analytics': ['Analytics', 'Understand publishing performance and audience growth'],
  '/admin/content': ['Articles & content', 'Create, review and manage your editorial library'],
  '/admin/sermons': ['Sermons', 'Manage audio, video and published teaching'],
  '/admin/comments': ['Comments', 'Review conversations and moderate community activity'],
  '/admin/authors': ['Authors', 'Manage contributors, profiles and editorial access'],
  '/admin/subscribers': ['Subscribers', 'Understand and manage your growing audience'],
  '/admin/email-updates': ['Email updates', 'Create and send updates to your subscribers'],
  '/admin/topics': ['Categories & topics', 'Organise the subjects across your publication'],
  '/admin/activity': ['Activity', 'Review administrative changes and the people who made them'],
  '/admin/account': ['My account', 'Manage your profile and personal preferences'],
  '/admin/settings': ['Settings', 'Configure your editorial platform and permissions'],
}

export default function AdminShell({ children, profile, authorTier = 'Guest Author', menuAccess = [], dateOfBirth = '' }) {
  const pathname = usePathname()
  const isLoginPage = pathname === '/admin/login'
  const router = useRouter()
  const searchRef = useRef(null)
  const profileRef = useRef(null)
  const notificationsRef = useRef(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [notificationsLoading, setNotificationsLoading] = useState(true)
  const [previewNotification, setPreviewNotification] = useState(null)
  const [sidebarExpanded, setSidebarExpanded] = useState(true)
  const [query, setQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [searching, setSearching] = useState(false)
  const displayName = profile?.display_name?.trim() || 'Editorial user'
  const firstName = displayName.split(/\s+/)[0]
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const today = new Date()
  const isBirthday = Boolean(dateOfBirth && Number(dateOfBirth.slice(5, 7)) === today.getMonth() + 1 && Number(dateOfBirth.slice(8, 10)) === today.getDate())
  const isFounder = authorTier === 'Founder'
  const seniorStaff = ['Founder', 'Managing Editor', 'Deputy Editor'].includes(authorTier)
  const contributor = authorTier === 'Contributor'
  const baselineAccess = seniorStaff
    ? ['analytics', 'content', 'comments', 'authors', 'subscribers', 'topics']
    : contributor
      ? ['analytics', 'content', 'comments']
      : ['content']
  if (isFounder) baselineAccess.push('settings')
  const allowedMenus = new Set([...baselineAccess, ...menuAccess])
  const canSeeItem = (item) => !item.permission || allowedMenus.has(item.permission)
  useEffect(() => {
    const closeMenus = (event) => {
      if (event.key === 'Escape') {
        setSearchOpen(false)
        setProfileOpen(false)
        setNotificationsOpen(false)
      }
      if (profileRef.current && !profileRef.current.contains(event.target)) setProfileOpen(false)
      if (searchRef.current && !searchRef.current.contains(event.target)) setSearchOpen(false)
      if (notificationsRef.current && !notificationsRef.current.contains(event.target)) setNotificationsOpen(false)
    }
    document.addEventListener('keydown', closeMenus)
    document.addEventListener('pointerdown', closeMenus)
    return () => {
      document.removeEventListener('keydown', closeMenus)
      document.removeEventListener('pointerdown', closeMenus)
    }
  }, [])

  useEffect(() => {
    const normalized = query.trim()
    if (!searchOpen || normalized.length < 2) {
      setSearchResults([])
      setSearching(false)
      return undefined
    }
    const controller = new AbortController()
    const timeout = window.setTimeout(async () => {
      setSearching(true)
      try {
        const response = await fetch(`/api/admin/publications?q=${encodeURIComponent(normalized)}`, { signal: controller.signal })
        const result = await response.json()
        if (response.ok) setSearchResults(result.data || [])
      } catch (error) {
        if (error.name !== 'AbortError') setSearchResults([])
      } finally {
        if (!controller.signal.aborted) setSearching(false)
      }
    }, 250)
    return () => {
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [query, searchOpen])

  useEffect(() => {
    setNotifications([])
    if (!profile?.id || isLoginPage) {
      setNotificationsLoading(false)
      return undefined
    }
    setNotificationsLoading(true)
    return startNotificationPolling({
      onData: setNotifications,
      onSettled: () => setNotificationsLoading(false),
    })
  }, [profile?.id, isLoginPage])

  const unreadNotifications = notifications.filter((item) => !item.read).length
  const [pageTitle, pageDescription] = pageHeaders[pathname] || ['Editorial workspace', 'Manage The Gospel Network publishing platform']

  const previewActivity = async (item) => {
    setPreviewNotification(item)
    if (item.read) return
    setNotifications((current) => current.map((notification) => notification.id === item.id ? { ...notification, read: true } : notification))
    await fetch('/api/admin/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notificationId: item.id, action: 'read' }),
    }).catch(() => {})
  }

  const clearNotification = async (item) => {
    const response = await fetch('/api/admin/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notificationId: item.id, action: 'clear' }),
    })
    if (!response.ok) return
    setNotifications((current) => current.filter((notification) => notification.id !== item.id))
    if (previewNotification?.id === item.id) setPreviewNotification(null)
  }

  const clearAllNotifications = async () => {
    if (!notifications.length || !window.confirm('Clear all of your notifications? This will not affect other users.')) return
    const response = await fetch('/api/admin/notifications', { method: 'DELETE' })
    if (!response.ok) return
    setNotifications([])
    setPreviewNotification(null)
  }

  const notificationTime = (value) => {
    const date = new Date(value)
    const seconds = Math.max(0, Math.round((Date.now() - date.getTime()) / 1000))
    if (seconds < 60) return 'Just now'
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`
    if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`
    return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(date)
  }

  const goToContent = (title = '') => {
    const suffix = title ? `?q=${encodeURIComponent(title)}` : ''
    setSearchOpen(false)
    setMobileOpen(false)
    router.push(`/admin/content${suffix}`)
  }

  if (pathname === '/admin/login') return children

  return (
    <div className="admin-app min-h-screen bg-[#f5f5f7] text-slate-700 antialiased xl:h-screen">
      <div className="admin-shell flex min-h-screen w-full flex-col overflow-hidden bg-[#f5f5f7] xl:h-screen xl:min-h-0 xl:flex-row">
        <aside className={`admin-sidebar relative z-40 flex shrink-0 items-center justify-between border-b border-black/[0.06] bg-white/78 px-5 py-4 shadow-[1px_0_0_rgba(255,255,255,0.8)] backdrop-blur-2xl transition-[width] duration-300 xl:flex-col xl:items-stretch xl:border-b-0 xl:border-r xl:px-3 xl:py-5 ${sidebarExpanded ? 'xl:w-[260px]' : 'xl:w-[82px]'}`}>
          <div className="flex min-w-0 items-center gap-3 xl:flex-col xl:items-stretch">
            <div className="relative flex items-center justify-center xl:min-h-[104px] xl:w-full">
              <Link href="/admin" prefetch={false} onMouseEnter={() => router.prefetch('/admin')} className="group flex min-w-0 flex-col items-center justify-center rounded-2xl text-center" aria-label="The Gospel Network admin home">
                <span className={`relative shrink-0 overflow-hidden transition-transform duration-300 group-hover:scale-[1.025] ${sidebarExpanded ? 'h-[76px] w-[76px]' : 'h-[58px] w-[58px]'}`}>
                  <img
                    src="/images/brand/the-gospel-network-logo.jpeg"
                    alt="The Gospel Network"
                    className="absolute inset-0 h-full w-full scale-[1.1] object-contain mix-blend-multiply"
                  />
                </span>
                {sidebarExpanded && <span className="hidden min-w-0 xl:block"><span className="mt-1 block truncate text-[12px] font-semibold uppercase tracking-[0.12em] text-midnight-navy">The Gospel Network</span></span>}
              </Link>
              {sidebarExpanded && (
                <button type="button" onClick={() => setSidebarExpanded(false)} className="absolute right-0 top-0 hidden h-8 w-8 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-midnight-navy/[0.07] hover:text-midnight-navy xl:flex" aria-label="Use icon-only sidebar" title="Icon-only sidebar">
                  <span className="material-symbols-outlined text-[19px]">left_panel_close</span>
                </button>
              )}
              {!sidebarExpanded && (
                <button type="button" onClick={() => setSidebarExpanded(true)} className="absolute -bottom-1 left-1/2 hidden h-8 w-8 -translate-x-1/2 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-midnight-navy/[0.07] hover:text-midnight-navy xl:flex" aria-label="Expand sidebar" title="Expand sidebar">
                  <span className="material-symbols-outlined text-[19px]">left_panel_open</span>
                </button>
              )}
            </div>

            <nav className={`${mobileOpen ? 'flex' : 'hidden'} absolute left-4 right-4 top-[72px] flex-col gap-5 rounded-[22px] border border-black/[0.06] bg-white/95 p-3 shadow-[0_20px_60px_rgba(15,23,42,0.14)] backdrop-blur-2xl sm:static sm:flex sm:flex-row sm:gap-1 sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none xl:mt-2 xl:flex-col xl:gap-5`} aria-label="Admin navigation">
              {navGroups.map((group) => (
                <div key={group.label} className="flex flex-col gap-1 sm:flex-row xl:flex-col">
                  {sidebarExpanded && <p className="hidden px-3 pb-1 text-[9px] font-semibold uppercase tracking-[0.13em] text-slate-400 xl:block">{group.label}</p>}
                  {group.items.filter(canSeeItem).map((item) => {
                    const active = item.href && (pathname === item.href || (item.href !== '/admin' && pathname.startsWith(item.href)))
                    const itemClass = `group flex h-10 items-center gap-3 rounded-[11px] px-3 transition-all duration-200 sm:w-10 sm:justify-center sm:px-0 xl:w-full ${sidebarExpanded ? 'xl:justify-start xl:px-3' : 'xl:justify-center xl:px-0'}`
                    if (item.disabled) {
                      return (
                        <button key={item.label} type="button" disabled title={`${item.label} — coming soon`} className={`${itemClass} text-slate-300`} aria-label={`${item.label}, coming soon`}>
                          <span className="material-symbols-outlined shrink-0 text-[21px]">{item.icon}</span>
                          <span className={`text-sm font-medium sm:hidden ${sidebarExpanded ? 'xl:block' : 'xl:hidden'}`}>{item.label}</span>
                        </button>
                      )
                    }
                    return (
                      <Link key={item.label} href={item.href} prefetch={false} onMouseEnter={() => router.prefetch(item.href)} onFocus={() => router.prefetch(item.href)} onClick={() => setMobileOpen(false)} title={!sidebarExpanded ? item.label : undefined} className={`${itemClass} ${active ? 'bg-midnight-navy/[0.10] text-midnight-navy shadow-[inset_0_0_0_1px_rgba(13,34,64,0.05),0_7px_20px_rgba(13,34,64,0.08)]' : 'text-slate-500 hover:bg-midnight-navy/[0.065] hover:text-midnight-navy hover:shadow-[0_6px_18px_rgba(13,34,64,0.06)]'}`} aria-current={active ? 'page' : undefined} aria-label={item.label}>
                        <span className={`material-symbols-outlined shrink-0 text-[20px] ${active ? '[font-variation-settings:FILL_1,wght_450,GRAD_0,opsz_24]' : ''}`}>{item.icon}</span>
                        <span className={`text-[13px] font-medium tracking-[-0.005em] sm:hidden ${sidebarExpanded ? 'xl:block' : 'xl:hidden'}`}>{item.label}</span>
                      </Link>
                    )
                  })}
                </div>
              ))}
            </nav>
          </div>

          <div className={`flex items-center gap-1 xl:flex-col ${sidebarExpanded ? 'xl:items-stretch' : 'xl:items-center'}`}>
            <a href="/" className={`flex h-10 items-center gap-3 rounded-[11px] text-slate-500 transition-all hover:bg-midnight-navy/[0.065] hover:text-midnight-navy hover:shadow-[0_6px_18px_rgba(13,34,64,0.06)] ${sidebarExpanded ? 'xl:px-3' : 'w-10 justify-center'}`} aria-label="View public website">
              <span className="material-symbols-outlined shrink-0 text-[21px]">open_in_new</span>
              {sidebarExpanded && <span className="hidden text-sm font-medium xl:block">View website</span>}
            </a>
            <button type="button" className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 sm:hidden" onClick={() => setMobileOpen((value) => !value)} aria-expanded={mobileOpen} aria-label="Toggle admin navigation">
              <span className="material-symbols-outlined">{mobileOpen ? 'close' : 'menu'}</span>
            </button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <header className="admin-topbar sticky top-0 z-30 isolate min-h-[118px] border-b border-white/10 bg-[#07182d] px-6 py-6 text-white shadow-[0_20px_55px_rgba(13,34,64,0.18)] xl:px-10 xl:py-7">
            <span className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
              <span className="admin-topbar-orb admin-topbar-orb-one" />
              <span className="admin-topbar-orb admin-topbar-orb-two" />
              <span className="admin-topbar-grid" />
            </span>
            <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="admin-greeting flex min-w-0 items-center gap-4">
              <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-[15px] shadow-sm ${isBirthday ? 'bg-heritage-gold text-white' : 'bg-white/10 text-white'}`}>
                <span className={`material-symbols-outlined text-[23px] ${isBirthday ? '' : 'admin-wave'}`}>{isBirthday ? 'cake' : 'waving_hand'}</span>
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[9px] font-semibold uppercase tracking-[0.14em] text-white/45">
                  <span>The Gospel Network</span><span>/</span><span className="text-white/65">{authorTier}</span>
                </div>
                <h1 className="admin-greeting-copy mt-1 truncate text-[20px] font-semibold tracking-[-0.025em] text-white">{isBirthday ? `Happy birthday, ${firstName}!` : `${greeting}, ${firstName}`}</h1>
                <p className="mt-1 hidden text-xs text-white/55 md:block">{isBirthday ? 'Wishing you a joyful celebration from the editorial team. 🎈' : 'Welcome to your editorial workspace.'}</p>
              </div>
              <span className="ml-2 hidden h-9 w-px bg-white/10 2xl:block" />
              <span className="hidden items-center gap-2 text-xs text-white/45 2xl:flex">
                <span className="material-symbols-outlined text-[17px]">calendar_today</span>
                {new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date())}
              </span>
            </div>
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <div className="relative min-w-0 flex-1 lg:w-[300px] lg:flex-none" ref={searchRef}>
                <span className="material-symbols-outlined pointer-events-none absolute left-4 top-1/2 z-10 -translate-y-1/2 text-[19px] text-white/45">search</span>
                <input
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value)
                    setSearchOpen(true)
                  }}
                  onFocus={() => setSearchOpen(true)}
                  className="w-full rounded-xl border border-white/10 bg-white/10 py-3 pl-11 pr-4 text-[13px] text-white outline-none ring-white/15 placeholder:text-white/40 focus:bg-white/15 focus:ring-2"
                  placeholder="Search content..."
                  aria-label="Search all content"
                />
                {searchOpen && (
                  <div className="absolute right-0 top-[calc(100%+10px)] w-[min(390px,calc(100vw-3rem))] overflow-hidden rounded-2xl border border-slate-100 bg-white p-2 shadow-xl">
                    {searching ? (
                      <p className="px-3 py-5 text-center text-sm text-slate-400">Searching…</p>
                    ) : searchResults.length ? searchResults.map((item) => (
                      <button key={item.id} type="button" onClick={() => goToContent(item.title)} className="flex w-full items-center gap-3 rounded-xl p-3 text-left hover:bg-slate-50">
                        {item.image ? <img src={item.image} alt="" className="h-9 w-9 rounded-xl object-cover" /> : <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-midnight-navy/5 text-midnight-navy"><span className="material-symbols-outlined text-[17px]">article</span></span>}
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium text-slate-900">{item.title}</span>
                          <span className="block text-xs text-slate-400">{item.type} · {item.author}</span>
                        </span>
                      </button>
                    )) : <p className="px-3 py-5 text-center text-sm text-slate-400">{query.trim().length < 2 ? 'Type at least two letters to search.' : 'No content found.'}</p>}
                    <button type="button" onClick={() => goToContent(query)} className="mt-1 w-full rounded-xl bg-midnight-navy/5 px-3 py-2.5 text-sm font-medium text-midnight-navy hover:bg-midnight-navy/10">View all content</button>
                  </div>
                )}
              </div>
              {isFounder && (
                <Link href="/admin/settings" prefetch={false} onMouseEnter={() => router.prefetch('/admin/settings')} className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/10 text-white/70 transition-colors hover:bg-white/20 hover:text-white sm:flex" title="Settings" aria-label="Settings">
                  <span className="material-symbols-outlined text-[20px]">settings</span>
                </Link>
              )}
              <div className="relative" ref={notificationsRef}>
                <button type="button" onClick={() => { setNotificationsOpen((value) => !value); setPreviewNotification(null) }} className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/10 text-white/75 shadow-sm transition-colors hover:bg-white/20 hover:text-white" aria-label={`${unreadNotifications} unread notifications`} aria-expanded={notificationsOpen}>
                  <span className="material-symbols-outlined text-[20px]">notifications</span>
                  {unreadNotifications > 0 && <span className="absolute -right-1 -top-1 grid min-h-5 min-w-5 place-items-center rounded-full border-2 border-white bg-red-500 px-1 text-[9px] font-bold text-white">{unreadNotifications > 9 ? '9+' : unreadNotifications}</span>}
                </button>
                {notificationsOpen && (
                  <div className="absolute right-0 top-[calc(100%+10px)] w-[min(390px,calc(100vw-3rem))] overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-xl">
                    <div className="flex items-center justify-between border-b border-slate-100 px-4 py-4">
                      <div><p className="font-semibold text-slate-900">Editorial notifications</p><p className="mt-0.5 text-[10px] text-slate-400">Updates automatically every 30 seconds</p></div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-midnight-navy/5 px-2.5 py-1 text-[10px] font-semibold text-midnight-navy">{notifications.length} recent</span>
                        {notifications.length > 0 && <button type="button" onClick={clearAllNotifications} className="text-[10px] font-semibold text-red-500 hover:underline">Clear all</button>}
                      </div>
                    </div>
                    <div className="admin-scroll max-h-[430px] overflow-y-auto p-2">
                      {previewNotification ? (
                        <div className="p-3">
                          <button type="button" onClick={() => setPreviewNotification(null)} className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-midnight-navy"><span className="material-symbols-outlined text-[16px]">arrow_back</span>All notifications</button>
                          <span className={`mt-5 grid size-12 place-items-center rounded-xl ${previewNotification.type === 'publication' ? 'bg-emerald-50 text-emerald-600' : previewNotification.type === 'subscriber' ? 'bg-sky-50 text-sky-600' : previewNotification.type === 'comment' ? 'bg-violet-50 text-violet-600' : 'bg-amber-50 text-amber-600'}`}><span className="material-symbols-outlined text-[22px]">{previewNotification.icon}</span></span>
                          <p className="mt-4 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">{notificationTime(previewNotification.createdAt)}</p>
                          <h3 className="mt-2 text-lg font-semibold text-slate-900">{previewNotification.title}</h3>
                          <p className="mt-3 text-sm leading-6 text-slate-600">{previewNotification.detail || previewNotification.description}</p>
                          <div className="mt-6 flex gap-2 border-t border-slate-100 pt-4">
                            <Link href={previewNotification.href} onClick={() => setNotificationsOpen(false)} className="flex-1 rounded-xl bg-midnight-navy px-4 py-3 text-center text-xs font-semibold text-white">View activity</Link>
                            <button type="button" onClick={() => clearNotification(previewNotification)} className="inline-flex items-center gap-1 rounded-xl border border-red-100 px-4 py-3 text-xs font-semibold text-red-500"><span className="material-symbols-outlined text-[16px]">delete</span>Clear</button>
                          </div>
                        </div>
                      ) : notificationsLoading ? <p className="px-3 py-8 text-center text-sm text-slate-400">Loading activity…</p> : notifications.length ? notifications.map((item) => (
                        <div key={item.id} className={`group flex items-center gap-2 rounded-xl p-1 ${item.read ? '' : 'bg-midnight-navy/[0.035]'}`}>
                          <button type="button" onClick={() => previewActivity(item)} className="flex min-w-0 flex-1 gap-3 rounded-xl p-2 text-left hover:bg-slate-50">
                            <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${item.type === 'publication' ? 'bg-emerald-50 text-emerald-600' : item.type === 'subscriber' ? 'bg-sky-50 text-sky-600' : item.type === 'comment' ? 'bg-violet-50 text-violet-600' : 'bg-amber-50 text-amber-600'}`}><span className="material-symbols-outlined text-[19px]">{item.icon}</span></span>
                            <span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-3"><span className="flex items-center gap-2 text-xs font-semibold text-slate-800">{!item.read && <span className="size-1.5 rounded-full bg-red-500" />}{item.title}</span><span className="shrink-0 text-[10px] text-slate-400">{notificationTime(item.createdAt)}</span></span><span className="mt-1 block line-clamp-2 text-xs leading-5 text-slate-500">{item.description}</span></span>
                          </button>
                          <button type="button" onClick={() => clearNotification(item)} className="grid size-8 shrink-0 place-items-center rounded-lg text-slate-300 opacity-0 hover:bg-red-50 hover:text-red-500 group-hover:opacity-100 focus:opacity-100" aria-label={`Clear ${item.title}`}><span className="material-symbols-outlined text-[17px]">close</span></button>
                        </div>
                      )) : <p className="px-3 py-8 text-center text-sm text-slate-400">No recent activity yet.</p>}
                    </div>
                  </div>
                )}
              </div>
              <div className="relative hidden sm:block" ref={profileRef}>
                <button type="button" onClick={() => setProfileOpen((value) => !value)} className="flex items-center gap-3 rounded-full border border-white/10 bg-white/10 p-1.5 pr-3 shadow-sm transition-colors hover:bg-white/20" aria-expanded={profileOpen}>
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-white text-sm font-semibold text-midnight-navy">{displayName.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</span>
                  <span className="hidden text-left 2xl:block">
                    <span className="block text-xs font-semibold text-white">{displayName}</span>
                    <span className="block text-[11px] text-white/50">{authorTier}</span>
                  </span>
                  <span className="material-symbols-outlined text-[18px] text-white/45">expand_more</span>
                </button>
                {profileOpen && (
                  <div className="absolute right-0 top-[calc(100%+10px)] w-52 rounded-2xl border border-slate-100 bg-white p-2 shadow-xl">
                    <Link href="/admin/account" onClick={() => setProfileOpen(false)} className="block w-full rounded-xl px-3 py-2.5 text-left text-sm text-slate-600 hover:bg-slate-50">Profile settings</Link>
                    <Link href="/admin/account?section=password" onClick={() => setProfileOpen(false)} className="block w-full rounded-xl px-3 py-2.5 text-left text-sm text-slate-600 hover:bg-slate-50">Change password</Link>
                    <a href="/" className="block rounded-xl px-3 py-2.5 text-sm text-slate-600 hover:bg-slate-50">View public site</a>
                    <form action={signOut}><button className="w-full rounded-xl px-3 py-2.5 text-left text-sm text-red-500 hover:bg-red-50">Sign out</button></form>
                  </div>
                )}
              </div>
            </div>
            </div>
          </header>
          <div className="flex min-h-0 flex-1 flex-col">
            {!['/admin', '/admin/analytics'].includes(pathname) && <section className="admin-page-heading mx-5 mt-5 shrink-0 overflow-hidden rounded-[26px] border border-[#dedbd4] bg-gradient-to-br from-[#f6f1e8] via-[#efede8] to-[#e5e6e8] px-6 py-5 shadow-[0_14px_38px_rgba(71,76,83,0.08)] md:mx-8 md:px-8 xl:mx-10">
              <div className="flex items-center gap-4">
                <span className="h-8 w-1 rounded-full bg-midnight-navy/55" />
                <div>
                  <h2 className="text-xl font-semibold tracking-[-0.025em] text-midnight-navy md:text-2xl">{pageTitle}</h2>
                  <p className="mt-1 text-xs leading-5 text-slate-500 md:text-sm">{pageDescription}</p>
                </div>
              </div>
            </section>}
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}
