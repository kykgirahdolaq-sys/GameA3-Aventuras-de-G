// Capturas na grade nativa do Phaser; a placa e a interface ficam fora da comparação.
import { abrirJogo, irPara } from '../jogo-teste.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import pixelmatch from 'pixelmatch';
const pasta='docs/arte/antes-depois/praca-portais/';
const {cenas}=JSON.parse(readFileSync('public/assets/maps/praca-ambiente.json'));
const jogo=await abrirJogo(), {page}=jogo;
try {
  if(await page.evaluate(()=>window.__devMapa)!=='cidade')await irPara(page,'cidade',397);
  await page.evaluate(()=>{
    const g=window.__phaserGame;g.scale.resize(480,320);g.scene.getScene('UI').scene.setVisible(false);
  });
  for(const c of cenas){
    const foto=async (nome,comEstado)=>{
      const src=await page.evaluate(async ({c,comEstado})=>{
        const g=window.__phaserGame,s=g.scene.getScene('Game'),cam=s.cameras.main;
        cam.stopFollow().removeBounds();cam.setZoom(1).setScroll(c.x,c.y);
        for(const o of s.children.list)if(o.depth===1500||o.depth===1501)o.setVisible(comEstado);
        await new Promise(ok=>setTimeout(ok,220));
        return await new Promise(ok=>g.renderer.snapshotArea(0,0,c.w,c.h,img=>ok(img.src)));
      },{c,comEstado});
      const png=Buffer.from(src.split(',')[1],'base64');
      writeFileSync(pasta+nome+'.png',png);return png;
    };
    await page.evaluate(()=>window.__devVila.aplicarSaveAntigo({}));
    await foto('estado-'+c.nome,true);
    await page.evaluate(n=>window.__devVila.aplicarSaveAntigo({arenasVencidas:['cripta','pico'].slice(0,n-1)}),c.ordem);
    const img=await foto('depois-'+c.nome,false);
    const alvo=pasta+'alvo-limpo-'+c.nome+'.png';
    const pixels=async src=>sharp(src).ensureAlpha().raw().toBuffer();
    const dif=pixelmatch(await pixels(alvo),await pixels(img),null,c.w,c.h,{threshold:0,includeAA:true});
    console.log(c.nome,dif,'/',c.w*c.h);
    await sharp({create:{width:2*c.w,height:c.h,channels:4,background:'#15132c'}})
      .composite([{input:alvo,left:0,top:0},{input:img,left:c.w,top:0}]).png().toFile(pasta+'comparar-'+c.nome+'.png');
  }
  await page.evaluate(()=>window.__devVila.aplicarSaveAntigo({dragaoDerrotado:true,velakDerrotado:true,descobertos:['cidade','ruinas','cume','sonho']}));
  await page.waitForTimeout(350);
  await page.screenshot({path:pasta+'estado-vencida.png'});
} finally {await jogo.fechar();}
