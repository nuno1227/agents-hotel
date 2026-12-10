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
  const [station,setStation] = useState(true);
  const [src, setSrc] = useState('');
  const [watch, setWatch] = useState('');
  const [message, setMessage] = useState('');
  const audio = useRef<HTMLAudioElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const blob = useRef('');
  const [title,setTitle] = useState('');
  useEffect(() => () => { if (blob.current) URL.revokeObjectURL(blob.current); }, []);
  function play(url:string, label:string) {
    if (blob.current) URL.revokeObjectURL(blob.current);
    blob.current = url.startsWith('blob:') ? url : '';
    setSrc(''); setMessage(''); setTitle(label);
    const player = audio.current!;
    player.src = url;
    void player.play().catch(() => {
      if (player.src === url) setMessage('Não foi possível iniciar. Use ▶ ou escolha outra faixa.');
    });
  }
  return <section className="pixel-panel pointer-events-auto lobby-radio" aria-label="Rádio do Lobby">
    <div className="flex justify-between items-center"><strong><small>SPOTIFY PREMIUM · FAIXAS COMPLETAS</small>Rádio do Lobby</strong>
      <button onClick={close} aria-label="Fechar rádio">✕</button></div>
    <div className="flex gap-4"><button aria-pressed={station} onClick={()=>{audio.current?.pause();setSrc('');setStation(true);}}>♫ Spotify</button><button aria-pressed={!station} onClick={()=>setStation(false)}>Arquivo / YouTube</button></div>
    {station ? <iframe title="Estação Spotify" src="/spotify.html#hotel" allow="autoplay; encrypted-media" style={{height:'min(430px,65dvh)',aspectRatio:'auto'}}/> : <><form className="flex gap-4" onSubmit={async e=>{
      e.preventDefault();
      setMessage('');
      const url = embedLink(input);
      if (url) { audio.current?.pause(); setTitle(''); setWatch(input.trim()); setSrc(url); return; }
      setMessage('Cole um link do YouTube ou abra um arquivo de áudio.'); return;
    }}>
      <input className="min-w-0 flex-1 bg-bg-dark text-text" aria-label="Link do YouTube" placeholder="Link do YouTube" value={input} onChange={e=>{setInput(e.target.value); setMessage('');}} />
      <button type="submit">Carregar</button>
    </form>
    <input type="file" ref={fileInput} hidden accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac" onChange={e=>{
      const file=e.target.files?.[0];
      if (file) play(URL.createObjectURL(file),file.name);
      e.target.value='';
    }} />
    <button onClick={()=>fileInput.current?.click()}>♫ Abrir música inteira do PC</button>
    {message && <span role="status">{message}</span>}
    {title && <span>{title}</span>}
    <audio ref={audio} controls hidden={!title} style={{width:'100%'}} onError={()=>setMessage('Áudio indisponível. Tente outra faixa ou arquivo.')} />
    {src && <><a href={watch} target="_blank" rel="noopener noreferrer">Abrir no YouTube se o vídeo não tocar ↗</a><iframe title="Player do YouTube" src={src} referrerPolicy="origin" allow="encrypted-media; fullscreen" /></>}
    </>}</section>;
}
