'use client';
import { useState, FormEvent, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import styles from './login.module.css';

export default function LoginPage() {
  const router = useRouter();
  const [activate, setActivate] = useState(false);
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch('/api/setup').then(r => r.json()).then((d: { ownerReady?: boolean }) => {
      if (d.ownerReady === false) setActivate(true);
    }).catch(() => {});
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');

    if (activate && password !== password2) {
      setError('Пароли не совпадают.');
      setLoading(false);
      return;
    }

    const url = activate ? '/api/activate' : '/api/login';
    const body = activate ? { login, code, password } : { login, password };
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    setLoading(false);
    if (res.ok) {
      router.push('/tasks');
    } else {
      const data = await res.json() as { error?: string };
      setError(data.error ?? 'Ошибка');
    }
  }

  return (
    <div className={styles.wrap}>
      <form className={styles.form} onSubmit={handleSubmit}>
        <h1 className={styles.title}>{activate ? 'первый запуск.' : 'вход.'}</h1>
        {activate && (
          <p className={styles.note}>
            Только для менеджера и только один раз. Код лежит в файле data/owner-code.txt.
            Придумай свой пароль — потом в настройках задашь пароли ребятам.
          </p>
        )}
        {error && <p className={styles.error}>{error}</p>}
        <label className={styles.label}>
          Логин
          <input className={styles.input} value={login} onChange={e => setLogin(e.target.value)}
            autoComplete="username" autoCapitalize="off" spellCheck={false}
            placeholder={activate ? 'например, dylan' : 'например, aaron'} required />
        </label>
        {activate && (
          <label className={styles.label}>
            Код из файла owner-code.txt
            <input className={styles.input} value={code} onChange={e => setCode(e.target.value)}
              autoComplete="one-time-code" placeholder="XXXX-XXXX" required />
          </label>
        )}
        <label className={styles.label}>
          {activate ? 'Новый пароль' : 'Пароль'}
          <input className={styles.input} type="password" value={password}
            onChange={e => setPassword(e.target.value)}
            autoComplete={activate ? 'new-password' : 'current-password'}
            placeholder={activate ? 'не короче 4 символов' : ''} required />
        </label>
        {activate && (
          <label className={styles.label}>
            Пароль ещё раз
            <input className={styles.input} type="password" value={password2}
              onChange={e => setPassword2(e.target.value)} autoComplete="new-password" required />
          </label>
        )}
        {!activate && (
          <p className={styles.note}>Нет пароля или забыл его — попроси менеджера задать новый.</p>
        )}
        <button className={styles.btn} type="submit" disabled={loading}>
          {loading ? '…' : (activate ? 'Задать пароль и войти' : 'Войти')}
        </button>
      </form>
    </div>
  );
}
