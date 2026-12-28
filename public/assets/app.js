const media = window.matchMedia("(prefers-color-scheme: dark)");
let themeChoice = "system";
try {
  const saved = localStorage.getItem("meeting-desk-theme");
  if (["light", "dark", "system"].includes(saved)) themeChoice = saved;
} catch {}
function applyTheme() {
  document.documentElement.dataset.theme =
    themeChoice === "system" ? (media.matches ? "dark" : "light") : themeChoice;
  document
    .querySelectorAll("[data-theme-choice]")
    .forEach((b) =>
      b.setAttribute(
        "aria-pressed",
        String(b.dataset.themeChoice === themeChoice),
      ),
    );
}
document.querySelectorAll("[data-theme-choice]").forEach(
  (b) =>
    (b.onclick = () => {
      themeChoice = b.dataset.themeChoice;
      try {
        localStorage.setItem("meeting-desk-theme", themeChoice);
      } catch {}
      applyTheme();
    }),
);
if (media.addEventListener) media.addEventListener("change", applyTheme);
else media.addListener(applyTheme);
applyTheme();

const cases = {
  main: {
    text: "Договорились выпустить первую версию в пятницу. Аня подготовит макет, Борис проверит форму.",
  },
  none: {
    text: "Обсудили результаты прошлого квартала и поделились наблюдениями. Решений и новых поручений не принимали.",
  },
  error: {
    text: "На встрече обсудили демонстрацию продукта. Ольга проверит сценарий до среды.",
  },
};
let current = null,
  failed = false,
  busy = false,
  last = null, originalResult = null, resultReason = "", editIndex = -1;
const protocol = globalThis.MeetingDeskProtocol;
const $ = (id) => document.getElementById(id),
  tx = $("transcript");
