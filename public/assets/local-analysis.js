/* Offline, extractive rule engine. No network, storage, model or tool access. */
(() => {
  'use strict';
  const ru = Object.freeze({
    подготовит:'подготовить', подготовят:'подготовить', проверит:'проверить', проверят:'проверить',
    сделает:'сделать', сделают:'сделать', отправит:'отправить', отправят:'отправить',
    напишет:'написать', напишут:'написать', обновит:'обновить', обновят:'обновить',
    исправит:'исправить', исправят:'исправить', согласует:'согласовать', согласуют:'согласовать',
    соберёт:'собрать', соберет:'собрать', соберут:'собрать', добавит:'добавить', добавят:'добавить',
    пришлёт:'прислать', пришлет:'прислать', пришлют:'прислать', проведёт:'провести', проведет:'провести',
    перенесёт:'перенести', перенесет:'перенести', оформит:'оформить', опубликует:'опубликовать',
    изучит:'изучить', протестирует:'протестировать', свяжется:'связаться', уточнит:'уточнить',
    завершит:'завершить', разработает:'разработать', внесёт:'внести', внесет:'внести',
    предоставит:'предоставить', созвонится:'созвониться', запустит:'запустить',
    передаст:'передать', предоставят:'предоставить', найдёт:'найти', найдет:'найти',
    организует:'организовать', рассчитает:'рассчитать', составит:'составить',
    выгрузит:'выгрузить', загрузит:'загрузить', оценит:'оценить', ответит:'ответить',
    покажет:'показать', подтвердит:'подтвердить', выберет:'выбрать', настроит:'настроить',
    удалит:'удалить', забронирует:'забронировать', вернёт:'вернуть', вернет:'вернуть',
    подготовлю:'подготовить', проверю:'проверить', сделаю:'сделать', отправлю:'отправить', напишу:'написать'
  });
  const ruVerbs = Object.keys(ru).join('|');
  const name = '[А-ЯЁ][а-яё]{1,}(?:-[А-ЯЁ][а-яё]{1,})?(?:\\s+[А-ЯЁ][а-яё]{1,})?';
  const ruAction = new RegExp(`^(${name})\\s+(${ruVerbs})\\s+(.+)$`, 'u');
  const ruObligation = new RegExp(`^(${name})\\s*(?:[—–:]\\s*|\\s+(?:должен|должна|должны|обязуется|берётся|берется)\\s+)([а-яё]+(?:ть|ти|чь|ться|тись))(?=\\s|$)\\s*(.*)$`, 'u');
  const ruUnassigned = /^(?:Нужно|Необходимо|Поручение[\s:—–]*|Задача[\s:—–]*)\s*([а-яё]+(?:ть|ти|чь|ться|тись))(?=\s|$)\s*(.*)$/u;
  const enAction = /^([A-Z][a-z]+(?:[- ][A-Z][a-z]+)?)\s+(?:will|must|agreed to|has agreed to)\s+([a-z]+)(?:\s+(.+))?$/u;
  const enObligation = /^([A-Z][a-z]+(?:[- ][A-Z][a-z]+)?)\s*[—–:]\s*(?:to\s+)?(prepare|check|review|send|update|fix|write|create|deliver|test|confirm|contact|finish|implement|publish)\s+(.+)$/u;
  const blockedOwner = /^(?:Договорились|Решили|Обсудили|Сегодня|Завтра|Вчера|Команда|Продукт|Релиз|Версия|Компания|Если|Когда|Пока|Возможно|Кажется|Никто|Каждый|Мы|Они|Она|Он|Я|Это|We|They|He|She|It|Team|Release|Product|Everyone|Someone|Nobody|Today|Tomorrow)$/iu;
  const dueRu = /\s+((?:до|к|не позднее)\s+(?:(?:конца|концу)\s+(?:дня|недели|месяца)|(?:понедельника|понедельнику|вторника|вторнику|среды|среде|четверга|четвергу|пятницы|пятнице|субботы|субботе|воскресенья|воскресенью)|\d{1,2}(?:[./-]\d{1,2}(?:[./-]\d{2,4})?|\s+(?:января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря))|\d{1,2}:\d{2})|(?:сегодня|завтра|послезавтра)|в\s+(?:понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье))$/iu;
  const dueEn = /\s+((?:by|before|no later than|on)\s+(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|tomorrow|today|end of (?:day|week|month)|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?)|tomorrow|today)$/iu;
  // The parser stays entirely local. Preserve original spans for every row, even when
  // a subject is inherited within the same sentence. Never infer across sentences.
  const ruInfinitives = [...new Set(Object.values(ru))].join('|');
  const enVerbs = 'prepare|check|review|send|update|fix|write|create|deliver|test|confirm|contact|finish|implement|publish|submit|schedule|complete|share|add|remove|build|call';
  const enContinuationVerbs = 'prepare|send|fix|write|create|deliver|confirm|contact|finish|implement|publish|submit|complete|add|remove|build|call';
  const enContinuationPattern = `(?:(?:will|must)\\s+(?:not\\s+)?(?:${enVerbs})(?=\\s|$)|(?:not\\s+)?(?:${enContinuationVerbs})(?=\\s|$)|(?:check|review|update|test|schedule|share)(?=\\s+(?:the|a|an|our|my|his|her|their)\\s))`;
  const enName = '[A-Z][a-z]+(?:[- ][A-Z][a-z]+)?';
  const ruAssignment = new RegExp(`(?:${name})\\s+(?:(?:не\\s+)?(?:${ruVerbs}|должен|должна|должны|обязуется|берётся|берется))(?=\\s|$)`,'u');
  const ruLabeled = new RegExp(`(?:${name})\\s*[—–:]\\s*(?:(?:не\\s+)?(?:${ruInfinitives}|я\\s+${ruVerbs}|${ruVerbs}))(?=\\s|$)`,'iu');
  const enAssignment = new RegExp(`(?:${enName})\\s+(?:will|must|agreed to|has agreed to)(?=\\s|$)`,'u');
  const enLabeled = new RegExp(`(?:${enName})\\s*[—–:]\\s*(?:to\\s+)?(?:${enVerbs})(?=\\s|$)`,'u');
  const explicitBoundary = new RegExp(`(?:,\\s*(?:а|и|но|and|but)?\\s*|\\s+(?:и|and|а|но|but)\\s+)(?=(?:${ruAssignment.source}|${ruLabeled.source}|${enAssignment.source}|${enLabeled.source}))`,'u');
  const ruContinuation = new RegExp(`^(?:не\\s+)?(?:${ruVerbs}|${ruInfinitives})(?=\\s|$)`,'iu');
  const enContinuation = new RegExp(`^(?:(?:will|must)\\s+)?(?:not\\s+)?(?:${enVerbs})(?=\\s|$)`,'iu');
  const continuationBoundary = new RegExp(`(?:,\\s*(?:и|and|а|но|but)?\\s*|\\s+(?:и|and|а|но|but)\\s+)(?=(?:[Яя]\\s+)?(?:не\\s+)?(?:${ruVerbs}|${ruInfinitives})(?=\\s|$)|${enContinuationPattern})`,'iu');
  const separator = /[\r\n]+|;\s*/u;
  const legacySentences = /(?<=[.!?…])\s+(?=[А-ЯЁA-Z«“\d])/u;
  const segmenter = typeof Intl !== 'undefined' && typeof Intl.Segmenter==='function'
    ? new Intl.Segmenter('ru',{granularity:'sentence'}) : null;
  function splitSentences(text) {
    return text.split(separator).flatMap(line=>segmenter
      ? Array.from(segmenter.segment(line),part=>part.segment.trim())
      : line.split(legacySentences).map(s=>s.trim())).filter(Boolean);
  }
  const clean = s => s.trim().replace(/^[\s•*–—-]+/u,'').replace(/[.!?…]+$/u,'').trim();
  const stripTimestamp = s=>s.replace(/^\[\d{2}:\d{2}:\d{2}\]\s*/u,'');
  const stripMetadata = s=>s.replace(/^(?:QA|QA notes|Запись|Протокол|Расшифровка|Транскрипт|Заметки)\s*:\s*/iu,'');
  const capitalize = s => s ? s[0].toLocaleUpperCase() + s.slice(1) : s;
  const conditional = /(?:^|[\s,;:])(?:если|возможно|может быть|предложил[аи]?|предлага[юе]т?|предлагаем|предлагали|планирует|хотел[аи]? бы|if|maybe|might|could|would like)(?=$|[\s,;:.!?])/iu;
  const nonCommitmentLabel = /^(?:вопрос|гипотеза|вариант|план|предложение|предложили|предлагаем|proposal|question|hypothesis|option|agenda|plan)\s*:/iu;
  const negation = /(?:^|[\s,:])(?:не|not|never)(?=$|[\s,;.!?])/iu;
  const firstRu = new RegExp(`^(?:[Яя]\\s+)?(${ruVerbs})\\s+(.+)$`,'u');
  const firstEn = /^(?:I\s+)(?:will|must|agreed to|have agreed to)\s+([a-z]+)(?:\s+(.+))?$/u;
  const speaker = new RegExp(`^(${name}|${enName})\\s*:\\s*(.+)$`,'u');
  function splitDue(text, re) {
    const m = text.match(re);
    return m ? [text.slice(0, m.index).replace(/[,;\s]+$/u, '').trim(), m[1]] : [text.trim(),null];
  }
  function extract(source, original=source, inherited=null, speakerOwner=null) {
    let s = stripMetadata(stripTimestamp(clean(source)));
    if (!s || source.includes('?') || conditional.test(s) || nonCommitmentLabel.test(s)) return null;
    // «не позднее» is a deadline expression, not a negated assignment.
    if (negation.test(s.replace(/(?:^|\s)не позднее(?=\s)/giu,' '))) return null;
    let m, verb, tail, owner, language = 'ru';
    const labeled=speaker.exec(s);
    if (labeled && !blockedOwner.test(labeled[1])) {
      const first=firstRu.exec(labeled[2]);
      if(first && /(?:ю|у)$/u.test(first[1])) {
        owner=labeled[1];verb=ru[first[1]];tail=first[2];
      } else {
        const firstEnglish=firstEn.exec(labeled[2]);
        if(firstEnglish) {owner=labeled[1];verb=firstEnglish[1];tail=firstEnglish[2]||'';language='en';}
        else if(ruAction.test(labeled[2])||enAction.test(labeled[2])||ruObligation.test(labeled[2])||enObligation.test(labeled[2])) s=labeled[2];
      }
    }
    if (!verb && speakerOwner) {
      const first=firstRu.exec(s);
      if(first && /(?:ю|у)$/u.test(first[1])) {owner=speakerOwner;verb=ru[first[1]];tail=first[2];}
      else if((m=firstEn.exec(s))) {owner=speakerOwner;verb=m[1];tail=m[2]||'';language='en';}
    }
    if (!verb) {
      if ((m=ruAction.exec(s))) { owner=m[1]; verb=ru[m[2]]; tail=m[3]; if(/(?:ю|у)$/u.test(m[2]))return null; }
      else if ((m=ruObligation.exec(s))) { owner=m[1]; verb=m[2]; tail=m[3]; }
      else if ((m=ruUnassigned.exec(s))) { owner=null; verb=m[1]; tail=m[2]; }
      else if ((m=enAction.exec(s)) || (m=enObligation.exec(s))) { owner=m[1]; verb=m[2]; tail=m[3]||''; language='en'; }
      else if (inherited && inherited.language==='ru' && ruContinuation.test(s)) {
        const continuation=new RegExp(`^(${ruVerbs}|${ruInfinitives})\\s+(.+)$`,'u').exec(s);
        if(!continuation || (ru[continuation[1]] && /(?:ю|у)$/u.test(continuation[1])))return null;
        owner=inherited.owner;verb=ru[continuation[1]]||continuation[1];tail=continuation[2];
      } else if (inherited && inherited.language==='en' && enContinuation.test(s)) {
        const continuation=new RegExp(`^(?:(?:will|must)\\s+)?(${enVerbs})\\s+(.+)$`,'u').exec(s);
        if(!continuation)return null;
        owner=inherited.owner;verb=continuation[1];tail=continuation[2];language='en';
      } else return null;
    }
    if ((owner && (blockedOwner.test(owner) || blockedOwner.test(owner.split(' ')[0]))) || !tail.trim()) return null;
    const [action,due] = splitDue(tail, language==='ru'?dueRu:dueEn);
    const quote=original.trim();
    if (!action || action.length>260 || quote.length>1200 || (owner&&!quote.includes(owner)) || (due&&!quote.includes(due))) return null;
    return { task:{title:capitalize(`${verb} ${action}`), owner, due, source:quote}, language };
  }
  function analyze(input) {
    if (typeof input!=='string' || !input.trim() || input.length>30000) throw new RangeError('Введите текст встречи до 30 000 символов.');
    const transcript=input.trim();
    const sentences=splitSentences(transcript);
    const tasks=[], seen=new Set();
    for (const sentence of sentences) {
      // A conditional/question scopes over the entire sentence, conservatively.
      if (conditional.test(sentence) || sentence.includes('?') || nonCommitmentLabel.test(stripMetadata(stripTimestamp(clean(sentence))))) continue;
      for (const clause of sentence.split(explicitBoundary)) {
        const label=speaker.exec(stripMetadata(stripTimestamp(clean(clause))));
        const speakerOwner=label&&!blockedOwner.test(label[1])?label[1]:null;
        const chunks=clause.split(continuationBoundary);
        let inherited=null;
        for (const chunk of chunks) {
          const parsed=extract(chunk,clause,inherited,speakerOwner);
          if (!parsed) {inherited=null;continue;}
          const {task,language}=parsed;
          inherited={owner:task.owner,language};
          if (!transcript.includes(task.source) || tasks.length>=40) continue;
          const key=[task.title,task.owner,task.due||''].join('|').toLocaleLowerCase();
          if (!seen.has(key)) { seen.add(key); tasks.push(task); }
        }
      }
    }
    // Extractive summary, not an invented interpretation: prioritize explicit meeting decisions.
    const overview=sentences.filter(s=>/^(?:\[\d{2}:\d{2}:\d{2}\]\s*)?(?:Договорились|Решили|Согласовали|Обсудили|На встрече|Итог|Решение|We agreed|We decided|We discussed|The team agreed)/iu.test(s));
    const selected=(overview.length?overview:sentences).slice(0,2).map(s=>s.length>550?s.slice(0,547)+'…':s);
    return { summary:selected.join(' '), tasks, mode:'local' };
  }
  globalThis.MeetingDeskLocal=Object.freeze({analyze});
})();
