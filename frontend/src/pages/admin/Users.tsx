import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { api, type AuthUser, type Role } from '../../api';
import { useAuth } from '../../auth';

export default function Users() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [form, setForm] = useState({ email: '', password: '', role: 'EDITOR' as Role });
  const [error, setError] = useState('');

  const load = useCallback(() => api<AuthUser[]>('/admin/users', { auth: true }).then(setUsers), []);
  useEffect(() => {
    load();
  }, [load]);

  async function create(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await api('/admin/users', { method: 'POST', body: form, auth: true });
      setForm({ email: '', password: '', role: 'EDITOR' });
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function remove(id: string) {
    if (!confirm('Supprimer cet utilisateur ?')) return;
    await api(`/admin/users/${id}`, { method: 'DELETE', auth: true });
    load();
  }

  return (
    <>
      <h1>Utilisateurs</h1>
      <p className="muted">
        <strong>ADMIN</strong> : accès complet. <strong>EDITOR</strong> : création de galeries et envoi de photos,
        sans suppression ni accès aux messages.
      </p>
      <table className="table">
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td>{u.email}</td>
              <td>{u.role}</td>
              <td>{u.id !== me?.id && <button className="danger" onClick={() => remove(u.id)}>Supprimer</button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <form onSubmit={create} className="form card">
        <h2>Ajouter</h2>
        <input type="email" placeholder="E-mail" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
        <input type="password" placeholder="Mot de passe (12 caractères min.)" minLength={12} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required autoComplete="new-password" />
        <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
          <option value="EDITOR">EDITOR</option>
          <option value="ADMIN">ADMIN</option>
        </select>
        {error && <p className="error">{error}</p>}
        <button className="primary">Créer</button>
      </form>
    </>
  );
}