function reset() {
  $("failedState").hidden = true;
  $("modeNotice").hidden = true;
  $("copy").hidden = true;
  $("sourceQuote").hidden = true;
  $("error").hidden = true;
  $("result").hidden = true;
  $("loading").hidden = true;
  $("empty").hidden = false;
  $("stateLabel").textContent = "Нет текста";
  $("stateLabel").className = "status";
  last = null;
  originalResult = null;
  resultReason = "";
  $("importStatus").hidden = true;
  if ($("taskDialog").open) $("taskDialog").close();
}
function count() {
  $("count").textContent = tx.value.length + " символов";
}
function error(msg) {
  $("error").textContent = msg;
  $("error").hidden = false;
  $("stateLabel").textContent = "Проверьте текст";
  $("stateLabel").className = "status";
}
document.querySelectorAll("[data-example]").forEach(
  (b) =>
    (b.onclick = () => {
      if (busy) return;
      current = b.dataset.example;
      failed = false;
      tx.value = cases[current].text;
      reset();
      count();
      tx.focus();
    }),
);
tx.addEventListener("input", () => {
  count();
  if (!busy) reset();
});
$("clear").onclick = () => {
  if (busy) return;
  tx.value = "";
  current = null;
  failed = false;
  count();
  reset();
  tx.focus();
};
function showSource(task, button) {
  const q = $("sourceQuote");
  document
    .querySelectorAll(".source-link")
    .forEach((x) => x.setAttribute("aria-pressed", "false"));
  button.setAttribute("aria-pressed", "true");
  q.textContent = (task.manual ? "Первоначальная цитата (ручные изменения не подтверждаются ей): «" : "Источник: «") + task.source + "»";
  q.hidden = false;
  const start = tx.value.indexOf(task.source);
  if (start >= 0) {
    tx.focus({ preventScroll: true });
    tx.setSelectionRange(start, start + task.source.length);
  }
}
function render(data, reason = "", keepOriginal = false) {
  if (!keepOriginal) {
    originalResult = { ...data, tasks: data.tasks.map(t=>({...t})), edited:false };
    resultReason = reason;
  }
  $("sourceQuote").hidden = true;
  $("exportStatus").hidden = true;
  $("manualNotice").hidden = !data.edited;
  $("restoreTasks").hidden = !data.edited;
  $("addTask").disabled = data.tasks.length >= 40;
  const local = data.mode === "local";
  const notice = $("modeNotice");
  notice.hidden = !local;
  notice.textContent = local ? (reason ? reason + " " : "") + "Локальный разбор без ИИ. Показаны только явные поручения; возможны пропуски. Сверьте результат с текстом." : "";
  $("note").textContent = data.edited ? "Ручные правки могут отличаться от исходной цитаты. Прочерк означает, что значение не указано." : local ? "Сроки и ответственные — только из исходной формулировки; прочерк означает, что правило их не определило." : "Если имя или срок не называли, в таблице будет прочерк.";
  last = data;
  $("copy").hidden = false;
  $("summary").textContent = data.summary;
  $("taskList").replaceChildren();
  $("tasksTitle").textContent = "Задачи · " + data.tasks.length;
  if (!data.tasks.length) {
    const card = document.createElement("div");
    card.className = "none-card";
    const h = document.createElement("strong");
    h.textContent = data.edited ? "Список задач пуст" : local ? "Явные задачи не найдены" : "Задач нет";
    const p = document.createElement("p");
    p.textContent = data.edited ? "Вы можете добавить задачу вручную или вернуть исходный список." : local ? "Локальные правила могли пропустить неявное поручение. Проверьте текст." : "Новых поручений на встрече не было.";
    card.append(h, p);
    $("taskList").append(card);
  } else {
    const table = document.createElement("table");
    const head = document.createElement("thead");
    const headerRow = document.createElement("tr");
    for (const name of ["Действие", "Ответственный", "Срок"]) {
      const th = document.createElement("th");
      th.scope = "col";
      th.textContent = name;
      headerRow.append(th);
    }
    head.append(headerRow);
    table.append(head);
    const body = document.createElement("tbody");
    for (const [index, task] of data.tasks.entries()) {
      const row = document.createElement("tr");
      const first = document.createElement("td");
      const title = document.createElement("span");
      title.className = "task-title";
      title.textContent = task.title;
      first.append(title);
      if (task.source) {
        const link = document.createElement("button");
        link.className = "source-link";
        link.textContent = task.manual ? "Исходная цитата" : "Цитата";
        link.setAttribute("aria-pressed", "false");
        link.setAttribute("aria-label", "Источник задачи: " + task.title);
        link.onclick = () => showSource(task, link);
        first.append(link);
      }
      if (task.manual) {
        const tag = document.createElement("span");tag.className="manual-tag";tag.textContent=protocol.taskStatus(task);first.append(tag);
      }
      const edit=document.createElement("button");edit.type="button";edit.className="edit-link";edit.textContent="Изменить";edit.setAttribute("aria-label","Изменить задачу: "+task.title);edit.onclick=()=>openEditor(index);first.append(edit);
      if (task.source) {const quote=document.createElement("span");quote.className="print-source";quote.textContent="Исходная цитата: «"+task.source+"»";first.append(quote);}
      row.append(first);
      for (const val of [task.owner || "—", task.due || "—"]) {
        const cell = document.createElement("td");
        cell.textContent = val;
        row.append(cell);
      }
      body.append(row);
    }
    table.append(body);
    $("taskList").append(table);
  }
  $("empty").hidden = true;
  $("result").hidden = false;
  $("stateLabel").className = "status good";
  $("stateLabel").textContent = local ? "Локально · предварительно" : "Готово · ИИ";
}
async function runAnalysis(useLocal = false) {
  if (busy) return;
  reset();
  const submitted = tx.value.trim();
  if (!submitted) {
    error("Сначала добавьте текст встречи.");
    tx.focus();
    return;
  }
  if (submitted.length > 30000) {
    error("Допустимо до 30 000 символов.");
    return;
  }
  busy = true;
  $("run").disabled = true;
  $("localRun").disabled = true;
  $("importButton").disabled = true;
  tx.readOnly = true;
  $("empty").hidden = true;
  $("loading").hidden = false;
  $("stateLabel").textContent = "Читаем текст";
  try {
    if (useLocal) {
      render(globalThis.MeetingDeskLocal.analyze(submitted));
      return;
    }
    if (current === "error" && submitted === cases.error.text && !failed) {
      failed = true;
      await new Promise((r) => setTimeout(r, 650));
      throw Error(
        "Это пример ошибки соединения. Нажмите «Повторить», чтобы обработать текст.",
      );
    }
    let response, data;
    try {
      response = await fetch("/api/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "omit",
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(25000),
        body: JSON.stringify({ transcript: submitted }),
      });
    } catch {
      render(globalThis.MeetingDeskLocal.analyze(submitted), "Нет связи с ИИ или истекло время ожидания.");
      return;
    }
    if ([402, 429, 500, 502, 503, 504].includes(response.status)) {
      render(globalThis.MeetingDeskLocal.analyze(submitted), response.status === 429 || response.status === 402 ? "Лимит ИИ временно ограничен." : "Сервис ИИ недоступен.");
      return;
    }
    try { data = await response.json(); } catch {
      if (!response.ok) throw Error("Сервер отклонил запрос. Попробуйте локальный разбор.");
      render(globalThis.MeetingDeskLocal.analyze(submitted), "Ответ ИИ не удалось прочитать.");
      return;
    }
    if (!response.ok) throw Error(data.error || "Не удалось обработать текст. Попробуйте локальный разбор.");
    if (!protocol.validateResult(data, submitted)) {
      render(globalThis.MeetingDeskLocal.analyze(submitted), "Ответ ИИ не соответствует формату.");
      return;
    }
    render({...data,mode:"ai"});
  } catch (err) {
    $("failedState").hidden = false;
    $("stateLabel").textContent = "Ошибка";
    $("failureReason").textContent =
      err instanceof Error
        ? err.message
        : "Не удалось обработать текст. Повторите запрос.";
  } finally {
    busy = false;
    $("run").disabled = false;
    $("localRun").disabled = false;
    $("importButton").disabled = false;
    tx.readOnly = false;
    $("loading").hidden = true;
  }
}
$("run").onclick = () => runAnalysis(false);
$("localRun").onclick = () => runAnalysis(true);
function legacyCopy(text) {
  const a = document.createElement("textarea");
  a.value = text;
  a.className = "copy-buffer";
  document.body.append(a);
  a.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {}
  a.remove();
  return ok;
}
$("retry").onclick = () => $("run").click();
$("copy").onclick = async () => {
  if (!last) return;
  const s=protocol.plain(last);
  try {
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(s);
      } catch {
        if (!legacyCopy(s)) throw Error("copy");
      }
    } else if (!legacyCopy(s)) throw Error("copy");
    $("copy").textContent = "Скопировано";
    setTimeout(() => ($("copy").textContent = "Скопировать итоги"), 1500);
  } catch {
    error("Не удалось скопировать. Выделите нужный текст вручную.");
  }
};

