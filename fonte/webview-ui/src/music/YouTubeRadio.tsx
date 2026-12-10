import { useState } from 'react';
import './youtube-radio.css';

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
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<{id:string; title:string}[]>([]);
  const [selected, setSelected] = useState('');
  return <section className="pixel-panel pointer-events-auto lobby-radio" aria-label="Rádio do Lobby">
    <div className="flex justify-between items-center"><strong><small>YOUTUBE</small>Rádio do Lobby</strong>
      <button onClick={close} aria-label="Fechar YouTube">✕</button></div>
    <form className="flex gap-4" onSubmit={async e=>{
      e.preventDefault();
      if (busy) return;
      setResults([]);
      setMessage('');
      const url = embedLink(input);
      if (url) { setSelected(''); setSrc(url); return; }
      const query = input.trim();
      if (!query || /^(?:\w+:\/\/|www\.)/i.test(query) || query.length > 200) {
        setMessage('Digite o nome da música ou cole um link válido do YouTube.');
        return;
      }
      setBusy(true);
      try {
        const token = new URLSearchParams(location.hash.slice(1)).get('ga');
        const response = await fetch(`/musicas?q=${encodeURIComponent(query)}`, {headers: token ? {Authorization:`Bearer ${token}`} : {}});
        if (!response.ok) throw Error();
        const rows = await response.json();
        setResults(rows);
        if (!rows.length) setMessage('Nenhum vídeo encontrado. Tente incluir o artista.');
      } catch {
        setMessage('Busca indisponível. Tente novamente ou cole um link do YouTube.');
      } finally { setBusy(false); }
    }}>
      <input disabled={busy} className="min-w-0 flex-1 bg-bg-dark text-text" aria-label="Nome da música ou link do YouTube" placeholder="Nome da música ou link" value={input} onChange={e=>{setInput(e.target.value); setResults([]); setMessage('');}} />
      <button disabled={busy} type="submit">{busy ? 'Buscando…' : embedLink(input) ? 'Carregar' : 'Buscar'}</button>
    </form>
    {message && <span role="status">{message}</span>}
    {results.length > 0 && <><small>{results.length} {results.length === 1 ? 'RESULTADO' : 'RESULTADOS'} · ESCOLHA UMA FAIXA</small><ul aria-label="Resultados da busca">{results.map((row,i)=><li key={row.id}><button aria-pressed={selected === row.id} onClick={()=>{
      const link = embedLink(`https://youtu.be/${row.id}`);
      if (link) {setSrc(link); setSelected(row.id);}
    }}><b aria-hidden="true">{selected === row.id ? '▶' : `0${i+1}`}</b><span>{row.title}</span></button></li>)}</ul></>}
    {src && <iframe title="Player do YouTube" src={src} referrerPolicy="origin" allow="encrypted-media; fullscreen" />}
  </section>;
}
