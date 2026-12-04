import { useEffect, useState } from 'react';
import { Check, ImagePlus, Loader2, Send, Sparkles, X } from 'lucide-react';
import { adminRequest } from '../api/adminApi.js';
import LightningMascot from './LightningMascot.jsx';
import '../styles/product-upload.css';

const money = value => new Intl.NumberFormat('es-CR', { style: 'currency', currency: 'CRC', maximumFractionDigits: 0 }).format(Number(value || 0));
const COLOR_SWATCHES = ['#f4f4f5', '#7c3aed', '#dc2626', '#2563eb', '#ec4899', '#18181b', '#64748b', '#38bdf8'];
const colorNameFromFile = (_fileName, index) => `Color ${index + 1}`;
const readProductImage = file => new Promise(resolve => {
  const reader = new FileReader();
  reader.onload = () => {
    const image = new Image();
    image.onload = () => {
      const scale = Math.min(1, 1400 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/webp', 0.82));
    };
    image.onerror = () => resolve(String(reader.result));
    image.src = String(reader.result);
  };
  reader.readAsDataURL(file);
});
const initialDraft = { name: '', category: 'Audio', priceCRC: '', quantity: '', sku: '', image: '', images: [], variants: [], features: [], description: '' };

export default function ProductStudio({ product = null, onClose, onSaved, onManual }) {
  const [form, setForm] = useState(() => {
    if (!product) return initialDraft;
    const images = Array.isArray(product.gallery) ? product.gallery.map(item => item?.image || item).filter(Boolean) : product.image ? [product.image] : [];
    const variants = Array.isArray(product.variants) && product.variants.length ? product.variants.map((variant, index) => ({ name: variant.name || `Color ${index + 1}`, image: variant.image || images[index], hex: variant.hex || COLOR_SWATCHES[index % COLOR_SWATCHES.length] })) : images.map((image, index) => ({ name: `Color ${index + 1}`, image, hex: COLOR_SWATCHES[index % COLOR_SWATCHES.length] }));
    return { ...initialDraft, ...product, images, variants, features: Array.isArray(product.features) ? product.features : [] };
  });
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([{ role: 'assistant', text: 'Hola, soy la IA de Drop Zone. Vamos a crear un producto. Cual es el nombre del producto que queres agregar?' }]);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const removeOnXClick = event => {
      const button = event.target.closest('.dz-product-image-item > button');
      if (!button) return;
      const rect = button.getBoundingClientRect();
      if (event.clientX < rect.right - 20 || event.clientY > rect.top + 20) return;
      event.preventDefault();
      event.stopPropagation();
      const item = button.closest('.dz-product-image-item');
      const index = [...item.parentElement.children].indexOf(item);
      setForm(current => {
        const removed = current.images[index];
        const images = current.images.filter((_, itemIndex) => itemIndex !== index);
        const variants = (current.variants || []).filter((_, itemIndex) => itemIndex !== index);
        return { ...current, images, variants, image: current.image === removed ? (images[0] || '') : current.image };
      });
    };
    const removeOnDoubleClick = event => {
      const button = event.target.closest('.dz-product-image-item > button');
      if (!button) return;
      const item = button.closest('.dz-product-image-item');
      const index = [...item.parentElement.children].indexOf(item);
      setForm(current => {
        const removed = current.images[index];
        const images = current.images.filter((_, itemIndex) => itemIndex !== index);
        const variants = (current.variants || []).filter((_, itemIndex) => itemIndex !== index);
        return { ...current, images, variants, image: current.image === removed ? (images[0] || '') : current.image };
      });
    };
    document.addEventListener('click', removeOnXClick, true);
    document.addEventListener('dblclick', removeOnDoubleClick);
    return () => { document.removeEventListener('click', removeOnXClick, true); document.removeEventListener('dblclick', removeOnDoubleClick); };
  }, []);
  const update = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const chooseImages = event => {
    const files = [...(event.target.files || [])].filter(file => file.type.startsWith('image/') && file.size <= 2 * 1024 * 1024);
    Promise.all(files.map((file, index) => readProductImage(file).then(image => ({ image, name: colorNameFromFile(file.name, index) })))).then(selected => setForm(current => {
      const existing = Array.isArray(current.images) ? current.images : [];
      const next = selected.slice(0, Math.max(0, 8 - existing.length));
      const images = [...existing, ...next.map(item => item.image)].slice(0, 8);
      const variants = [...(current.variants || []), ...next.map((item, index) => ({ name: item.name || `Color ${existing.length + index + 1}`, image: item.image, hex: COLOR_SWATCHES[(existing.length + index) % COLOR_SWATCHES.length] }))].slice(0, 8);
      return { ...current, image: current.image || images[0] || '', images, variants };
    }));
    event.target.value = '';
  };
  const send = async event => {
    event.preventDefault();
    const text = message.trim();
    if (!text) return;
    setMessages(current => [...current, { role: 'user', text }]);
    setMessage(''); setBusy(true);
    try {
      const draft = {
        name: form.name,
        category: form.category,
        priceCRC: form.priceCRC,
        quantity: form.quantity,
        sku: form.sku,
        description: form.description,
      };
      const images = Array.isArray(form.images) ? form.images : [];
      const result = await adminRequest('/products/ai/draft', { method: 'POST', body: JSON.stringify({ message: text, draft, imageCount: images.length || (form.image ? 1 : 0) }) });
      if (result.changes && Object.keys(result.changes).length) setForm(current => ({ ...current, ...result.changes }));
      if (/caracter|informaci|descrip|detalle|producto/i.test(text)) { const featureResult = await adminRequest('/products/ai/features', { method: 'POST', body: JSON.stringify({ draft: { ...draft, ...(result.changes || {}) } }) }); if (featureResult.features?.length) setForm(current => ({ ...current, features: featureResult.features })); }
      const details = result.updatedFields?.length ? ` Actualice: ${result.updatedFields.join(', ')}.` : '';
      setMessages(current => [...current, { role: 'assistant', text: `${result.message || 'Revise el borrador.'}${details} ${result.nextQuestion || ''}`.trim() }]);
    } catch (error) { setMessages(current => [...current, { role: 'assistant', error: true, text: error.message || 'No fue posible preparar el borrador con IA.' }]); }
    finally { setBusy(false); }
  };
  const save = async () => {
    const images = form.images.length ? form.images : (form.image ? [form.image] : []);
    if (!form.name.trim() || !form.sku.trim() || !images.length || Number(form.priceCRC) < 0 || !Number.isInteger(Number(form.quantity))) { setMessages(current => [...current, { role: 'assistant', error: true, text: 'Faltan nombre, fotos, precio, SKU y existencias.' }]); return; }
    setBusy(true);
    let generatedFeatures = form.features || [];
    if (!generatedFeatures.length) {
      try {
        const featureResult = await adminRequest('/products/ai/features', { method: 'POST', body: JSON.stringify({ draft: { name: form.name, category: form.category, description: form.description, priceCRC: form.priceCRC, sku: form.sku } }) });
        generatedFeatures = featureResult.features || [];
        if (generatedFeatures.length) setForm(current => ({ ...current, features: generatedFeatures }));
      } catch { /* el producto puede guardarse aunque el proveedor de IA esté temporalmente inactivo */ }
    }
    const variants = (form.variants || []).map((variant, index) => ({ name: String(variant.name || `Color ${index + 1}`).trim(), image: variant.image || images[index], hex: variant.hex || COLOR_SWATCHES[index % COLOR_SWATCHES.length] })).filter(variant => variant.image).slice(0, 8);
    try { const saved = product?.id ? await adminRequest(`/products/${product.id}`, { method: 'PATCH', body: JSON.stringify({ name: form.name.trim(), category: form.category.trim(), priceCRC: Number(form.priceCRC), image: images[0], gallery: images, description: form.description.trim() }) }) : await adminRequest('/products/gallery', { method: 'POST', body: JSON.stringify({ ...form, image: images[0], images, priceCRC: Number(form.priceCRC), quantity: Number(form.quantity) }) }); const savedId = product?.id || saved.id; if (savedId) { await adminRequest(`/products/${savedId}/variants`, { method: 'PATCH', body: JSON.stringify({ variants }) }); await adminRequest(`/products/${savedId}/features`, { method: 'PATCH', body: JSON.stringify({ features: generatedFeatures }) }); } onSaved?.(product ? 'Producto actualizado con su galeria, colores, descripcion y caracteristicas.' : 'Producto guardado con informacion completa en el catalogo publico.'); }
    catch (error) { setMessages(current => [...current, { role: 'assistant', error: true, text: error.message }]); }
    finally { setBusy(false); }
  };
  const fields = [['name', 'Nombre del producto', 'text'], ['category', 'Categoría', 'text'], ['priceCRC', 'Precio CRC', 'number'], ['quantity', 'Existencias', 'number'], ['sku', 'SKU', 'text'], ['image', 'Foto URL persistente', 'url'], ['description', 'Descripción comercial', 'text']];
  return <div className="dz-modal-backdrop dz-product-studio-backdrop"><section className="dz-product-studio" aria-labelledby="product-studio-title">
    <header><div><span className="dz-studio-eyebrow"><Sparkles size={14}/> DROP ZONE AI PRODUCT STUDIO</span><h2 id="product-studio-title">Crear producto con IA</h2><p>Conversa con la IA o completá los campos: ambos actualizan la misma vista previa.</p></div><button className="dz-icon-close" onClick={onClose} aria-label="Cerrar"><X size={19}/></button></header>
    <div className="dz-product-studio-grid"><section className="dz-product-chat"><div className="dz-product-chat-messages">{messages.map((item, index) => <div key={index} className={`dz-product-message ${item.role}${item.error ? ' error' : ''}`}>{item.role === 'assistant' && <LightningMascot size="tiny"/>}<p>{item.text}</p></div>)}</div><form onSubmit={send} className="dz-product-compose"><textarea value={message} onChange={event => setMessage(event.target.value)} placeholder="Ej.: Control DualSense PS5, Gaming, ₡35.000, SKU DZ-PS5-DUALSENSE, 20 unidades..."/><button disabled={busy || !message.trim()} aria-label="Enviar">{busy ? <Loader2 className="spin" size={17}/> : <Send size={17}/>}</button></form></section>
      <section className="dz-product-preview"><div className="dz-product-preview-head"><b>Vista previa pública</b><span>{form.images.length || (form.image ? 1 : 0)} imágenes · {form.variants?.length || 0} colores</span></div><article className="dz-product-card-preview"><div className="dz-product-image-preview">{form.image ? <img src={form.image} alt={form.name || 'Producto'}/> : <ImagePlus size={32}/>}</div><small>{form.category.toUpperCase()}</small><h3>{form.name || 'Nombre del producto'}</h3><strong>{form.priceCRC ? money(form.priceCRC) : '₡0'}</strong><span className="dz-product-arrow">→</span></article><div className="dz-product-fields">{fields.map(([key, label, type]) => <label key={key}>{label}<input type={type} value={form[key]} onChange={event => update(key, event.target.value)} min={type === 'number' ? 0 : undefined}/></label>)}<label className="dz-product-file-label">Elegir fotos desde archivos<input type="file" multiple accept="image/png,image/jpeg,image/webp" onChange={chooseImages}/><span><ImagePlus size={15}/> Seleccionar imágenes</span></label>{form.images.length > 0 && <div className="dz-product-image-list">{form.images.map((image, index) => { const variant = form.variants?.[index] || {}; return <div className="dz-product-image-item" key={`${image.slice(0, 32)}-${index}`}><button type="button" onClick={() => update('image', image)} className={form.image === image ? 'active' : ''}><img src={image} alt={`Imagen ${index + 1}`}/><small>{index + 1}</small></button><input aria-label={`Nombre del color ${index + 1}`} value={variant.name || `Color ${index + 1}`} onChange={event => setForm(current => ({ ...current, variants: (current.variants || []).map((item, itemIndex) => itemIndex === index ? { ...item, name: event.target.value } : item) }))}/><span className="dz-color-swatch" style={{ backgroundColor: variant.hex || COLOR_SWATCHES[index % COLOR_SWATCHES.length] }}/></div>; })}</div>}<p className="dz-product-variant-help">Estos nombres se mostrarán como botones de color en la tienda y viajarán en la consulta de WhatsApp.</p></div></section></div>
    <footer><button type="button" className="dz-secondary-btn" onClick={onManual}>Formulario manual</button><span/><button type="button" className="dz-primary-btn" onClick={save} disabled={busy}><Check size={15}/> {product ? 'Guardar cambios' : 'Guardar y publicar'}</button></footer>
  </section></div>;
}
