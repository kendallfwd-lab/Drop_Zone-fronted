import '../styles/assistant-chat.css';

// Mascota oficial de la IA. Se mantiene como componente reutilizable para
// conservar los tamaños existentes en el chat y evitar duplicar la ruta.
export default function LightningMascot({ size = 'medium' }) {
  return (
    <span className={`dz-mascot dz-mascot-${size}`} role="img" aria-label="Rayo, mascota oficial de la IA de Drop Zone CR">
      <img src="/images/drop-zone-ai-mascot.png" alt="" draggable="false" />
    </span>
  );
}
