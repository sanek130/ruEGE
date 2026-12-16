import { FormEvent, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { setUser } from '../lib/app-store';
import { toast } from '../lib/toast';
import type { User } from '../lib/types';
import { Icon } from '../components/Icon';

function safeNext(value: string | null) {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : '/';
}

function PasswordField({ value, onChange, autoComplete, required = true }: {
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  required?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="workspace-password">
      <input
        className="input"
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete={autoComplete}
        required={required}
      />
      <button
        className="btn btn-ghost btn-sm"
        type="button"
        aria-label={visible ? 'Скрыть пароль' : 'Показать пароль'}
        aria-pressed={visible}
        onClick={() => setVisible((current) => !current)}
      >
        <Icon name="eye" size={17} />
      </button>
    </div>
  );
}

export function LoginPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const next = safeNext(params.get('next'));

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const result = await api<{ user: User }>('/auth/login', { method: 'POST', silent: true, body: { email, password } });
      setUser(result.user);
      toast('С возвращением', 'ok');
      navigate(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось войти');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card auth-card">
      <h1 className="page-title">Вход</h1>
      <p className="muted">Нет аккаунта? <Link to={`/register${params.get('next') ? `?next=${encodeURIComponent(params.get('next')!)}` : ''}`}>Зарегистрируйтесь</Link></p>
      <form className="stack" onSubmit={submit}>
        <label className="field"><span className="label">Электронная почта</span><input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required placeholder="you@mail.ru" /></label>
        <label className="field"><span className="label">Пароль</span><PasswordField value={password} onChange={setPassword} autoComplete="current-password" /></label>
        {error ? <p className="workspace-form-error" role="alert">{error}</p> : null}
        <button className="btn btn-primary btn-lg" type="submit" disabled={loading}>{loading ? 'Входим…' : 'Войти'}</button>
      </form>
    </div>
  );
}

export function RegisterPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'student' | 'teacher'>(params.get('role') === 'teacher' ? 'teacher' : 'student');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const next = safeNext(params.get('next'));

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const result = await api<{ user: User }>('/auth/register', {
        method: 'POST',
        silent: true,
        body: { name, email, password, role, inviteCode: params.get('invite') || undefined },
      });
      setUser(result.user);
      toast('Аккаунт создан', 'ok');
      const target = next === '/' ? (result.user.role === 'teacher' ? '/teacher' : '/train') : next;
      navigate(target);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось зарегистрироваться');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card auth-card">
      <h1 className="page-title">Регистрация</h1>
      {params.get('invite') ? <p className="muted">Вы регистрируетесь по приглашению.</p> : null}
      <p className="muted">Уже есть аккаунт? <Link to={`/login${params.get('next') ? `?next=${encodeURIComponent(params.get('next')!)}` : ''}`}>Войдите</Link></p>
      <form className="stack" onSubmit={submit}>
        <div className="seg" role="group" aria-label="Роль">
          <button type="button" className={role === 'student' ? 'on' : ''} aria-pressed={role === 'student'} onClick={() => setRole('student')}>Я ученик</button>
          <button type="button" className={role === 'teacher' ? 'on' : ''} aria-pressed={role === 'teacher'} onClick={() => setRole('teacher')}>Я учитель</button>
        </div>
        <label className="field"><span className="label">ФИО <span className="muted">(необязательно)</span></span><input className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Например: Иван Петров" /><span className="hint-text">Учитель увидит это имя в таблице класса. Можно указать позже.</span></label>
        <label className="field"><span className="label">Электронная почта</span><input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required placeholder="you@mail.ru" /></label>
        <label className="field"><span className="label">Пароль</span><PasswordField value={password} onChange={setPassword} autoComplete="new-password" /><span className="hint-text">Не короче 6 символов</span></label>
        {error ? <p className="workspace-form-error" role="alert">{error}</p> : null}
        <button className="btn btn-primary btn-lg" type="submit" disabled={loading}>{loading ? 'Создаём…' : 'Создать аккаунт'}</button>
      </form>
    </div>
  );
}
