import {
  Aperture,
  Image as ImageIcon,
  Images,
  LogOut,
  Moon,
  PanelLeft,
  PersonStanding,
  Search,
  Settings,
  Shirt,
  SquarePlus,
  Sun,
  UserRound,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { Dialog } from '../components/Dialog'
import { DriveStatus } from '../features/settings/Drive'
import { api, request } from '../lib/api-client'
import { selectNode } from '../lib/selection-bridge'
import { useStudioEvents } from '../lib/sse-client'
import { useIdentity } from './Session'
import { notify, useUi } from './ui'

const home = '/studio/image'
export const sections = [
  { title: 'AI创作台', path: home, icon: Aperture },
  { title: '人像颜值库', path: `${home}/people`, icon: UserRound },
  { title: '动作姿势库', path: `${home}/poses`, icon: PersonStanding },
  { title: '服装穿搭库', path: `${home}/outfits`, icon: Shirt },
  { title: '成品组图库', path: `${home}/gallery`, icon: Images },
]
const settingsLink = { title: 'MCP 与设置', path: '/settings/mcp', icon: Settings }

function crumb(path: string) {
  const creating = path === `${home}/new` || path.startsWith(`${home}/tasks/`)
  const term = sections.find((item) => item.path !== home && path.startsWith(item.path))
  if (!path.startsWith(home)) return { root: settingsLink, name: '接入与存储配置', sub: '' }
  return {
    root: term ?? sections[0],
    name: term?.title ?? 'AI创作台',
    sub: creating
      ? '照片创作'
      : term && path !== term.path
        ? term.path.endsWith('people')
          ? '角色卡'
          : term.path.endsWith('poses')
            ? '白模创作'
            : term.path.endsWith('outfits')
              ? '穿搭详情'
              : '组图详情'
        : '',
  }
}

function Sidebar({ compact, onClose }: { compact: boolean; onClose: () => void }) {
  const me = useIdentity()
  const location = useLocation()
  const isSettings = !location.pathname.startsWith(home)
  const selected = crumb(location.pathname).root?.path
  return (
    <aside className="sidebar">
      <div className="sb-brand">
        <Link to={home} className="sb-logo" aria-label="Creator Studio">
          <SquarePlus size={16} />
        </Link>
        <span className="sb-title">Creator Studio</span>
        <button type="button" aria-label="关闭导航" className="icon-btn mobile-only" onClick={onClose}>
          <X size={16} />
        </button>
      </div>
      <nav className="sb-nav" aria-label="主导航">
        <div className="sb-section">业务创作</div>
        <div className="sb-item sb-domain">
          <ImageIcon />
          <span className="sb-label">图像创作</span>
        </div>
        <div className="sb-sub">
          {sections.map(({ title, path, icon: Icon }) => (
            <Link
              className={`sb-sub-item${selected === path ? ' active' : ''}`}
              key={path}
              title={title}
              aria-current={selected === path ? 'page' : undefined}
              to={path}
              onClick={onClose}
            >
              {compact && <Icon className="rail-icon" size={17} />}
              <span>{title}</span>
            </Link>
          ))}
        </div>
        <div className="sb-section">接入</div>
        <NavLink
          to={settingsLink.path}
          onClick={onClose}
          className={`sb-item${isSettings ? ' active' : ''}`}
          title="MCP 与设置"
        >
          <Settings />
          <span className="sb-label">{settingsLink.title}</span>
        </NavLink>
      </nav>
      <div className="sb-foot">
        <div className="sb-avatar">{me.mode === 'local' ? 'G' : me.email.slice(0, 1).toUpperCase()}</div>
        <div className="sb-user-meta">
          <div className="sb-user-name">{me.mode === 'local' ? 'Studio Owner' : me.email}</div>
          <div className="sb-user-sub">
            {me.workspace}
            {me.demo ? ' · 测试环境' : ''}
          </div>
        </div>
        {me.mode === 'server' && (
          <button
            type="button"
            className="icon-btn"
            title="退出登录"
            onClick={async () => {
              await request(api.POST('/api/v1/auth/logout'))
                .then(() => window.location.replace('/'))
                .catch(() => notify('退出失败'))
            }}
          >
            <LogOut size={15} />
          </button>
        )}
      </div>
    </aside>
  )
}

function SearchDialog({ close }: { close: () => void }) {
  const [q, setQ] = useState('')
  const go = useNavigate()
  return (
    <Dialog title="搜索作品或素材" onClose={close}>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault()
          go(`${home}?q=${encodeURIComponent(q)}`)
          close()
        }}
      >
        <input
          aria-label="搜索内容"
          placeholder="名称、编号或提示词"
          className="input"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        {sections.map(({ title, path, icon: Icon }) => (
          <Link key={path} to={`${path}?q=${encodeURIComponent(q)}`} className="sb-item" onClick={close}>
            <Icon />
            {title}
            {q && <small className="muted">搜索「{q}」</small>}
          </Link>
        ))}
      </form>
    </Dialog>
  )
}

export function Shell() {
  const offline = useStudioEvents()
  const { theme, switchTheme, toggle, compact, toast } = useUi()
  const [search, setSearch] = useState(false)
  const [mobileOpen, setMobile] = useState(false)
  const { pathname } = useLocation()
  const { root, name, sub } = crumb(pathname)
  const imagePage = pathname.startsWith(home)
  useEffect(() => {
    function keys(event: KeyboardEvent) {
      if (
        (event.metaKey || event.ctrlKey) &&
        event.key.toLowerCase() === 'k' &&
        !document.querySelector('dialog[open]')
      ) {
        event.preventDefault()
        setSearch(true)
      }
      if (event.key === 'Escape') setMobile(false)
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  }, [])
  useEffect(() => {
    document.title = `${sub || name} · Creator Studio`
    return () => selectNode()
  }, [sub, name])
  return (
    <div className={['app', compact ? 'compact' : '', mobileOpen ? 'mobile-open' : ''].join(' ')}>
      <Sidebar compact={compact} onClose={() => setMobile(false)} />
      {mobileOpen && (
        <button
          type="button"
          className="mobile-shade"
          aria-label="收起导航"
          onClick={() => setMobile(false)}
        />
      )}
      <div className="main-col">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-btn"
              aria-label="切换侧栏"
              onClick={() => (matchMedia('(max-width: 850px)').matches ? setMobile(true) : toggle())}
            >
              <PanelLeft size={16} />
            </button>
            <nav aria-label="面包屑" className="crumb">
              <span className="crumb-parent">{imagePage ? '图像创作' : 'MCP 与设置'}</span>
              <span className="crumb-sep crumb-parent">/</span>
              {sub && root ? (
                <>
                  <Link to={root.path}>{name}</Link>
                  <span className="crumb-sep">/</span>
                  <strong>{sub}</strong>
                </>
              ) : (
                <strong>{name}</strong>
              )}
            </nav>
            <DriveStatus />
            {offline && <span className="muted">重连中</span>}
          </div>
          <div className="topbar-right">
            <button
              type="button"
              className="search-trigger"
              aria-label="搜索作品或素材"
              onClick={() => setSearch(true)}
            >
              <Search size={14} />
              <span>搜索作品或素材</span>
              <span className="kbd">⌘K</span>
            </button>
            <button type="button" className="icon-btn" aria-label="切换主题" onClick={switchTheme}>
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </header>
        <main className="stage" id="stage">
          <Outlet />
        </main>
      </div>
      {search && <SearchDialog close={() => setSearch(false)} />}
      {toast && (
        <div role="status" className="toast show">
          {toast}
        </div>
      )}
    </div>
  )
}
