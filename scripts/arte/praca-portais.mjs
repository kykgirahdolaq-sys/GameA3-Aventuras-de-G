// Reconstrói as clareiras a partir dos JPGs do jogador. Execute na raiz do projeto.
import sharp from 'sharp';
import { utils, applyPaletteSync } from 'image-q';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const arte = 'public/assets/arte/';
const fontes = 'docs/arte/referencias/praca-portais/alvo/';
const provas = 'docs/arte/antes-depois/praca-portais/';
const caixa = { x: 32*32, y: 0, largura: 33*32, altura: 12*32 };
const dados = [
  // Limites da moldura nos JPGs (esquerda, topo, direita e base); centro da espiral.
  {nome:'grakkar', ordem:1, gid:150, tile:61, linha:10, arco:[356,103,862,783], olho:[616,475]},
  {nome:'varkhaz', ordem:2, gid:162, tile:38, linha:9, arco:[410,114,760,601], olho:[579,402]},
  {nome:'velak', ordem:3, gid:174, tile:50, linha:8, arco:[405,153,720,571], olho:[567,399]}
];
const mapaPath='public/assets/maps/cidade.json';
const mapa=JSON.parse(readFileSync(mapaPath));
const camada=nome=>mapa.layers.find(l=>l.name===nome);
const atlas=await sharp('public/assets/tiles/adriel.png').ensureAlpha().raw().toBuffer();
const paleta=new utils.Palette();
for(const hex of readFileSync('public/assets/paleta.hex','utf8').trim().split(/\s+/)){
  const [r,g,b]=Buffer.from(hex.slice(1),'hex');
  paleta.add(utils.Point.createByRGBA(r,g,b,255));
}
const raw=(width,height)=>({width,height,channels:4});
const salvar=(pixels,w,h,path)=>sharp(pixels,{raw:raw(w,h)}).png({palette:true,colours:256,dither:0}).toFile(path);
const fundo=Buffer.alloc(caixa.largura*caixa.altura*4);
const frente=Buffer.alloc(fundo.length), copas=Buffer.alloc(fundo.length);
const cenaCompleta=Buffer.alloc(fundo.length);
const cenas=[];
const recortes=[];
const indice=(x,y)=>y*mapa.width+x;
const noMapa=(x,y)=>x>=0&&y>=0&&x<mapa.width&&y<mapa.height;
mkdirSync(provas,{recursive:true});
// Remove as posições antigas; o tileset e os 12 quadrantes de cada arco são preservados.
for(let y=0;y<12;y++)for(let x=32;x<65;x++){
  camada('vila').data[indice(x,y)]=0;
  camada('objetos').data[indice(x,y)]=5;
}
// Caminho transversal com a pedra real da referência de Varkhaz, incluindo a chegada à escada.
const lajes=await sharp(fontes+'alvo-varkhaz.jpg').extract({left:340,top:749,width:530,height:106}).resize(148,30).ensureAlpha().raw().toBuffer();
for(let y=320;y<384;y++)for(let x=170;x<982;x++){
  const curva=345+Math.round(4*Math.sin(x/85));
  if(Math.abs(y-curva)>17 && !(x>540&&x<625&&y>=curva))continue;
  const p=4*((y%30)*148+(x%148)),i=4*(y*caixa.largura+x);
  lajes.copy(fundo,i,p,p+4);
  camada('objetos').data[indice(32+(x>>5),y>>5)]=0;
}
// Frequência e fase das bordas fortes do JPG em cada eixo.
function medirGrade(pixels,vertical){
  const tamanho=vertical?896:1200,perfil=new Float64Array(tamanho);
  for(let y=1;y<896;y+=vertical?1:4)for(let x=1;x<1200;x+=vertical?4:1){
    const k=3*(y*1200+x),anterior=k-(vertical?3600:3);
    perfil[vertical?y:x]+=Math.abs(pixels[k+1]-pixels[anterior+1]);
  }
  let melhor=-1, passo=1, deslocamento=0;
  for(let periodo=3;periodo<=6;periodo+=.005){
    const omega=2*Math.PI/periodo;
    let re=0,im=0;
    for(let k=1;k<tamanho;k++){re+=perfil[k]*Math.cos(omega*k);im+=perfil[k]*Math.sin(omega*k);}
    if(re*re+im*im>melhor){melhor=re*re+im*im;passo=periodo;deslocamento=Math.atan2(im,re)/omega;}
  }
  return {passo,deslocamento};
}
function reduzirModa(pixels,w,h){
  const gradeX=medirGrade(pixels,false), gradeY=medirGrade(pixels,true);
  const bloco=(centro,g,limite)=>{
    const inicio=g.deslocamento+Math.floor((centro-g.deslocamento)/g.passo)*g.passo;
    return [Math.max(0,Math.round(inicio)),Math.min(limite,Math.round(inicio+g.passo))];
  };
  console.log('Grade do JPG',gradeX,gradeY);
  const saida=Buffer.alloc(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const votos=new Map();let melhor=0,valor=0;
    const [esq,dir]=bloco((x+.5)*1200/w,gradeX,1200),[topo,base]=bloco((y+.5)*896/h,gradeY,896);
    for(let j=topo;j<base;j++)for(let k=esq;k<dir;k++){
      const i=3*(j*1200+k), cor=(pixels[i]>>3)*1024+(pixels[i+1]>>3)*32+(pixels[i+2]>>3);
      const n=(votos.get(cor)??0)+1;votos.set(cor,n);
      if(n>melhor){melhor=n;valor=i;}
    }
    pixels.copy(saida,4*(y*w+x),valor,valor+3);saida[4*(y*w+x)+3]=255;
  }
  return Buffer.from(applyPaletteSync(utils.PointContainer.fromUint8Array(saida,w,h),paleta,{imageQuantization:'nearest'}).toUint8Array());
}
function pixelArco(gid,x,y){
  const id=gid-74+(y>>5)*3+(x>>5);
  return 4*((Math.floor(id/16)*32+y%32)*512+(id%16)*32+x%32);
}
for(const p of dados){
  const [l,t,r,b]=p.arco, w=Math.round(1200*96/(r-l)),h=Math.round(896*128/(b-t));
  const ax=Math.round(l*w/1200),ay=Math.round(t*h/896);
  const x=(p.tile-1)*32-ax,y=(p.linha-4)*32-ay;
  const scene={nome:p.nome,ordem:p.ordem,x,y,w,h,ax,ay};
  cenas.push(scene);
  const jpg=await sharp(fontes+'alvo-'+p.nome+'.jpg').removeAlpha().raw().toBuffer();
  const limpo=reduzirModa(jpg,w,h);
  recortes.push(limpo);
  await salvar(limpo,w,h,provas+'alvo-limpo-'+p.nome+'.png');
  const aura=Buffer.alloc(w*h*4);
  const frames=Buffer.alloc(96*12*128*4);
  const cx=p.olho[0]*w/1200-ax,cy=p.olho[1]*h/896-ay;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const u=i-ax,v=j-ay,src=4*(j*w+i),dst=4*((y+j)*caixa.largura+x+i-caixa.x);
    const dentro=u>=0&&u<96&&v>=0&&v<128;
    const a=dentro?pixelArco(p.gid,u,v):0;
    const moldura=dentro&&atlas[a+3]>=128;
    const abertura=moldura&&u>15&&u<81&&v>27&&v<113&&Math.max(...atlas.subarray(a,a+3))<19;
    let buf=fundo;
    if(j<h*.14 || (j>h*.87&&(i<w*.18||i>w*.83)))buf=copas;
    else if(j>h*.35&&j<h*.73&&(i<w*.24||i>w*.85))buf=frente;
    limpo.copy(buf,dst,src,src+4);limpo.copy(cenaCompleta,dst,src,src+4);
    if(!moldura){
      const [red,green,blue]=limpo.subarray(src,src+3);
      const aceso=p.ordem===1?green>red*1.35&&green>100:p.ordem===2?red>154&&red>blue*2:blue>107&&red>green*1.55;
      if(aceso)limpo.copy(aura,src,src,src+4);
      continue;
    }
    // Sob a pedra, prolonga o terreno lateral. O arco vem da camada vila.
    const vizinho=4*(j*w+Math.max(0,ax-2));
    limpo.copy(buf,dst,vizinho,vizinho+4);
    if(!abertura){atlas.copy(cenaCompleta,dst,a,a+4);continue;}
    for(let f=0;f<12;f++){
      const dx=u-cx,dy=(v-cy)*.7;
      const raio=Math.hypot(dx,dy), fase=f*Math.PI/6;
      const giro=.16*Math.sin(fase)*Math.max(0,1-raio/30);
      const sx=Math.min(w-1,Math.max(0,Math.round(ax+cx+dx*Math.cos(giro)-dy*Math.sin(giro))));
      const sy=Math.min(h-1,Math.max(0,Math.round(ay+cy+(dx*Math.sin(giro)+dy*Math.cos(giro))/.7)));
      const k=4*(sy*w+sx);limpo.copy(frames,4*(v*96*12+f*96+u),k,k+4);
    }
  }
  await salvar(aura,w,h,arte+'aura-'+p.nome+'.png');
  await salvar(frames,96*12,128,arte+'vortice-'+p.nome+'.png');
  for(let j=0;j<4;j++)for(let i=0;i<3;i++)camada('vila').data[indice(p.tile-1+i,p.linha-4+j)]=p.gid+j*3+i;
  const portal=camada('portais').objects.find(o=>o.name==='praca-'+p.ordem);
  portal.x=p.tile*32+16;portal.y=p.linha*32+16;
  for(let ty=p.linha;ty<=11;ty++)for(let tx=p.tile-2;tx<=p.tile+2;tx++)camada('objetos').data[indice(tx,ty)]=0;
}
// Prolonga as bordas da mata entre as clareiras. Os recortes originais ficam intactos.
for(let j=0;j<caixa.altura;j++)for(let i=0;i<caixa.largura;i++){
  const k=4*(j*caixa.largura+i);
  if(cenaCompleta[k+3]||fundo[k+3])continue;
  const worldX=caixa.x+i;
  let melhor=Infinity,indiceCena=0;
  for(const [n,c] of cenas.entries()){
    const dx=Math.max(c.x-worldX,0,worldX-c.x-c.w+1),dy=Math.max(c.y-j,0,j-c.y-c.h+1);
    if(dx*dx+dy*dy<melhor){melhor=dx*dx+dy*dy;indiceCena=n;}
  }
  const c=cenas[indiceCena], u=worldX-c.x,v=j-c.y;
  if(j>c.y+c.h+10 && Math.abs(i-580)<75)continue;
  const refletir=(v,t)=>v<0?Math.min(t-1,-v):v>=t?Math.max(0,2*t-1-v):v;
  const x=refletir(u,c.w),y=refletir(v,c.h);
  // Nos prolongamentos verticais use mata/arbustos laterais, longe da moldura.
  const sx=(v<0||v>=c.h)?Math.min(x,Math.floor(c.w*.2)):x;
  const a=4*(y*c.w+sx);
  recortes[indiceCena].copy(fundo,k,a,a+4);
}
const spawn=camada('spawns').objects[0];
const fila=[[spawn.x>>5,spawn.y>>5]], visitados=new Set();
for(let i=0;i<fila.length;i++){
  const [x,y]=fila[i],k=indice(x,y);
  if(!noMapa(x,y)||visitados.has(k)||camada('objetos').data[k])continue;
  visitados.add(k);fila.push([x-1,y],[x+1,y],[x,y-1],[x,y+1]);
}
for(const [x,y] of [[50,12],...dados.map(p=>[p.tile,p.linha])])if(!visitados.has(indice(x,y)))throw Error('Passagem bloqueada '+[x,y]);
for(const [nome,buf] of [['chao',fundo],['frente',frente],['copas',copas]])await salvar(buf,caixa.largura,caixa.altura,arte+'praca-'+nome+'.png');
writeFileSync(mapaPath,JSON.stringify(mapa)+'\n');
writeFileSync('public/assets/maps/praca-ambiente.json',JSON.stringify({caixa,cenas})+'\n');
const miniPath=arte+'cidade-mini.png';
const mini=await sharp(miniPath).ensureAlpha().raw().toBuffer({resolveWithObject:true});
for(let i=0;i<fundo.length;i+=4)if(!cenaCompleta[i+3])fundo.copy(cenaCompleta,i,i,i+4);
const miniW=Math.round(caixa.largura*129/(65*32)),miniH=Math.round(caixa.altura*72/(37*32));
const trecho=await sharp(cenaCompleta,{raw:raw(caixa.largura,caixa.altura)}).resize(miniW,miniH,{fit:'fill',kernel:'nearest'}).raw().toBuffer();
for(let y=0;y<miniH;y++)for(let x=0;x<miniW;x++){
  const src=4*(y*miniW+x);
  if(trecho[src+3])trecho.copy(mini.data,4*(y*129+129-miniW+x),src,src+4);
}
await sharp(mini.data,{raw:mini.info}).png().toFile(miniPath);
