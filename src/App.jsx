import { useEffect, useState, useCallback } from 'react'
import { Toaster } from 'react-hot-toast'
import { supabase, getProfile, setOnlineStatus } from './lib/supabase'
import { useStore } from './lib/store'
import AuthPage from './pages/AuthPage'
import Sidebar from './components/Sidebar'
import ChatArea from './components/ChatArea'
import SidePanel from './components/SidePanel'
import SettingsModal from './components/SettingsModal'
import StoriesBar from './components/StoriesBar'
import SearchModal from './components/SearchModal'
import NotificationPanel from './components/NotificationPanel'
import OnboardingWizard from './components/OnboardingWizard'
import KeyboardShortcutsModal from './components/KeyboardShortcutsModal'
import BottomNavbar from './components/BottomNavbar'
import MoreDrawer from './components/MoreDrawer'
import './styles/main.css'

// Splash Screen
function SplashScreen() {
  return (
    <div className="splash">
      <div className="splash-logo">
        <div className="splash-icon">🌿</div>
        LEAFY
      </div>
      <div className="splash-bar"><div className="splash-bar-fill"/></div>
      <div className="splash-sub">BY SEMATECH DEVELOPERS</div>
    </div>
  )
}

export default function App() {
  const {
    user, setUser, profile, setProfile,
    activePanel, setActivePanel,
    sidebarOpen, setSidebarOpen,
    setActiveConversation, activeConversationId
  } = useStore()
  const [authChecked, setAuthChecked] = useState(false)
  const [showSplash, setShowSplash] = useState(true)
  const [showSettings, setShowSettings] = useState(false)
  const [showSearch, setShowSearch] = useState(false)
  const [showNotifs, setShowNotifs] = useState(false)
  const [showShortcuts, setShowShortcuts] = useState(false)
  const [showMoreDrawer, setShowMoreDrawer] = useState(false)
  const [pinnedItems, setPinnedItems] = useState([])
  const [unreadNotifs, setUnreadNotifs] = useState(0)
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768)
  const [mobileTab, setMobileTab] = useState('chats')

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768)
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  useEffect(() => {
    setTimeout(() => setShowSplash(false), 2000)

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) { setUser(session.user); loadProfile(session.user.id) }
      setAuthChecked(true)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session?.user) {
        setUser(session.user)
        await loadProfile(session.user.id)
        setOnlineStatus(session.user.id, 'online')
      } else { setUser(null); setProfile(null) }
    })

    const handleKey = (e) => {
      if ((e.metaKey||e.ctrlKey) && e.key === 'k') { e.preventDefault(); setShowSearch(true) }
      if ((e.metaKey||e.ctrlKey) && e.key === '/') { e.preventDefault(); setShowShortcuts(true) }
      if ((e.metaKey||e.ctrlKey) && e.key === 'b') { e.preventDefault(); setSidebarOpen(v => !v) }
      if (e.key === 'Escape') {
        setShowSearch(false); setShowSettings(false); setShowNotifs(false)
        setShowShortcuts(false); setShowMoreDrawer(false)
      }
    }
    window.addEventListener('keydown', handleKey)

    return () => { subscription.unsubscribe(); window.removeEventListener('keydown', handleKey) }
  }, [])

  const loadProfile = async (userId) => {
    const { data } = await getProfile(userId)
    if (data) {
      setProfile(data)
      document.documentElement.setAttribute('data-theme', data.theme || 'dark')
      document.documentElement.setAttribute('data-density', data.density || 'comfortable')
      if (data.accent_color) {
        document.documentElement.style.setProperty('--accent', data.accent_color)
        document.documentElement.style.setProperty('--accent-dim', data.accent_color + 'cc')
      }
    }
    const { count } = await supabase.from('notifications').select('*', {count:'exact',head:true}).eq('user_id', userId).eq('is_read', false)
    setUnreadNotifs(count || 0)
  }

  const handleConversationSelect = (id) => {
    setActiveConversation(id)
    if (isMobile) setSidebarOpen(false)
  }

  const handleMobileTabChange = (tab) => {
    setMobileTab(tab)
    if (tab === 'chats' || tab === 'groups') {
      // Go back to sidebar, clear active conversation
      setActiveConversation(null)
      setSidebarOpen(true)
    }
  }

  if (showSplash) return <SplashScreen/>
  if (!authChecked) return null
  if (!user) return <AuthPage/>

  if (profile && !profile.onboarding_complete) {
    return (
      <>
        <OnboardingWizard onComplete={() => loadProfile(user.id)}/>
        <Toaster position="top-center"/>
      </>
    )
  }

  const showSidebarPanel = !isMobile || !activeConversationId
  const showChatPanel = !isMobile || !!activeConversationId

  return (
    <div className="app" style={{
      paddingBottom: isMobile ? 60 : 0,
      flexDirection: isMobile ? 'column' : 'row'
    }}>
      <Toaster position="top-center" toastOptions={{
        style:{background:'var(--bg-card)',color:'var(--text-primary)',border:'1px solid var(--border-default)',fontFamily:'var(--font-body)',fontSize:'13.5px'}
      }}/>

      {/* Sidebar */}
      {showSidebarPanel && (
        <Sidebar
          onOpenSettings={() => setShowSettings(true)}
          onOpenSearch={() => setShowSearch(true)}
          onOpenNotifs={() => setShowNotifs(true)}
          unreadNotifs={unreadNotifs}
          defaultTab={mobileTab === 'groups' ? 'groups' : 'chats'}
          onConversationSelect={handleConversationSelect}
          isMobile={isMobile}
        />
      )}

      {/* Main chat area */}
      {showChatPanel && (
        <div className="main-area">
          <StoriesBar/>
          <ChatArea
            onToggleSidebar={() => {
              if (isMobile) {
                setActiveConversation(null)
                setSidebarOpen(true)
              } else {
                setSidebarOpen(v => !v)
              }
            }}
            isMobile={isMobile}
          />
        </div>
      )}

      {activePanel && <SidePanel pinnedItems={pinnedItems} onClose={() => setActivePanel(null)}/>}

      {showSettings && <SettingsModal onClose={() => setShowSettings(false)}/>}
      {showSearch && (
        <SearchModal
          onClose={() => setShowSearch(false)}
          onJumpToConversation={(id) => {
            setActiveConversation(id)
            setShowSearch(false)
            if (isMobile) setSidebarOpen(false)
          }}
        />
      )}
      {showNotifs && (
        <NotificationPanel
          onClose={() => setShowNotifs(false)}
          onJumpToConversation={(id) => {
            setActiveConversation(id)
            setShowNotifs(false)
            if (isMobile) setSidebarOpen(false)
          }}
        />
      )}
      {showShortcuts && <KeyboardShortcutsModal onClose={() => setShowShortcuts(false)}/>}

      {/* Mobile bottom navigation */}
      {isMobile && (
        <>
          <BottomNavbar
            activeTab={activeConversationId ? null : mobileTab}
            onTabChange={handleMobileTabChange}
            onOpenSearch={() => setShowSearch(true)}
            onOpenNotifs={() => setShowNotifs(true)}
            onOpenMore={() => setShowMoreDrawer(true)}
            unreadNotifs={unreadNotifs}
          />
          <MoreDrawer
            open={showMoreDrawer}
            onClose={() => setShowMoreDrawer(false)}
            onOpenSettings={() => setShowSettings(true)}
            onOpenSearch={() => setShowSearch(true)}
            onOpenNotifs={() => setShowNotifs(true)}
            onOpenShortcuts={() => setShowShortcuts(true)}
            unreadNotifs={unreadNotifs}
          />
        </>
      )}
    </div>
  )
}
