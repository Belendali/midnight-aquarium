import fs from 'node:fs'
import {build} from 'esbuild'
import sharp from 'sharp'
const read=name=>fs.readFileSync(name,'utf8')
const html=read('src/index.html')
const files=['shop','shopVertical','bag','tank','portrait','forest','forestVertical','reef','reefVertical','sky','bowl','dream','creek']
async function image(file){
  const input='assets/'+file+'.png'
  const key='assets/'+file+'.webp'
  // The repository includes the same WebP textures as the standalone game.
  // An optional, newer local PNG can regenerate its corresponding texture.
  if(fs.existsSync(input)&&(!fs.existsSync(key)||fs.statSync(key).mtimeMs<fs.statSync(input).mtimeMs)){
    const source=sharp(input)
    if(file==='bag')source.resize(992)
    await source.webp({quality:93,effort:5}).toFile(key)
  }
  return 'data:image/webp;base64,'+fs.readFileSync(key).toString('base64')
}
const assets=Object.fromEntries(await Promise.all(files.map(async k=>[k,await image(k)])))
const script=(await build({entryPoints:['src/main.js'],bundle:true,minify:true,format:'iife',target:'es2020',write:false,define:{__MEDIA__:JSON.stringify(assets)}})).outputFiles[0].text
const output=html.replace('/*styles*/',()=>read('src/style.css')).replace('/*script*/',()=>script.replace(/<\/script/gi,'<\\/script'))
fs.writeFileSync('index.html',output+'\n<!--\n'+['three','mp4-muxer'].map(n=>read('node_modules/'+n+'/LICENSE').replaceAll('--','—')).join('\n')+'\n-->')
console.log('Built offline copy · '+(fs.statSync('index.html').size/1048576).toFixed(2)+' MB')
