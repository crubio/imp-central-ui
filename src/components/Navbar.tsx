import { NavLink, useNavigate } from 'react-router'
import { useAuth } from '../context/AuthContext.tsx'
import { useAccount } from '../hooks/useAccount.ts'
import { Button } from './Button.tsx'

export default function Navbar() {
  const { logout } = useAuth()
  const navigate = useNavigate()
  const { data: account } = useAccount()

  async function handleLogout() {
    await logout()
    navigate('/login')
  }

  return (
    <nav className="navbar">
      <NavLink to="/" className="navbar__brand">
        ◈ imp central
      </NavLink>
      <ul className="navbar__links">
        <li>
          <NavLink to="/" end>
            Projects
          </NavLink>
        </li>
        <li>
          <NavLink to="/editor">Editor</NavLink>
        </li>
        <li>
          <NavLink to="/devices">Devices</NavLink>
        </li>
        <li>
          <NavLink to="/logs">Logs</NavLink>
        </li>
      </ul>
      <div className="navbar__right">
        {account && (
          <span style={{ color: 'var(--fg-2)', fontSize: '0.8rem' }}>{account.attributes.username}</span>
        )}
        <Button size="small" onClick={handleLogout}>
          Log out
        </Button>
      </div>
    </nav>
  )
}
