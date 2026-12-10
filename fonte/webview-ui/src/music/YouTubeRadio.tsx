import { useEffect, useRef, useState } from 'react';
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
  const [watch, setWatch] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<{id:string; title:string; preview:string}[]>([]);
  const audio = useRef<HTMLAudioElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const blob = useRef('');
  const [title,setTitle] = useState('');
  useEffect(() => () => { if (blob.current) URL.revokeObjectURL(blob.current); }, []);
  function play(url:string, label:string, id:string) {
    if (blob.current) URL.revokeObjectURL(blob.current);
    blob.current = url.startsWith('blob:') ? url : '';
    setSrc(''); setMessage(''); setSelected(id); setTitle(label);
    const player = audio.current!;
    player.src = url;
    void player.play().catch(() => {
      if (player.src === url) setMessage('Não foi possível iniciar. Use ▶ ou escolha outra faixa.');
    });
  }
  const [selected, setSelected] = useState('');
  return <section className="pixel-panel pointer-events-auto lobby-radio" aria-label="Rádio do Lobby">
    <div className="flex justify-between items-center"><strong><small>ÁUDIO · PRÉVIAS DEEZER</small>Rádio do Lobby</strong>
      <button onClick={close} aria-label="Fechar rádio">✕</button></div>
    <form className="flex gap-4" onSubmit={async e=>{
      e.preventDefault();
      if (busy) return;
      setResults([]);
      setMessage('');
      const url = embedLink(input);
      if (url) { audio.current?.pause(); setTitle(''); setSelected(''); setWatch(input.trim()); setSrc(url); return; }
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
        if (!rows.length) setMessage('Nenhuma prévia disponível. Tente incluir o artista.');
      } catch {
        setMessage('Busca indisponível. Tente novamente ou abra um arquivo do PC.');
      } finally { setBusy(false); }
    }}>
      <input disabled={busy} className="min-w-0 flex-1 bg-bg-dark text-text" aria-label="Nome da música ou link do YouTube" placeholder="Nome da música ou link" value={input} onChange={e=>{setInput(e.target.value); setResults([]); setMessage('');}} />
      <button disabled={busy} type="submit">{busy ? 'Buscando…' : embedLink(input) ? 'Carregar' : 'Buscar'}</button>
    </form>
    <input type="file" ref={fileInput} hidden accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac" onChange={e=>{
      const file=e.target.files?.[0];
      if (file) play(URL.createObjectURL(file),file.name,'local');
      e.target.value='';
    }} />
    <button onClick={()=>fileInput.current?.click()}>♫ Abrir música inteira do PC</button>
    {message && <span role="status">{message}</span>}
    {results.length > 0 && <><small>{results.length} {results.length === 1 ? 'RESULTADO' : 'RESULTADOS'} · ESCOLHA UMA FAIXA</small><ul aria-label="Resultados da busca">{results.map((row,i)=><li key={row.id}><button aria-pressed={selected === row.id} onClick={()=>{
      play(row.preview,`Prévia · ${row.title}`,row.id);
    }}><b aria-hidden="true">{selected === row.id ? '▶' : `0${i+1}`}</b><span>{row.title}</span></button></li>)}</ul></>}
    {title && <span>{title}</span>}
    <audio ref={audio} controls hidden={!title} style={{width:'100%'}} onError={()=>setMessage('Áudio indisponível. Tente outra faixa ou arquivo.')} />
    {src && <><a href={watch} target="_blank" rel="noopener noreferrer">Abrir no YouTube se o vídeo não tocar ↗</a><iframe title="Player do YouTube" src={src} referrerPolicy="origin" allow="encrypted-media; fullscreen" /></>}
  </section>;
}
