/* Pure, local-only import and export helpers. No network or storage. */
(() => {
  'use strict';
  const MAX_TEXT=30000, MAX_FILE=2*1024*1024;
  const normalize = value => String(value??'').replace(/\r\n?/g,'\n');
  const field=(value,max,name,required=false)=>{
    const s=normalize(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/gu,'').trim();
    if ((required&&!s)||s.length>max) throw new RangeError(`${name}: ${required?'непустое поле, ':''}до ${max} символов.`);
    return s || null;
  };
  function updateTask(previous, input){
    const title=field(input.title,300,'Действие',true),owner=field(input.owner,100,'Ответственный'),due=field(input.due,100,'Срок');
    const changed=!previous||title!==previous.title||owner!==(previous.owner||null)||due!==(previous.due||null);
    return previous&&!changed?{...previous}:{title,owner,due,source:previous?.source||null,manual:true};
  }
  const escapeCsv=value=>{
    let s=normalize(value);
    // Quoting alone does not prevent spreadsheet formula evaluation.
    if (/^[\s\uFEFF\u200B-\u200F]*[=+\-@]|^[\t\r\n]/u.test(s)) s="'"+s;
    return '"'+s.replaceAll('"','""')+'"';
  };
  const modeName=data=>data.mode==='local'?'Локальный разбор (без ИИ)':'Разбор ИИ';
  const taskStatus=t=>t.manual?(t.source?'Изменено вручную':'Добавлено вручную'):'Извлечено';
  function csv(data){
    const rows=[['Действие','Ответственный','Срок','Источник','Статус','Режим'],...data.tasks.map(t=>[t.title,t.owner,t.due,t.source,taskStatus(t),modeName(data)])];
    return '\uFEFF'+rows.map(row=>row.map(escapeCsv).join(';')).join('\r\n')+'\r\n';
  }
  const md = value=>normalize(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replace(/[\\`*_{}\[\]()#+.!|]/gu,'\\$&').replace(/\n+/gu,' ').trim();
  function markdown(data){
    let out='# Протокол встречи\n\n**Режим:** '+modeName(data)+'\n';
    if(data.mode==='local')out+='\nПредварительные итоги: локальные правила могут пропускать неявные поручения.\n';
    if(data.edited)out+='\nРезультат редактировался вручную. Исходные цитаты не подтверждают изменения.\n';
    out+='\n## Резюме\n\n'+md(data.summary)+'\n\n## Задачи\n\n';
    if(!data.tasks.length)return out+(data.mode==='local'?'Явные задачи не найдены.':'Задач нет.')+'\n';
    out+='| Действие | Ответственный | Срок | Статус |\n|---|---|---|---|\n';
    for(const t of data.tasks)out+='| '+[md(t.title),md(t.owner||'—'),md(t.due||'—'),taskStatus(t)].join(' | ')+' |\n';
    out+='\n## Исходные цитаты\n';
    for(const t of data.tasks)out+='\n- '+md(t.title)+': '+(t.source?'«'+md(t.source)+'»':'Нет исходной цитаты')+'\n';
    return out;
  }
  function plain(data){
    return `Протокол встречи\n${modeName(data)}${data.mode==='local'?' (предварительно)':''}${data.edited?' · редактировалось вручную':''}\n\nКраткое резюме\n${data.summary}\n\nЗадачи\n`+(data.tasks.map(t=>[t.owner,t.title,t.due].filter(Boolean).join(' — ')+(t.manual?` [${taskStatus(t)}]`: '')).join('\n')||(data.mode==='local'?'Явные задачи не найдены.':'Задач нет.'));
  }
  const timePattern=/^(?:(\d{1,2}):)?(\d{2}):(\d{2})[.,]\d{3}\s+-->\s+(?:(?:\d{1,2}):)?\d{2}:\d{2}[.,]\d{3}(?:\s+.*)?$/u;
  function subtitles(text){
    let parsed=[];
    for(const block of text.split(/\n\s*\n/u)){
      const lines=block.split('\n').map(s=>s.trim()).filter(Boolean);
      if(!lines.length||/^(?:WEBVTT|NOTE|STYLE|REGION)(?:\s|$)/u.test(lines[0]))continue;
      const idx=lines.findIndex(l=>timePattern.test(l));
      if(idx<0)continue;
      const m=lines[idx].match(timePattern);
      if(Number(m[2])>59||Number(m[3])>59)continue;
      const content=lines.slice(idx+1).join(' ').trim();
      if(content)parsed.push(`[${String(m[1]||'0').padStart(2,'0')}:${m[2]}:${m[3]}] ${content}`);
    }
    if(!parsed.length)throw Error('Не найдены корректные реплики с тайм-кодами.');
    return parsed.join('\n');
  }
  function parseFile(name, bytes){
    if(!(bytes instanceof Uint8Array)||bytes.byteLength===0||bytes.byteLength>MAX_FILE)throw RangeError('Допустим непустой текстовый файл до 2 МБ.');
    const extension=String(name).toLocaleLowerCase().split('.').pop();
    if(!['txt','md','srt','vtt'].includes(extension))throw Error('Поддерживаются TXT, MD, SRT и VTT.');
    let text;
    try{text=normalize(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{throw Error('Сохраните файл в UTF-8 и повторите импорт.');}
    if(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/u.test(text))throw Error('Файл содержит неподдерживаемые управляющие символы.');
    if(extension==='srt'||extension==='vtt')text=subtitles(text);
    if(!text.trim()||text.length>MAX_TEXT)throw RangeError('Допустимо до 30 000 символов текста встречи.');
    return text.trim();
  }
  function validateResult(data,transcript){
    if(!data||typeof data.summary!=='string'||!data.summary.trim()||data.summary.length>1500||!Array.isArray(data.tasks)||data.tasks.length>40)return false;
    return data.tasks.every(t=>t&&typeof t.title==='string'&&t.title.trim()&&t.title.length<=300&&typeof t.source==='string'&&t.source.trim()&&t.source.length<=1200&&transcript.includes(t.source)&&[t.owner,t.due].every(v=>v==null||(typeof v==='string'&&v.length<=100&&t.source.toLocaleLowerCase().includes(v.toLocaleLowerCase()))));
  }
  globalThis.MeetingDeskProtocol=Object.freeze({updateTask,csv,markdown,parseFile,plain,validateResult,taskStatus});
})();
