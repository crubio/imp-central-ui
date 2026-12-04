import { Routes, Route, Navigate } from 'react-router'
import { useAuth } from './context/AuthContext.tsx'
import { getToken } from './api/client.ts'
import Navbar from './components/Navbar.tsx'
import Login from './pages/Login.tsx'
import Dashboard from './pages/Dashboard.tsx'
import ProductDetail from './pages/ProductDetail.tsx'
import DeviceGroupDetail from './pages/DeviceGroupDetail.tsx'
import Editor from './pages/Editor.tsx'
import DeploymentHistory from './pages/DeploymentHistory.tsx'
import Fleet from './pages/Fleet.tsx'
import Logs from './pages/Logs.tsx'

function RequireAuth({ children }: { children: React.ReactNode }) {
  if (!getToken()) return <Navigate to="/login" replace />
  return <>{children}</>
}

export default function App() {
  const { isAuthenticated } = useAuth()

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {isAuthenticated && <Navbar />}
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="/"
          element={
            <RequireAuth>
              <Dashboard />
            </RequireAuth>
          }
        />
        <Route
          path="/products/:productId"
          element={
            <RequireAuth>
              <ProductDetail />
            </RequireAuth>
          }
        />
        <Route
          path="/products/:productId/groups/:groupId"
          element={
            <RequireAuth>
              <DeviceGroupDetail />
            </RequireAuth>
          }
        />
        <Route
          path="/editor"
          element={
            <RequireAuth>
              <Editor />
            </RequireAuth>
          }
        />
        <Route
          path="/editor/:groupId"
          element={
            <RequireAuth>
              <Editor />
            </RequireAuth>
          }
        />
        <Route
          path="/products/:productId/groups/:groupId/history"
          element={
            <RequireAuth>
              <DeploymentHistory />
            </RequireAuth>
          }
        />
        <Route
          path="/devices"
          element={
            <RequireAuth>
              <Fleet />
            </RequireAuth>
          }
        />
        <Route
          path="/logs"
          element={
            <RequireAuth>
              <Logs />
            </RequireAuth>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  )
}
