import { NavLink, Outlet } from 'react-router'
import { useIdentity } from '../../app/Session'
import './settings.css'
export function Settings() {
  const me = useIdentity()
  return (
    <div className="page-medium settings">
      <h1 className="page-title">MCP 与设置</h1>
      <nav className="tab-bar" aria-label="接入与存储配置">
        <div className="tabs">
          <NavLink to="/settings/mcp" className="tab" end>
            MCP 接入与令牌
          </NavLink>
          {me.role === 'owner' && (
            <NavLink to="/settings/calls" className="tab">
              调用记录
            </NavLink>
          )}
          <NavLink className="tab" to="/settings/models">
            模型
          </NavLink>
          <NavLink className="tab" to="/admin/drive">
            Google Drive
          </NavLink>
        </div>
      </nav>
      <Outlet />
    </div>
  )
}
