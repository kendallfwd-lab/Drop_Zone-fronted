export async function adminRequest(path, options = {}) {
  const base = String(import.meta.env.VITE_ADMIN_API_URL || '').replace(/\/$/, '');
  const response = await fetch(`${base}/api/admin${path}`, { credentials: 'include', ...options, headers: { 'Content-Type': 'application/json', ...options.headers } });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.message || `Error ${response.status}`);
  return body;
}
export const listOrders = () => adminRequest('/orders');
export const listProducts = () => adminRequest('/products');
export const listInventory = () => adminRequest('/inventory');
export const listCustomers = () => adminRequest('/customers');
export const listInvoices = () => adminRequest('/invoices');
export const prepareInvoiceWhatsApp = (invoiceId, format = 'message') => adminRequest(`/invoices/${encodeURIComponent(invoiceId)}/whatsapp/prepare`, { method: 'POST', body: JSON.stringify({ format }) });
export const listInvoiceWhatsAppHistory = invoiceId => adminRequest(`/invoices/${encodeURIComponent(invoiceId)}/whatsapp/history`);
export const listPromotions = () => adminRequest('/promotions');
export const listUsers = () => adminRequest('/users');
export const listAudit = () => adminRequest('/audit-logs');

export const listDataRightsRequests = () => adminRequest('/data-rights-requests');
