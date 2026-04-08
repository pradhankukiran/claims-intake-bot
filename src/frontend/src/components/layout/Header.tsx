import { useAuthContext } from '../../context/AuthContext';

interface HeaderProps {
  title: string;
}

export default function Header({ title }: HeaderProps) {
  const { username, role, logout } = useAuthContext();

  return (
    <header className="fixed top-0 right-0 left-56 h-14 bg-white border-b border-gray-200 flex items-center justify-between px-6 z-10">
      <h1 className="text-sm font-semibold text-gray-900">{title}</h1>

      <div className="flex items-center gap-4">
        <span className="text-sm text-gray-600">Welcome, {username}</span>
        <span className="text-xs px-2 py-0.5 bg-gray-100 text-gray-700 border border-gray-200">
          {role}
        </span>
        <button
          type="button"
          onClick={logout}
          className="text-sm text-gray-600 hover:text-gray-900 cursor-pointer"
        >
          Logout
        </button>
      </div>
    </header>
  );
}
