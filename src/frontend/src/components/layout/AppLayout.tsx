import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import { ChatWidget } from '../chat/ChatWidget';

const pageTitles: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/claims': 'Claims',
};

function resolveTitle(pathname: string): string {
  if (pageTitles[pathname]) return pageTitles[pathname];
  if (pathname.startsWith('/claims/')) return 'Claim Detail';
  return 'Dashboard';
}

export default function AppLayout() {
  const location = useLocation();
  const title = resolveTitle(location.pathname);

  return (
    <div className="min-h-screen bg-white">
      <Sidebar />
      <Header title={title} />
      <main className="pl-56 pt-14">
        <div className="p-6">
          <Outlet />
        </div>
      </main>
      <ChatWidget />
    </div>
  );
}