// Manual editing never rewrites or fabricates a source citation.
function openEditor(index) {
  if (!last || busy) return;
  editIndex = index;
  const task = index < 0 ? null : last.tasks[index];
  $("taskDialogTitle").textContent=task?"Изменить задачу":"Добавить задачу";
  $("editContext").textContent=task?.source?"Исходная цитата: «"+task.source+"». Правки будут отмечены как ручные.":"Ручная задача без подтверждающей цитаты.";
  $("editTitle").value=task?.title||"";
  $("editOwner").value=task?.owner||"";
  $("editDue").value=task?.due||"";
  $("editError").hidden=true;
  $("deleteTask").hidden=!task;
  $("taskDialog").showModal();
  $("editTitle").focus();
}
function changeTasks(tasks) {
  $("taskDialog").close();
  render({...last,tasks,edited:true},resultReason,true);
}
$("addTask").onclick=()=>openEditor(-1);
$("cancelTask").onclick=()=>$("taskDialog").close();
$("taskForm").addEventListener("submit",event=>{
  event.preventDefault();
  if(!last||busy)return;
  try{
    const tasks=last.tasks.slice(),previous=editIndex>=0?tasks[editIndex]:null;
    if(editIndex<0&&tasks.length>=40)throw Error("Максимум 40 задач.");
    const task=protocol.updateTask(previous,{title:$("editTitle").value,owner:$("editOwner").value,due:$("editDue").value});
    if(previous && JSON.stringify(task)===JSON.stringify(previous)){ $("taskDialog").close(); return; }
    if(editIndex<0)tasks.push(task);else tasks[editIndex]=task;
    changeTasks(tasks);
  }catch(e){$("editError").textContent=e.message;$("editError").hidden=false;}
});
$("deleteTask").onclick=()=>{if(!last||editIndex<0)return;changeTasks(last.tasks.filter((_,i)=>i!==editIndex));};
$("restoreTasks").onclick=()=>{if(originalResult&&window.confirm("Вернуть исходный список и отменить все ручные правки?"))render({...originalResult,tasks:originalResult.tasks.map(t=>({...t}))},resultReason,true);};
function download(name,mime,contents){
  const url=URL.createObjectURL(new Blob([contents],{type:mime}));
  const link=document.createElement("a");link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
  $("exportStatus").textContent="Файл подготовлен: "+name;$("exportStatus").hidden=false;
}
$("exportCsv").onclick=()=>{if(last)download("meeting-tasks.csv","text/csv;charset=utf-8",protocol.csv(last));};
$("exportMd").onclick=()=>{if(last)download("meeting-protocol.md","text/markdown;charset=utf-8",protocol.markdown(last));};
$("printReport").onclick=()=>{if(last)window.print();};
$("importButton").onclick=()=>{if(!busy)$("importFile").click();};
$("importFile").addEventListener("change",async()=>{
  const input=$("importFile"),file=input.files?.[0];input.value="";
  if(!file||busy)return;
  const before=tx.value;
  try{
    if(file.size>2*1024*1024)throw Error("Допустим текстовый файл до 2 МБ.");
    const parsed=protocol.parseFile(file.name,new Uint8Array(await file.arrayBuffer()));
    if(busy||tx.value!==before)throw Error("Текст уже изменился. Повторите импорт.");
    if(before.trim()&&!window.confirm("Заменить текущий текст и его итоги содержимым файла?"))return;
    current=null;failed=false;tx.value=parsed;reset();count();
    $("importStatus").textContent="Загружен: "+file.name+" (локально)";$("importStatus").hidden=false;tx.focus();
  }catch(e){$("importStatus").textContent=e.message||"Не удалось загрузить файл.";$("importStatus").hidden=false;}
});

