import { useEffect, useState } from 'preact/hooks';
import { canShareImage, renderShareImage, shareImage, type ShareCard } from '../share-image';
import { T } from '../strings';

type Prepared = { blob: Blob; url: string; canShare: boolean };

/**
 * Immagine da condividere (D-076): si prepara appena si aprono i risultati, così al tocco il pannello di
 * condivisione del telefono si apre subito (i browser lo permettono solo subito dopo un tocco). Mostra
 * un'anteprima; se il browser non sa condividere file, il pulsante scarica l'immagine.
 * Il componente va montato con `key` uguale alla partita: l'immagine si prepara una volta sola.
 */
export function ShareImage({ card, text }: { card: ShareCard; text: string }) {
  const [image, setImage] = useState<Prepared | null>(null);
  const [failed, setFailed] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let alive = true;
    let url: string | null = null;
    renderShareImage(card).then(
      (blob) => {
        if (!alive) return;
        url = URL.createObjectURL(blob);
        setImage({ blob, url, canShare: canShareImage(blob, card.fileName) });
      },
      () => alive && setFailed(true),
    );
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, []);

  async function share() {
    if (!image) return;
    setMessage('');
    const outcome = await shareImage(image.blob, card.fileName, text);
    setMessage(outcome === 'downloaded' ? T.imageDownloaded : outcome === 'retry' ? T.imageRetry : '');
  }

  if (failed) return <p className="small muted">{T.imageUnavailable}</p>;
  return (
    <div className="share-image">
      {image ? (
        <img className="share-preview" src={image.url} alt={T.imagePreview} width={135} height={169} />
      ) : (
        <span className="share-preview is-loading" aria-hidden="true" />
      )}
      <div className="share-image-actions">
        <button type="button" className="btn btn-primary" onClick={share} disabled={!image}>
          {!image ? T.imagePreparing : image.canShare ? T.shareImage : T.downloadImage}
        </button>
        <span className="small" role="status">
          {message}
        </span>
      </div>
    </div>
  );
}
