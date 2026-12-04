import { NavLink, useNavigate } from 'react-router'
import { useAuth } from '../context/AuthContext.tsx'
import { useAccount } from '../hooks/useAccount.ts'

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
          <NavLink to="/devices">Devices</NavLink>
        </li>
        <li>
          <NavLink to="/logs">Logs</NavLink>
        </li>
      </ul>
      <div className="navbar__right">
        {account && (
          <span style={{ opacity: 0.7, fontSize: '0.8rem' }}>{account.attributes.username}</span>
        )}
        <button
          // @ts-expect-error webTUI attribute
          box-=""
          size-="small"
          onClick={handleLogout}
        >
          logout
        </button>
      </div>
    </nav>
  )
}
