import { lazy, Suspense } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import Home from './pages/Home'
import EstablishmentPage from './pages/EstablishmentPage'
import InstallPrompt from './components/InstallPrompt'

const BookingPage = lazy(() => import('./pages/BookingPage'))
const MyBookings = lazy(() => import('./pages/MyBookings'))
const InstallPage = lazy(() => import('./pages/InstallPage'))
const StaffArea = lazy(() => import('./pages/StaffArea'))
const AdminRoutes = lazy(() => import('./admin/AdminRoutes'))

export default function App() {
  const location = useLocation()
  return (
    <>
      <AnimatePresence mode="wait">
        <motion.div key={location.pathname} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
          <Suspense fallback={<div className="grid min-h-screen place-items-center text-neutral-400">Carregando…</div>}>
            <Routes location={location}>
              <Route path="/" element={<Home />} />
              <Route path="/instalar" element={<InstallPage />} />
              <Route path="/meus-agendamentos" element={<MyBookings />} />
              <Route path="/funcionarios" element={<StaffArea />} />
              <Route path="/admin/*" element={<AdminRoutes />} />
              <Route path="/:slug/agendar" element={<BookingPage />} />
              <Route path="/:slug" element={<EstablishmentPage />} />
            </Routes>
          </Suspense>
        </motion.div>
      </AnimatePresence>
      {!location.pathname.startsWith('/admin') && <InstallPrompt />}
    </>
  )
}
