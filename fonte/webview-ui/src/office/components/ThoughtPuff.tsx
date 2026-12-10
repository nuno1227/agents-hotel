import { memo } from 'react';

// Seven-pixel stamps: ink, ochre and coral on a cream porcelain cloud.
const stamps = {
  Pensando: ['.......','.......','.....ii','..ii.ii','i.ii...','i......','.......'],
  Editando: ['.....rr','....irr','...iai.','..iai..','.iai...','.ai....','ii.....'],
  Lendo: ['.......','iii.iii','iaiii ai'.replace(' ',''),'iaaiaai','iaaiaai','iiiiiii','...i...'],
  Buscando: ['.iii...','ia..i..','i...i..','i...i..','.iiii..','.....ii','......i'],
  Executando: ['iiiiiii','irrrrri','ii....i','i.i...i','ii..aai','i.....i','iiiiiii'],
  Trabalhando: ['..ii...','.iaai..','..ii...','.iiii..','iaaaai.','iiiiii.','.......'],
};
const colors = { i:'#554352', a:'#d99c52', r:'#c47479' };

export const ThoughtPuff = memo(function ThoughtPuff({ label, unit }: {label:keyof typeof stamps; unit:number}) {
  return <svg role="img" aria-label={label} width={20*unit} height={18*unit} viewBox="0 0 20 18" shapeRendering="crispEdges">
    <title>{label}</title>
    <path fill="#514354" d="M6 0h5v1h4v1h2v2h2v2h1v4h-2v2h-3v1H6v-1H3v-1H1V9H0V5h2V3h3V1h1zM4 13h4v3H4zM1 16h2v2H1z"/>
    <path fill="#dac6bb" d="M6 2h6v1h4v2h2v2h1v2h-2v2h-3v1H7v-1H4v-1H2V6h1V4h3zM5 14h2v1H5z"/>
    <path fill="#fff4d9" d="M7 1h3v1h4v1h2v2h2v3h-2v2h-3v1H7v-1H4V9H2V6h1V4h3V2h1z"/>
    {stamps[label].flatMap((row,y)=>Array.from(row,(c,x)=>c==='.'?null:
      <rect key={y*7+x} x={6+x} y={3+y} width="1" height="1" fill={colors[c as keyof typeof colors]}/>))}
  </svg>;
});
