import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { retryBootstrap, setUser, useAppState } from '../lib/app-store';
import type { Role } from '../lib/types';
import { toast } from '../lib/toast';
import { Avatar } from './Avatar';
import { Icon, type IconName } from './Icon';
import { ToastHost } from './ToastHost';
import { cn } from '../lib/utils';

interface NavItem {
  to: string;
  icon: IconName;
  label: string;
  exact?: boolean;
  auth?: boolean;
  teacher?: boolean;
  admin?: boolean;
}

const NAV: NavItem[] = [
  { to: '/', icon: 'home', label: 'Обзор', exact: true },
  { to: '/trainer', icon: 'target', label: 'Тренажёр' },
  { to: '/bank', icon: 'layers', label: 'Банк заданий' },
  { to: '/variants', icon: 'file', label: 'Варианты' },
  { to: '/theory', icon: 'book', label: 'Конспекты' },
  { to: '/drill', icon: 'bulb', label: 'Тренинг теории' },
  { to: '/practice', icon: 'edit', label: 'Нарешка теории' },
  { to: '/me', icon: 'chart', label: 'Статистика' },
  { to: '/mistakes', icon: 'repeat', label: 'Ошибки' },
  { to: '/classes', icon: 'users', label: 'Классы', auth: true },
  { to: '/teacher', icon: 'monitor', label: 'Кабинет учителя', teacher: true },
  { to: '/admin', icon: 'shield', label: 'Админка', admin: true },
];

function navVisible(item: NavItem, role?: Role | null) {
  if (item.admin) return role === 'admin';
  if (item.teacher) return role === 'teacher' || role === 'admin';
  if (item.auth) return Boolean(role);
  return true;
}

function useTheme() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
  const toggle = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('ruege-theme', next); } catch { /* localStorage unavailable */ }
    setTheme(next);
  };
  return { theme, toggle };
}

export async function logout() {
  await api('/auth/logout', { method: 'POST' });
  setUser(null);
  toast('Вы вышли из аккаунта');
}

export function Layout() {
  const { status, user, meta, error } = useAppState();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const { theme, toggle } = useTheme();

  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo({ top: 0 });
  }, [location.pathname, location.search]);

  if (status === 'loading') {
    return <div className="ege-root"><main id="main" className="outlet ege-main" tabIndex={-1}>Загрузка…</main></div>;
  }

  if (status === 'error' || !meta) {
    return (
      <div className="ege-root">
        <main id="main" className="outlet ege-main" tabIndex={-1}>
          <div className="empty">
            <div className="empty-icon"><Icon name="alert" size={28} /></div>
            <h2>Сервер недоступен</h2>
            <p className="muted">{error || 'Попробуйте обновить страницу через минуту — бесплатный хостинг просыпается не сразу.'}</p>
            <button className="btn btn-primary" type="button" onClick={() => retryBootstrap()}>Повторить загрузку</button>
          </div>
        </main>
        <ToastHost />
      </div>
    );
  }

  const closeMenu = () => setMenuOpen(false);
  const navItem = (item: NavItem) => (
    <NavLink
      key={item.to}
      to={item.to}
      end={item.exact}
      onClick={closeMenu}
      className={({ isActive }) => cn(isActive && 'is-current')}
    >
      <Icon name={item.icon} size={20} />
      <span className="nav-label">{item.label}</span>
    </NavLink>
  );

  return (
    <div className="ege-root">
      <header className="ege-topbar">
        <button
          className="ege-mobile-menu"
          type="button"
          aria-label={menuOpen ? 'Закрыть меню' : 'Открыть меню'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((value) => !value)}
        >
          <Icon name={menuOpen ? 'x' : 'menu'} size={19} />
        </button>
        <Link className="workspace-brand" to="/" aria-label="ruEGE — на главную">
          <span className="brand-mark" aria-hidden="true"><i>ru</i><i>EGE</i></span>
        </Link>
        <Link className="workspace-subject" to="/subjects">Предметы <Icon name="chevronD" size={14} /></Link>
        <div className="ege-top-spacer" />
        <button className="workspace-search" type="button" onClick={() => navigate('/search')} aria-label="Найти тему">
          <Icon name="search" size={16} /><span>Найти тему</span><kbd>Ctrl K</kbd>
        </button>
        <button className="ege-theme-toggle" type="button" aria-label={theme === 'light' ? 'Включить тёмную тему' : 'Включить светлую тему'} onClick={toggle}>
          <Icon name={theme === 'light' ? 'moon' : 'sun'} size={18} />
        </button>
        {user ? (
          <Link className="user-chip" to="/me"><Avatar user={user} /><span className="user-name">{user.name || user.email}</span></Link>
        ) : (
          <Link className="btn btn-primary btn-sm workspace-login" to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`}>
            <Avatar user={null} />Войти
          </Link>
        )}
      </header>
      <div className="ege-body">
        <aside className={cn('ege-sidebar', menuOpen && 'is-open')} aria-label="Навигация">
          <div className="ege-side-caption">Подготовка</div>
          <nav className="ege-side-nav" aria-label="Подготовка">{NAV.slice(0, 7).map(navItem)}</nav>
          <div className="ege-side-rule" />
          <div className="ege-side-caption">Результаты</div>
          <nav className="ege-side-nav" aria-label="Результаты">{NAV.slice(7).filter((item) => navVisible(item, user?.role)).map(navItem)}</nav>
          <div className="workspace-side-footer">
            <Link to="/theory/kak-reshat" onClick={closeMenu}><Icon name="help" size={20} /><span className="nav-label">Горячие клавиши</span></Link>
            <Link to="/me" onClick={closeMenu}><Icon name="user" size={20} /><span className="nav-label">{user ? 'Профиль' : 'Войти в аккаунт'}</span></Link>
            <Link to="/subjects" onClick={closeMenu}><Icon name="globe" size={20} /><span className="nav-label">Предметы ЕГЭ</span></Link>
            <Link to="/support" onClick={closeMenu}><Icon name="heart" size={20} /><span className="nav-label">Поддержка</span></Link>
          </div>
        </aside>
        <main id="main" className="outlet ege-main" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
      <ToastHost />
    </div>
  );
}
