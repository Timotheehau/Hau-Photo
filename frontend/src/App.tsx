import { Outlet, Route, Routes } from 'react-router';
import { AuthProvider, RequireAuth } from './auth';
import Layout from './components/Layout';
import AdminLayout from './pages/admin/AdminLayout';
import Dashboard from './pages/admin/Dashboard';
import GalleryEditor from './pages/admin/GalleryEditor';
import Inbox from './pages/admin/Inbox';
import Login from './pages/admin/Login';
import Users from './pages/admin/Users';
import ClientConnect from './pages/client/ClientConnect';
import ClientHome from './pages/client/ClientHome';
import ClientGallery from './pages/ClientGallery';
import Contact from './pages/Contact';
import Conversation from './pages/Conversation';
import Home from './pages/Home';
import NotFound from './pages/NotFound';
import Privacy from './pages/Privacy';
import PublicGallery from './pages/PublicGallery';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="galerie/:slug" element={<PublicGallery />} />
        <Route path="client" element={<ClientHome />} />
        <Route path="client/connexion" element={<ClientConnect />} />
        <Route path="client/:slug" element={<ClientGallery />} />
        <Route path="contact" element={<Contact />} />
        <Route path="messages" element={<Conversation />} />
        <Route path="confidentialite" element={<Privacy />} />
        <Route path="*" element={<NotFound />} />
      </Route>

      <Route
        path="admin"
        element={
          <AuthProvider>
            <Outlet />
          </AuthProvider>
        }
      >
        <Route path="login" element={<Login />} />
        <Route element={<RequireAuth />}>
          <Route element={<AdminLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="galleries/:id" element={<GalleryEditor />} />
            <Route path="messages" element={<Inbox />} />
            <Route path="users" element={<Users />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  );
}
