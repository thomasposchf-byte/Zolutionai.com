// Menú móvil, consentimiento de cookies, Google Analytics 4 y píxel de Meta (solo si se aceptan) y eventos de conversión.

const GA_ID = document.documentElement.dataset.ga;
const META_ID = document.documentElement.dataset.meta;
const CONSENT_KEY = 'consent:v1';

// ---------- Menú móvil ----------
const burger = document.getElementById('burger');
const mobileMenu = document.getElementById('mobileMenu');
burger?.addEventListener('click', () => {
  const open = mobileMenu.hidden;
  mobileMenu.hidden = !open;
  burger.setAttribute('aria-expanded', String(open));
});

// ---------- Analítica con consentimiento ----------
window.dataLayer = window.dataLayer || [];
function gtag() { window.dataLayer.push(arguments); }
let gaLoaded = false;
function loadGA() {
  if (gaLoaded || !GA_ID) return;
  gaLoaded = true;
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(s);
  gtag('js', new Date());
  gtag('config', GA_ID, { anonymize_ip: true });
}
// Píxel de Meta: mide las visitas y conversiones que vienen de los anuncios.
let metaLoaded = false;
function loadMeta() {
  if (metaLoaded || !META_ID) return;
  metaLoaded = true;
  /* eslint-disable */
  !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
  /* eslint-enable */
  window.fbq('init', META_ID);
  window.fbq('track', 'PageView');
}
// Eventos del sitio -> eventos estándar de Meta.
const META_EVENTS = { chat_message: 'Contact', generate_lead: 'Lead', schedule_click: 'Schedule' };
function loadTracking() { loadGA(); loadMeta(); }
window.zTrack = (name, params = {}) => {
  if (gaLoaded) gtag('event', name, params);
  if (metaLoaded && META_EVENTS[name]) window.fbq('track', META_EVENTS[name], { content_name: params.page || params.method || '' });
};

const readConsent = () => { try { return localStorage.getItem(CONSENT_KEY); } catch { return null; } };
const writeConsent = (v) => { try { localStorage.setItem(CONSENT_KEY, v); } catch { /* sin almacenamiento */ } };
const banner = document.getElementById('cookieBanner');
function decide(v) {
  writeConsent(v);
  if (banner) banner.hidden = true;
  if (v === 'granted') loadTracking();
}
const consent = readConsent();
if (consent === 'granted') loadTracking();
else if (!consent && banner) banner.hidden = false;
document.getElementById('cookieAccept')?.addEventListener('click', () => decide('granted'));
document.getElementById('cookieReject')?.addEventListener('click', () => decide('denied'));
document.querySelectorAll('[data-cookie-settings]').forEach((b) => b.addEventListener('click', () => { if (banner) banner.hidden = false; }));

// ---------- Eventos de conversión ----------
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-track]');
  if (a) window.zTrack(a.dataset.track === 'agendar' ? 'schedule_click' : 'whatsapp_click', { page: location.pathname });
  const c = e.target.closest('[data-copy]');
  if (c) {
    const done = () => { const o = c.textContent; c.textContent = 'Copiado'; setTimeout(() => { c.textContent = o; }, 1400); };
    navigator.clipboard?.writeText(c.dataset.copy).then(done, () => {});
  }
});
document.querySelectorAll('form[data-netlify]').forEach((f) => f.addEventListener('submit', () => window.zTrack('generate_lead', { method: 'Formulario de contacto' })));
