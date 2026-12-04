import { useMemo, useState } from 'react';
import { Check, ImagePlus, Loader2, Monitor, Save, Send, Smartphone, Sparkles, Tablet, Upload, X } from 'lucide-react';
import { adminRequest } from '../api/adminApi.js';
import { renderBoldMarkdown } from './BoldMarkdownText.jsx';
import '../styles/promotion-products.css';

const templates = [
  { id: 'CASES_PREMIUM', label: 'Cases Premium', accent: 'slate' },
  { id: 'AUDIO_PREMIUM', label: 'Audio Premium', accent: 'blue' },
  { id: 'USB_C_CHARGING', label: 'USB-C Charging', accent: 'slate' },
  { id: 'PORTABLE_ENERGY', label: 'Portable Energy', accent: 'ice' },
];
const money = value => new Intl.NumberFormat('es-CR', { style: 'currency', currency: 'CRC', maximumFractionDigits: 0 }).format(Number(value || 0));

function localDraft(text, selected, templateKey, imageUrl) {
  const productName = selected?.name || 'productos seleccionados';
  return { templateKey, headline: `${productName} a precio especial`, description: text || 'Una seleccion especial del catalogo Drop Zone, preparada para vos.', secondaryText: productName, priceLabel: 'Precio especial', buttonText: 'Ver promocion', imageUrl: imageUrl || selected?.image, imageAlt: `Promocion de ${productName}` };
}

