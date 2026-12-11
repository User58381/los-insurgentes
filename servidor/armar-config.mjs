// Run privately. No student IDs in the Worker configuration or the static site.
import {randomBytes,createHmac} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export function prepare(sources, roster, key=randomBytes(32).toString('hex')) {
  const profiles={}, ids=new Set();
  if (!/^[0-9a-f]{64}$/i.test(key)) throw Error('Clave inválida');
  for (const group of ['3A','6B']) {
    const rows=roster.find(g=>g.classId===group)?.rows;
    const sheet=sources.find(g=>g.classId===group);
    if (!rows?.length || !sheet || !/^[\w-]+$/.test(sheet.spreadsheetId)|| !/^\d+$/.test(sheet.gid)) throw Error('Lista incompleta');
    profiles[group]=rows.map(r=>{
      const id=r.id?.trim().toUpperCase();
      if (!/^ID[0-9A-F]{8}$/.test(id)||ids.has(id)) throw Error('ID inválido o duplicado');
      ids.add(id);
      if (!/^[\p{L}\p{M}’'-]{1,32}$/u.test(r.displayName)) throw Error('Se requiere solo el nombre de pila');
      const ref=createHmac('sha256',key).update('member:'+group+':'+id).digest('hex');
      return [ref.slice(0,32),r.displayName,r.avatar==='girl'?1:0,r.characterId||''];
    });
  }
  const config=JSON.stringify({key,sources,profiles,reviewed:Date.now()});
  if (Buffer.byteLength(config)>5000) throw Error('Configuración demasiado grande');
  return config;
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const [sheets,profiles,out]=process.argv.slice(2);
  if (!out) throw Error('Indica las rutas privadas de fuentes, perfiles y salida');
  const read=f=>JSON.parse(readFileSync(f,'utf8'));
  const data=prepare(read(sheets),read(profiles),process.env.SALA_SECRET);
  writeFileSync(out,data,{mode:0o600,flag:'wx'});
}
