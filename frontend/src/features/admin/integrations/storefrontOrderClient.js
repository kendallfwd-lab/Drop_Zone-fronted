const adminApiBase=String(import.meta.env.VITE_ADMIN_API_URL||'').replace(/\/$/,'');

/** Use from the existing checkout submit handler after the customer explicitly accepts privacy and terms. */
export async function createDropZoneOrder({customerName,customerEmail,phone,items,privacyAccepted,termsAccepted,marketingAccepted=false}){
  const response=await fetch(`${adminApiBase}/api/store/orders`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({customerName,customerEmail,phone,items,privacyAccepted,termsAccepted,marketingAccepted,idempotencyKey:crypto.randomUUID()})});
  const result=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(result.message||'No se pudo registrar el pedido.');
  return result;
}