export default function PromotionStudio({ promotion = null, products = [], onClose, onSaved, onManual }) {
  const [selectedProductIds, setSelectedProductIds] = useState(() => promotion?.productIds?.map(String) || []);
  const [priceCRC, setPriceCRC] = useState(() => promotion?.priceCRC == null ? '' : String(promotion.priceCRC));
  const [imageUrl, setImageUrl] = useState(() => promotion?.imageUrl || '');
  const [templateKey, setTemplateKey] = useState(() => promotion?.templateKey || 'CASES_PREMIUM');
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([{ role: 'assistant', text: promotion ? 'Podes conversar con Gemini para ajustar esta promocion. Los productos, fechas e imagen se conservan salvo que los modifiques explicitamente.' : 'Hola. Selecciona productos y precio. Despues contame que promocion queres y preparo el contenido para revisar.' }]);
  const [draft, setDraft] = useState(() => promotion ? { ...promotion } : null);
  const [busy, setBusy] = useState(false);
  const [savedId, setSavedId] = useState(() => promotion?.id || null);
  const [viewport, setViewport] = useState('desktop');
  const [localPreview, setLocalPreview] = useState('');

  const selectedProducts = useMemo(() => selectedProductIds.map(id => products.find(product => String(product.id) === String(id))).filter(Boolean), [products, selectedProductIds]);
  const selected = selectedProducts[0];
  const current = draft || { templateKey, headline: selected ? `${selected.name} a precio especial` : 'Tu promocion especial', description: 'Prepara una propuesta para tus clientes con productos del catalogo.', secondaryText: selected?.name || 'Selecciona productos del catalogo', priceLabel: 'Precio especial', buttonText: 'Ver promocion', imageUrl: imageUrl || selected?.image, imageAlt: selected?.name || 'Promocion Drop Zone' };
  const template = templates.find(item => item.id === current.templateKey) || templates[0];
  const previewImages = useMemo(() => {
    if (localPreview) return [localPreview];
    const images = selectedProducts.flatMap(product => [product.image, ...(product.gallery || []).map(item => item.image)]).filter(Boolean);
    const uniqueImages = [...new Set(images)].slice(0, 4);
    return uniqueImages.length ? uniqueImages : [current.imageUrl || imageUrl || selected?.image].filter(Boolean);
  }, [current.imageUrl, imageUrl, localPreview, selected, selectedProducts]);

  const toggleProduct = product => {
    setSelectedProductIds(ids => ids.includes(String(product.id)) ? ids.filter(id => id !== String(product.id)) : [...ids, String(product.id)]);
    if (!imageUrl && product.image) setImageUrl(product.image);
  };
  const payload = () => ({ name: promotion?.name || current.headline || 'Promocion Drop Zone', legacyKey: promotion?.legacyKey || null, templateKey: current.templateKey || templateKey, headline: current.headline, description: current.description, secondaryText: current.secondaryText, priceLabel: current.priceLabel, buttonText: current.buttonText, imageUrl: current.imageUrl || imageUrl || previewImages[0], imageGallery: previewImages, imageAlt: current.imageAlt, productIds: selectedProductIds, priceCRC: Number(priceCRC), startsAt: promotion?.startsAt, endsAt: promotion?.endsAt, promotionType: promotion?.promotionType, actionType: promotion?.actionType, sortOrder: promotion?.sortOrder, source: 'ai' });
  const reportError = error => setMessages(items => [...items, { role: 'assistant', error: true, text: error.message }]);

  const sendMessage = async event => {
    event.preventDefault();
    const text = message.trim();
    if (!text) return;
    if (!selectedProductIds.length || !priceCRC) { setMessages(items => [...items, { role: 'user', text }, { role: 'assistant', text: 'Antes de generar, selecciona al menos un producto y define el precio promocional autorizado.' }]); setMessage(''); return; }
    setMessages(items => [...items, { role: 'user', text }]); setMessage(''); setBusy(true);
    try {
      const result = await adminRequest('/promotions/ai/chat', { method: 'POST', body: JSON.stringify({ message: text, productIds: selectedProductIds, priceCRC: Number(priceCRC), imageUrl, templateKey }) });
      const config = result.config || {};
      setDraft({ ...config, templateKey: config.templateKey || templateKey, imageUrl: config.imageUrl || imageUrl });
      setTemplateKey(config.templateKey || templateKey);
      setMessages(items => [...items, { role: 'assistant', text: result.answer || 'Prepare una propuesta. Revisa la vista previa antes de guardar.' }]);
    } catch (error) { setDraft(localDraft(text, selected, templateKey, imageUrl)); setMessages(items => [...items, { role: 'assistant', error: true, text: `Gemini no esta disponible ahora (${error.message}). Prepare un borrador local para revisar.` }]); }
    finally { setBusy(false); }
  };
  const saveDraft = async () => { setBusy(true); try { const result = await adminRequest(savedId ? `/promotions/${savedId}` : '/promotions', { method: savedId ? 'PATCH' : 'POST', body: JSON.stringify(payload()) }); setSavedId(savedId || result.id); onSaved?.('Borrador de promocion guardado en MySQL.'); } catch (error) { reportError(error); } finally { setBusy(false); } };
  const publish = async () => { setBusy(true); try { let id = savedId; if (id) await adminRequest(`/promotions/${id}`, { method: 'PATCH', body: JSON.stringify(payload()) }); else { const result = await adminRequest('/promotions', { method: 'POST', body: JSON.stringify(payload()) }); id = result.id; setSavedId(id); } const result = await adminRequest(`/promotions/${id}/publish`, { method: 'POST' }); onSaved?.(`Promocion ${result.status === 'scheduled' ? 'programada' : 'publicada'} en Precios exclusivos.`); } catch (error) { reportError(error); } finally { setBusy(false); } };

  return <div className="dz-modal-backdrop dz-promotion-studio-backdrop" role="presentation"><section className="dz-promotion-studio" aria-labelledby="promotion-studio-title">
    <header className="dz-promotion-studio__header"><div><span className="dz-studio-eyebrow"><Sparkles size={14}/> DROP ZONE AI PROMOTION STUDIO</span><h2 id="promotion-studio-title">{promotion ? 'Editar promocion con Gemini' : 'Crear una promocion con Gemini'}</h2><p>La IA prepara el contenido; vos autorizas productos, precio y publicacion.</p></div><button type="button" className="dz-icon-close" onClick={onClose} aria-label="Cerrar estudio"><X size={18}/></button></header>
    <div className="dz-promotion-studio__body"><section className="dz-studio-chat" aria-label="Conversacion con Gemini"><div className="dz-studio-chat__messages">{messages.map((item, index) => <div key={`${item.role}-${index}`} className={`dz-studio-message ${item.role}${item.error ? ' error' : ''}`}><b>{item.role === 'assistant' ? 'Gemini' : 'Vos'}</b><p>{item.role === 'assistant' ? renderBoldMarkdown(item.text) : item.text}</p></div>)}</div><form className="dz-studio-compose" onSubmit={sendMessage}><textarea value={message} onChange={event => setMessage(event.target.value)} placeholder="Ej.: crea un texto mas elegante para esta promocion..." rows={3} disabled={busy}/><button type="submit" disabled={busy || !message.trim()} aria-label="Enviar mensaje">{busy ? <Loader2 className="spin" size={17}/> : <Send size={17}/>}</button></form><small className="dz-studio-helper">Gemini no cambia precios ni publica sin tu autorizacion.</small></section>
      <section className="dz-studio-preview" aria-label="Vista previa de promocion"><div className="dz-studio-preview__toolbar"><b>Vista previa</b><div className="dz-viewport-switcher" role="group" aria-label="Tamano de vista previa"><button className={viewport === 'desktop' ? 'active' : ''} onClick={() => setViewport('desktop')} type="button"><Monitor size={14}/></button><button className={viewport === 'tablet' ? 'active' : ''} onClick={() => setViewport('tablet')} type="button"><Tablet size={14}/></button><button className={viewport === 'mobile' ? 'active' : ''} onClick={() => setViewport('mobile')} type="button"><Smartphone size={14}/></button></div></div><div className={`dz-studio-preview__canvas ${viewport}`}><article className={`promotion-slide promotion-slide--${template.accent} promotion-slide--active dz-studio-slide`}><div className="promotion-slide__copy"><span className="promotion-slide__eyebrow">{current.category || template.label}</span><h3>{current.headline}</h3><p>{current.description}</p><span className="promotion-slide__detail">{current.secondaryText}</span><span className="promotion-slide__price"><small>{current.priceLabel}</small> {priceCRC ? money(priceCRC) : 'Precio por definir'}</span><button type="button" className="button promotion-slide__cta">{current.buttonText}</button></div><div className={`promotion-slide__media dz-promotion-media dz-promotion-media--${Math.min(previewImages.length, 4) || 1}`}><div className="promotion-slide__halo"/>{previewImages.map((image, index) => <img className="promotion-slide__image dz-promotion-media__image" key={`${image}-${index}`} src={image} alt={`${current.imageAlt} ${index + 1}`}/>)}</div></article></div><div className="dz-studio-validation"><span><Check size={14}/> Diseno protegido: plantilla {template.label}</span><span>{selectedProducts.length} producto(s) - {priceCRC ? money(priceCRC) : 'sin precio autorizado'}</span></div></section></div>
    <footer className="dz-promotion-studio__footer"><div className="dz-studio-controls"><label>Productos</label><div className="dz-studio-products">{products.slice(0, 20).map(product => <button type="button" key={product.id} className={selectedProductIds.includes(String(product.id)) ? 'selected' : ''} onClick={() => toggleProduct(product)}><img src={product.image} alt=""/><span>{product.name}</span>{selectedProductIds.includes(String(product.id)) && <Check size={14}/>}</button>)}</div></div><div className="dz-studio-fields"><label>Precio autorizado CRC<input type="number" min="1" value={priceCRC} onChange={event => setPriceCRC(event.target.value)} placeholder="20000"/></label><label>Plantilla<select value={templateKey} onChange={event => setTemplateKey(event.target.value)}>{templates.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label><label>Imagen del catalogo<input value={imageUrl} onChange={event => setImageUrl(event.target.value)} placeholder="/images/products/..."/><span className="dz-file-action"><ImagePlus size={13}/> URL local o imagen seleccionada</span></label><label className="dz-upload-label"><span>Vista local opcional</span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={event => { const file = event.target.files?.[0]; if (file) setLocalPreview(URL.createObjectURL(file)); }}/><span className="dz-file-action"><Upload size={13}/> Previsualizar archivo</span></label></div></footer>
    <div className="dz-promotion-studio__actions"><button type="button" className="dz-secondary-btn" onClick={onManual}>Crear manualmente</button><span className="dz-studio-spacer"/><button type="button" className="dz-secondary-btn" onClick={saveDraft} disabled={busy || !selectedProductIds.length || !priceCRC}><Save size={15}/> Guardar borrador</button><button type="button" className="dz-primary-btn" onClick={publish} disabled={busy || !selectedProductIds.length || !priceCRC}>{busy ? <Loader2 className="spin" size={15}/> : <Check size={15}/>} Publicar promocion</button></div>
  </section></div>;
}
