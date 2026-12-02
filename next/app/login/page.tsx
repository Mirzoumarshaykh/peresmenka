'use client';
import { useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import styles from './login.module.css';

export default function LoginPage() {
  const router = useRouter();
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ login, password }),
    });
    setLoading(false);
    if (res.ok) {
      router.push('/units');
    } else {
      const data = await res.json() as { error?: string };
      setError(data.error ?? 'Ошибка входа');
    }
  }

  return (
    <div className={styles.wrap}>
      <form className={styles.form} onSubmit={handleSubmit}>
        <h1 className={styles.title}>Пересменка</h1>
        {error && <p className={styles.error}>{error}</p>}
        <label className={styles.label}>
          Логин
          <input className={styles.input} value={login} onChange={e => setLogin(e.target.value)} autoComplete="username" />
        </label>
        <label className={styles.label}>
          Пароль
          <input className={styles.input} type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" />
        </label>
        <button className={styles.btn} type="submit" disabled={loading}>
          {loading ? 'Вход…' : 'Войти'}
        </button>
      </form>
    </div>
  );
}
