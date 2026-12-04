import { useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { ArrowRight, CheckCircle2, Eye, EyeOff, LockKeyhole, ShieldCheck, Sparkles } from 'lucide-react';
import { useAdminAuth } from '../auth/AdminAuthContext.jsx';
import '../styles/admin.css';

const DEMO_EMAIL = 'demo@dropzone.local';

export default function AdminLogin() {
  const { user, loading, login } = useAdminAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef(null);

  if (loading) return <main className="dz-login-page"><div className="dz-login-loading">Comprobando sesión segura…</div></main>;
  if (user) return <Navigate to="/admin" replace />;

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(email, password);
      navigate('/admin', { replace: true });
    } catch (requestError) {
      setError(requestError.message || 'Correo o contraseña incorrectos.');
    } finally {
      setBusy(false);
    }
  };

  const useDemoAccount = () => {
    setEmail(DEMO_EMAIL);
    setPassword('');
    setError('');
    passwordRef.current?.focus();
  };

  return <main className="dz-login-page">
    <div className="dz-login-orb dz-login-orb-one" />
    <div className="dz-login-orb dz-login-orb-two" />
    <div className="dz-login-layout">
      <section className="dz-login-intro" aria-label="Panel administrativo de Drop Zone">
        <a href="/" className="dz-login-brand dz-login-brand-image" aria-label="Volver a Drop Zone"><span className="dz-login-logo-wrap"><img src="/images/logo-dropzone.png" alt="Drop Zone" /></span></a>
        <div className="dz-login-intro-copy">
          <h1>Tu tienda, clara.<br /><em>Tu equipo, conectado.</em></h1>
          <p>Gestioná ventas, inventario y decisiones del día desde un espacio creado para Drop Zone.</p>
        </div>
        <ul className="dz-login-benefits">
          <li><CheckCircle2 size={18} /><span><b>Información en tiempo real</b><small>Pedidos, catálogo y existencias en un solo panel.</small></span></li>
          <li><CheckCircle2 size={18} /><span><b>Acceso por rol</b><small>Cada persona ve solo lo que necesita gestionar.</small></span></li>
        </ul>
        <div className="dz-login-intro-footer"><span className="dz-live-dot" /> Sistema disponible para el equipo</div>
      </section>

      <section className="dz-login-card" aria-labelledby="login-title">
        <a href="/" className="dz-login-brand dz-login-brand-image dz-login-brand-mobile" aria-label="Volver a Drop Zone"><span className="dz-login-logo-wrap"><img src="/images/logo-dropzone.png" alt="Drop Zone" /></span></a>
        <div className="dz-login-icon"><LockKeyhole size={21} /></div>
        <div className="dz-login-eyebrow"><span className="dz-live-dot" /> ACCESO ADMINISTRATIVO</div>
        <h1 id="login-title">Qué bueno verte.</h1>
        <p className="dz-login-copy">Iniciá sesión para gestionar las operaciones de Drop Zone.</p>
        <form onSubmit={submit} className="dz-login-form">
          <label htmlFor="admin-email">Correo electrónico</label>
          <input id="admin-email" type="email" autoComplete="username" placeholder="nombre@dropzone.cr" value={email} onChange={(event) => setEmail(event.target.value)} required />
          <div className="dz-password-label"><label htmlFor="admin-password">Contraseña</label><a className="dz-text-button" href="mailto:soporte@dropzone.cr?subject=Recuperar%20acceso%20administrativo">¿Necesitás ayuda?</a></div>
          <div className="dz-password-input"><input ref={passwordRef} id="admin-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="••••••••••••" value={password} onChange={(event) => setPassword(event.target.value)} required /><button type="button" aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setShowPassword((current) => !current)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>
          {error && <div className="dz-login-error" role="alert">{error}</div>}
          <button className="dz-login-submit" type="submit" disabled={busy}>{busy ? 'Verificando…' : 'Ingresar al panel'} <ArrowRight size={17} /></button>
        </form>
        <aside className="dz-demo-account" aria-label="Cuenta de demostración">
          <div><span className="dz-demo-account-icon"><Sparkles size={16} /></span><span><b>Cuenta de demostración</b><small>{DEMO_EMAIL}</small></span></div>
          <button type="button" onClick={useDemoAccount}>Usar correo</button>
          <p>La contraseña se administra localmente en el backend; nunca se publica en esta pantalla.</p>
        </aside>
        <div className="dz-login-security"><ShieldCheck size={15} /> Sesión protegida · Acceso por rol</div>
      </section>
    </div>
    <footer className="dz-login-footer">© 2026 Drop Zone CR <span>·</span> Operaciones con claridad.</footer>
  </main>;
}
