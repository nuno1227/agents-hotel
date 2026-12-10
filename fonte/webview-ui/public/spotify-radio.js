(() => {
  const el = id => document.getElementById(id);
  const msg = text => { el('msg').textContent = text; };
  const params = new URLSearchParams(location.search);
  const store = sessionStorage;
  const redirect = location.origin + '/spotify.html';
  el('redirectUri').value = redirect;
  const encode = bytes => btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
  const random = () => encode(crypto.getRandomValues(new Uint8Array(48)));
  let access, refresh, expires, player, device, pending;
  const embedded=location.hash==='#hotel' && window.parent!==window;
  const auth=embedded ? new URLSearchParams(parent.location.hash.slice(1)).get('ga') : '';
  async function host(path,body={}) {
    const r=await fetch('/spotify/'+path,{method:'POST',headers:{Authorization:'Bearer '+auth,'Content-Type':'application/json'},body:JSON.stringify(body)});
    if(!r.ok)throw Error(({403:'Sessão local não reconhecida. Reabra o painel Agents Hotel pela IDE.',410:'O prazo de 5 minutos terminou. Clique em Conectar para gerar outro link.',400:'O hotel recusou os dados de login. Confira se colou o Client ID completo.'})[r.status] || `O serviço local do hotel não iniciou o login (HTTP ${r.status}).`);
    return r.json();
  }
  el('query').value = params.get('q') || store.getItem('radioQuery') || '';
  el('client').value = store.getItem('radioClient') || '';
  el('setup').onsubmit = async e => {
    e.preventDefault();
    const verifier = random(), state = random(), client = el('client').value.trim();
    store.setItem('radioVerifier',verifier); store.setItem('radioState',state);
    store.setItem('radioQuery',el('query').value); store.setItem('radioClient',client);
    const challenge = encode(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
    if(embedded){
      const button=el('setup').querySelector('button');button.disabled=true;
      try{
        const login=await host('login',{client,challenge,state});
        const url=new URL(login.url);
        if(url.origin!=='https://accounts.spotify.com'||url.pathname!=='/authorize')throw Error('O hotel não recebeu um link válido do Spotify.');
        const manual=el('manual');manual.hidden=false;el('loginUrl').value=url.href;
        msg(login.opened?'Autorize no navegador. Se a aba não abriu, use o link abaixo.':'Copie o link abaixo e abra no navegador para autorizar.');
        for(;;){
          await new Promise(done=>setTimeout(done,1100));
          const result=await host('result');
          if(result.error)throw Error('Login cancelado. Você pode tentar de novo.');
          if(result.code){
            await exchange({grant_type:'authorization_code',code:result.code,code_verifier:verifier,redirect_uri:redirect});
            launch(); break;
          }
        }
      }catch(err){msg(err.message);}finally{button.disabled=false;el('manual').hidden=true;el('loginUrl').value='';}
      return;
    }
    location.assign('https://accounts.spotify.com/authorize?' + new URLSearchParams({
      client_id:client, response_type:'code', redirect_uri:redirect, state,
      code_challenge_method:'S256',code_challenge:challenge,
      scope:'streaming user-read-email user-read-private user-modify-playback-state'
    }));
  };
  async function exchange(body) {
    const r = await fetch('https://accounts.spotify.com/api/token',{method:'POST',body:new URLSearchParams({...body,client_id:store.getItem('radioClient')})});
    if (!r.ok) throw Error('Conexão expirada ou configuração inválida. Conecte novamente.');
    const t = await r.json(); access=t.access_token; refresh=t.refresh_token || refresh; expires=Date.now()+t.expires_in*1000;
    if(embedded)store.setItem('hotelSpotify',JSON.stringify({access,refresh,expires}));
    return access;
  }
  async function token() {
    if (Date.now()<expires-60000) return access;
    return pending ||= exchange({grant_type:'refresh_token',refresh_token:refresh}).finally(()=>{pending=null;});
  }
  async function api(path,options={}) {
    const r=await fetch('https://api.spotify.com/v1/'+path,{...options,headers:{Authorization:'Bearer '+await token(),'Content-Type':'application/json'}});
    if (!r.ok) throw Error(`Spotify (${r.status}): ${r.status===403?'confira Premium e usuários autorizados no Dashboard.':r.status===429?'aguarde antes de tentar novamente.':'tente reconectar o player.'}`);
    return r;
  }
  async function search() {
    el('rows').replaceChildren(); msg('Buscando…');
    const data=await (await api('search?'+new URLSearchParams({type:'track',limit:'5',q:el('query').value.trim()}))).json();
    const tracks=data.tracks.items.filter(Boolean);
    for (const t of tracks) {
      const b=document.createElement('button');
      b.textContent=t.name+' — '+t.artists.map(a=>a.name).join(', ');
      b.onclick=async()=>{try{
        if (!device) throw Error('Player ainda não conectado.');
        if(player && !remote) await player.activateElement();
        await playTrack(tracks,tracks.indexOf(t));
        el('rows').replaceChildren();notify('selected');
        msg('Tocando: '+b.textContent);paused=false;
      }catch(e){msg(e.message);}};
      el('rows').append(b);
    }
    msg(el('rows').childElementCount?'Escolha uma faixa.':'Nenhuma faixa encontrada.');
  }
  el('search').onsubmit=e=>{e.preventDefault();search().catch(e=>msg(e.message));};
  let remote=false,paused=false;
  let queue=[],index=0,current=null;
  function notify(event){if(embedded)parent.postMessage({hotelEvent:event,name:current?.name,artist:current?.artists.map(a=>a.name).join(', '),playing:!paused},location.origin);}
  async function playTrack(list,i){
    await api('me/player/play?device_id='+encodeURIComponent(device),{method:'PUT',body:JSON.stringify({uris:[list[i].uri]})});
    queue=list;index=i;current=list[i];paused=false;
  }
  window.addEventListener('message',async e=>{
    if(!embedded||e.source!==parent||e.origin!==location.origin||!current)return;
    try{
      switch(e.data?.hotelControl){
        case 'toggle':
          if(remote){await api('me/player/'+(paused?'play':'pause')+'?device_id='+encodeURIComponent(device),{method:'PUT'});paused=!paused;}
          else {await player.togglePlay();const s=await player.getCurrentState();if(s)paused=s.paused;}
          break;
        case 'next':await playTrack(queue,(index+1)%queue.length);break;
        case 'volume':{
          const v=e.data.value;if(!Number.isFinite(v)||v<0||v>1)return;
          if(remote)await api('me/player/volume?device_id='+encodeURIComponent(device)+'&volume_percent='+Math.round(v*100),{method:'PUT'});
          else await player.setVolume(v);return;
        }
        default:return;
      }
      notify('state');
    }catch(err){msg(err.message);notify('error');}
  });
  window.addEventListener('pagehide',()=>notify('clear'));
  el('pause').onclick=async()=>{try{if(remote){await api('me/player/'+(paused?'play':'pause')+'?device_id='+encodeURIComponent(device),{method:'PUT'});paused=!paused;msg(paused?'Pausada.':'Tocando.');}else await player?.togglePlay();}catch(e){msg(e.message);}};
  el('devices').onclick=async()=>{try{
    const {devices}=await (await api('me/player/devices')).json();el('outputs').replaceChildren();
    for(const d of devices.filter(d=>d.id&&!d.is_restricted)){const b=document.createElement('button');b.textContent=d.name;b.onclick=()=>{device=d.id;remote=true;el('outputs').replaceChildren();msg('Saída: '+d.name);};el('outputs').append(b);}
    if(!el('outputs').childElementCount)msg('Abra o Spotify em um dispositivo e tente novamente.');
  }catch(e){msg(e.message);}};
  el('exit').onclick=()=>{player?.disconnect();store.removeItem('hotelSpotify');location.reload();};
  async function start() {
    if(location.hash==='#concluido'){el('setup').hidden=true;msg('Volte ao Agents Hotel. Pode fechar esta aba.');return;}
    if(embedded){
      const saved=JSON.parse(store.getItem('hotelSpotify')||'null');
      if(saved){({access,refresh,expires}=saved);launch();}
      return;
    }
    history.replaceState(null,'',redirect);
    if (params.has('error')) throw Error('Autorização não concluída. Tente novamente.');
    if (!params.has('code')) return;
    const state=store.getItem('radioState'), verifier=store.getItem('radioVerifier');
    store.removeItem('radioState');store.removeItem('radioVerifier');
    if (!state || !verifier || params.get('state')!==state) throw Error('Login inválido. Conecte novamente.');
    await exchange({grant_type:'authorization_code',code:params.get('code'),code_verifier:verifier,redirect_uri:redirect});
    launch();
  }
  function launch(){
    el('setup').hidden=true;el('radio').hidden=false;msg('Conectando o player…');
    window.onSpotifyWebPlaybackSDKReady=()=>{
      player=new Spotify.Player({name:'Agents Hotel',getOAuthToken:cb=>token().then(cb).catch(e=>msg(e.message)),volume:0.65});
      for(const event of ['initialization_error','authentication_error','account_error','playback_error']) player.addListener(event,({message})=>msg(event==='initialization_error'?'A IDE não oferece áudio protegido. Escolha uma saída Spotify abaixo.':message));
      player.addListener('not_ready',()=>{device=null;msg('Player desconectado.');});
      player.addListener('ready',({device_id})=>{device=device_id;msg('Player pronto.');if(el('query').value)search().catch(e=>msg(e.message));});
      player.addListener('player_state_changed',s=>{if(s&&!remote){msg(`${s.paused?'Pausada':'Tocando'}: ${s.track_window.current_track.name}`);if(current){paused=s.paused;current=s.track_window.current_track;notify('state');}}});
      player.connect().then(ok=>{if(!ok)msg('Player indisponível. Abra no Edge ou Chrome com conteúdo protegido ativado.');}).catch(e=>msg(e.message));
    };
    const script=document.createElement('script');script.src='https://sdk.scdn.co/spotify-player.js';script.onerror=()=>msg('Não foi possível carregar o player Spotify.');document.head.append(script);
  }
  start().catch(e=>msg(e.message));
})();
