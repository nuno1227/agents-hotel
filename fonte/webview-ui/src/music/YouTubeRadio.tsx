import { useState } from 'react';

function embedLink(input: string) {
  try {
    const u = new URL(input.trim());
    if (!['https:', 'http:'].includes(u.protocol)) return null;
    const short = u.hostname === 'youtu.be';
    if (!short && !['youtube.com','www.youtube.com','music.youtube.com','m.youtube.com'].includes(u.hostname)) return null;
    const video = short ? u.pathname.slice(1) : u.pathname === '/watch' ? u.searchParams.get('v') : u.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)$/)?.[1];
    const list = u.searchParams.get('list');
    const playlist = list && /^[\w-]{2,128}$/.test(list) ? list : null;
    const id = video && /^[\w-]{11}$/.test(video) ? video : null;
    if (!id && !(playlist && u.pathname === '/playlist')) return null;
    return `https://www.youtube-nocookie.com/embed/${id ?? 'videoseries'}?playsinline=1${playlist ? `&list=${playlist}` : ''}`;
  } catch { return null; }
}

export function YouTubeRadio({ close }: { close: () => void }) {
  const [input, setInput] = useState('');
  const [src, setSrc] = useState('');
  const [error, setError] = useState(false);
  return <section className="pixel-panel pointer-events-auto p-8 flex flex-col gap-6" style={{width:'min(360px, 90vw)'}}>
    <div className="flex justify-between items-center"><strong>Rádio do Lobby · YouTube</strong>
      <button onClick={close} aria-label="Fechar YouTube">✕</button></div>
    <form className="flex gap-4" onSubmit={e=>{
      e.preventDefault();
      const url = embedLink(input);
      setError(!url);
      if (url) setSrc(url);
    }}>
      <input className="min-w-0 flex-1 bg-bg-dark text-text" aria-label="Link do YouTube" placeholder="Link da música ou playlist" value={input} onChange={e=>setInput(e.target.value)} />
      <button type="submit">Carregar</button>
    </form>
    {error && <span role="alert">Cole um link de vídeo ou playlist do YouTube.</span>}
    {src && <iframe title="Player do YouTube" src={src} referrerPolicy="origin" allow="encrypted-media; fullscreen" style={{width:'100%',height:200,border:0}} />}
  </section>;
}