/* The lower example is deliberately local: no API request, no credentials. */
const traceExamples = {
  anya: { title: "Подготовить макет", owner: "Аня" },
  boris: { title: "Проверить форму", owner: "Борис" },
};
document.querySelectorAll("[data-trace]").forEach((button) => {
  button.addEventListener("click", () => {
    const name = button.dataset.trace;
    if (!Object.hasOwn(traceExamples, name)) return;
    for (const item of document.querySelectorAll("[data-trace]")) {
      item.setAttribute("aria-pressed", String(item === button));
      $("trace-" + item.dataset.trace).classList.toggle(
        "trace-highlight",
        item === button,
      );
    }
    $("trace-task").textContent = traceExamples[name].title;
    $("trace-owner").textContent = traceExamples[name].owner;
  });
});
$("trace-try").addEventListener("click", () => {
  if (busy) {
    $("trace-message").textContent =
      "Дождитесь, пока встреча будет обработана.";
    return;
  }
  if (tx.value.trim() && tx.value.trim() !== cases.main.text) {
    $("trace-message").textContent =
      "Сначала сохраните текущий текст, чтобы не потерять его.";
    $("workspace").scrollIntoView({ block: "start" });
    tx.focus({ preventScroll: true });
    return;
  }
  current = "main";
  failed = false;
  tx.value = cases.main.text;
  reset();
  count();
  $("trace-message").textContent = "";
  $("workspace").scrollIntoView({ block: "start" });
  tx.focus({ preventScroll: true });
});
