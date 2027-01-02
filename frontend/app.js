(() => {
  "use strict";

  const $ = (selector) => selector.startsWith(".") || selector.startsWith("#") ? document.querySelector(selector) : document.getElementById(selector);
  const state = {
    conversationId: null,
    conversations: [],
    busy: false,
    activeRequests: new Set(),
    sessionReady: false,
    sessionId: null,
    closing: false,
    mode: "general_chat",
    language: (() => { try { return localStorage.getItem("dalil-language") === "en" ? "en" : "ar"; } catch (_) { return "ar"; } })(),
    recognition: null,
    documents: [],
    images: [],
    uploadLimits: { maxFileBytes: 4194304, maxDocumentTextChars: 12000, maxImages: 3 }
  };

  const transcript = $("transcript");
  const messages = $("messages");
  const welcome = $("welcome");
  const input = $("message-input");
  const sendButton = $("send-button");
  const notice = $("notice");
  const toast = $("toast");
  const modeInputs = Array.from(
    document.querySelectorAll('input[name="chat-mode"]')
  );
  let toastTimer;
  let navigationVersion = 0;

  const ui = {
    ar: {brand:"DALIL | دليل",newChat:"محادثة جديدة",history:"محادثاتك السابقة",work:"مساحة العمل",k1:"مساعدك المحلي للمعرفة",k2:"أهلًا بك في دليل",h1:"اسأل عن معرفتك",h2:"وشوف دليلك للمصدر.",body:"إجابات مستندة إلى مستنداتك المحلية، مع مصادر واضحة تقدر ترجع لها.\nاكتب فكرتك وابدأ حوارك.",p:["اسأل عن مكوّنات المشروع","اسأل عن حدود التشغيل","افهم كيف تعمل الاستشهادات"],q:["ما العمليات التي يعرّفها RuntimeInterface؟","ما حدود الجلسات ومعدلات التوليد في التطبيق؟","اشرح كيف يحتفظ Document QA بالمصادر والاستشهادات."],general:"محادثة عامة",docs:"اسأل مستنداتك",placeholder:"اكتب رسالتك هنا...",send:"إرسال",hint:"Enter للإرسال · Shift + Enter لسطر جديد",privacy:"المحادثات مؤقتة. لا ترسل كلمات مرور أو مفاتيح API أو بيانات حساسة؛ تُحذف المحادثات عند انتهاء الجلسة أو إعادة تشغيل التطبيق. الملفات والصور المرفقة تُرسل إلى مزود الاستدلال للإجابة. الإملاء يتحول إلى نص عبر المتصفح ولا يرفع دليل التسجيل الصوتي.",mic:"إملاء صوتي",unsupported:"الإملاء الصوتي غير مدعوم في هذا المتصفح.",denied:"تعذر استخدام الميكروفون. تحقق من الإذن أو اكتب رسالتك.",none:"لم ألتقط كلامًا. حاول مجددًا أو اكتب رسالتك.",listening:"أستمع الآن…",inserted:"أُضيف النص إلى مربع الرسالة. راجعه ثم أرسله.",ready:"جاهز للاتصال",sessionNote:"محادثات مؤقتة — بدون حساب",endSession:"إنهاء الجلسة وحذف المحادثات",messageLabel:"نص الرسالة",insufficient:"الأدلة غير كافية",menu:"خيارات المحادثة",pinned:"مثبّت",saveError:"تعذر حفظ خيارات المحادثة في هذا المتصفح.",retry:"إعادة المحاولة",sendError:"تعذر إرسال الرسالة.",attachments:"إرفاق مستند أو صورة",fileTypes:"اختر TXT أو Markdown أو PDF أو Word بصيغة DOCX أو صورة PNG/JPG/WebP/GIF.",fileTooLarge:"الحد الأقصى لحجم المستند ٤ ميجابايت.",textLimit:"تجاوز النص المستخرج الحد المناسب لمزود التشغيل الحالي.",emptyDocument:"الملف لا يحتوي على نص قابل للاستخدام. اختر ملفًا آخر.",imageLimit:"يمكن إرفاق ٣ صور كحد أقصى في الرسالة.",imageTooLarge:"تعذر تجهيز الصورة ضمن حد حجم الطلب. جرّب تقليل عدد الصور أو اختيار صور أصغر."},
    en: {brand:"DALIL | دليل",newChat:"New chat",history:"Your conversations",work:"Workspace",k1:"Your local knowledge assistant",k2:"Welcome to Dalil",h1:"Ask about your knowledge",h2:"and follow the evidence.",body:"Answers grounded in your documents, with clear sources you can inspect.\nWrite a question to start a conversation.",p:["Ask about project components","Ask about runtime limits","Understand source citations"],q:["What operations does RuntimeInterface expose?","What session and generation limits does the app enforce?","How does Document QA preserve sources and citations?"],general:"General chat",docs:"Ask your documents",placeholder:"Write your message here...",send:"Send",hint:"Enter to send · Shift + Enter for a new line",privacy:"Conversations are temporary. Do not send passwords, API keys, or sensitive data. Attached documents and images are sent to the inference provider to answer your question. Browser speech recognition may process audio under its own settings; Dalil does not upload recordings.",mic:"Voice dictation",unsupported:"Voice dictation is not supported in this browser.",denied:"Microphone access failed. Check permission or type your message.",none:"No speech detected. Try again or type your message.",listening:"Listening…",inserted:"Text added to the message box. Review it, then send.",ready:"Ready to connect",sessionNote:"Temporary conversations — no account",endSession:"End session and delete conversations",messageLabel:"Message text",insufficient:"Evidence is insufficient",menu:"Conversation options",pinned:"Pinned",saveError:"Could not save conversation options in this browser.",retry:"Retry",sendError:"Could not send the message.",attachments:"Attach a document or image",fileTypes:"Choose TXT, Markdown, PDF, DOCX, or PNG/JPG/WebP/GIF images.",fileTooLarge:"Each document can be up to 4 MB.",textLimit:"The extracted text exceeds this runtime's supported limit.",emptyDocument:"This file has no usable text. Choose another file.",imageLimit:"You can attach up to 3 images per message.",imageTooLarge:"Could not prepare the images within the request size limit. Try fewer or smaller images."}
  };
  const t = key => (ui[state.language] || ui.ar)[key];
  function applyLanguage() {
    const en = state.language === "en"; document.documentElement.lang = state.language; document.documentElement.dir = en ? "ltr" : "rtl";
    const currentTitle = $("current-title");
    if (currentTitle && [ui.ar.newChat, ui.en.newChat].includes(currentTitle.textContent.trim())) {
      currentTitle.textContent = t("newChat");
    }
    $("language-toggle").textContent = en ? "العربية" : "English"; $(".brand").setAttribute("aria-label", t("brand"));
    $("document-input").parentElement.title = t("attachments");
    $("document-input").parentElement.setAttribute("aria-label", t("attachments"));
    $("new-chat").innerHTML = '<span aria-hidden="true">+</span> ' + t("newChat"); $(".sidebar-heading").textContent=t("history"); $(".eyebrow").textContent=t("work");
    document.querySelectorAll(".welcome-kicker")[0].textContent=t("k1"); document.querySelectorAll(".welcome-kicker")[1].textContent=t("k2"); $(".welcome h1").innerHTML=t("h1")+"<br><span>"+t("h2")+"</span>"; $(".welcome > p").textContent=t("body"); $(".welcome > p").style.whiteSpace="pre-line";
    document.querySelectorAll(".suggestions button").forEach((b,i)=>{b.children[1].textContent=t("p")[i];b.dataset.prompt=t("q")[i];});
    modeInputs.forEach(x=>x.nextElementSibling.textContent=x.value==="general_chat"?t("general"):t("docs")); input.placeholder=t("placeholder"); $("send-label").textContent=t("send"); $("composer-hint").textContent=t("hint"); $("privacy-note").textContent=t("privacy"); $("dictation-button").title=t("mic"); $("dictation-button").setAttribute("aria-label",t("mic"));
    $("connection-label").textContent=state.sessionReady?(en?"Ready":"جاهز"):t("ready"); $("session-note").textContent=t("sessionNote"); $("end-session").textContent=t("endSession"); $("message-label").textContent=t("messageLabel"); renderConversationList(); try{localStorage.setItem("dalil-language",state.language);}catch(_){}
  }
  $("language-toggle").addEventListener("click",()=>{state.language=state.language==="ar"?"en":"ar";applyLanguage();});
  async function prepareImage(file) {
    if (typeof createImageBitmap !== "function") throw new Error("image_not_supported");
    if (file.size > 20 * 1024 * 1024) throw new Error("image_too_large");
    const bitmap = await createImageBitmap(file);
    try {
      let scale = Math.min(1, 2560 / Math.max(bitmap.width, bitmap.height));
      for (let resize = 0; resize < 4; resize += 1) {
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const context = canvas.getContext("2d", { alpha: false });
        if (!context) throw new Error("image_not_supported");
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        for (const quality of [0.90, 0.84, 0.76, 0.68, 0.60, 0.52]) {
          const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
          if (blob && blob.size <= 1_100_000) {
            return await new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result);
              reader.onerror = () => reject(new Error("image_read_failed"));
              reader.readAsDataURL(blob);
            });
          }
        }
        scale *= 0.82;
      }
      throw new Error("image_too_large");
    } finally {
      bitmap.close();
    }
  }

  $("document-input").addEventListener("change", async (event) => {
    const files = Array.from(event.target.files || []);
    state.documents = [];
    state.images = [];
    let total = 0;
    let imageDataLength = 0;
    for (const file of files) {
      const isImage = /^image\/(png|jpeg|webp|gif)$/i.test(file.type) || /\.(png|jpe?g|webp|gif)$/i.test(file.name);
      if (isImage) {
        if (state.images.length >= state.uploadLimits.maxImages) { showToast(t("imageLimit")); continue; }
        try {
          const dataUrl = await prepareImage(file);
          if (imageDataLength + dataUrl.length > 3500000) { showToast(t("imageTooLarge")); continue; }
          imageDataLength += dataUrl.length;
          state.images.push({ name: file.name, dataUrl });
        } catch (_) {
          showToast(t("imageTooLarge"));
        }
        continue;
      }
      if (!/\.(txt|md|pdf|docx)$/i.test(file.name)) { showToast(t("fileTypes")); continue; }
      if (file.size > state.uploadLimits.maxFileBytes) { showToast(t("fileTooLarge")); continue; }
      let text;
      try {
        if (/\.(pdf|docx)$/i.test(file.name)) {
          const extracted = await api(`/api/documents/extract?filename=${encodeURIComponent(file.name)}`, {
            method: "POST",
            headers: { "Content-Type": /\.pdf$/i.test(file.name) ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
            body: await file.arrayBuffer()
          });
          text = extracted.document_text;
        } else {
          text = await file.text();
        }
      } catch (error) {
        showToast(error.status === 413
          ? t("fileTooLarge")
          : (state.language === "en" ? "Could not read this file. Try a text-based PDF or DOCX, TXT, or Markdown file." : "تعذر قراءة الملف. جرّب PDF نصيًا أو DOCX أو TXT أو Markdown."));
        continue;
      }
      if (!text.trim()) { showToast(t("emptyDocument")); continue; }
      total += text.length;
      if (total > state.uploadLimits.maxDocumentTextChars) { state.documents = []; showToast(t("textLimit")); break; }
      state.documents.push({name:file.name,text});
    }
    $("document-list").textContent = [...state.documents, ...state.images].map(item => item.name).join(" · ");
    if (state.documents.length || state.images.length) setSelectedMode("document_qa");
    event.target.value = "";
  });
  $("dictation-button").addEventListener("click",()=>{
    const Api=window.SpeechRecognition||window.webkitSpeechRecognition; if(!Api){showToast(t("unsupported"));return;} if(state.recognition){state.recognition.stop();return;}
    const rec=new Api();state.recognition=rec;rec.lang=state.language==="ar"?"ar-EG":"en-US";rec.continuous=false;rec.interimResults=false;
    rec.onstart=()=>{$("dictation-button").classList.add("recording");$("dictation-status").textContent=t("listening");};
    rec.onresult=e=>{const words=Array.from(e.results||[]).map(r=>r[0]?.transcript||"").join(" ").trim();if(!words){showToast(t("none"));return;}input.value=[input.value.trim(),words].filter(Boolean).join(" ");resizeInput();input.focus();$("dictation-status").textContent=t("inserted");};
    rec.onerror=e=>showToast(e.error==="not-allowed"||e.error==="service-not-allowed"?t("denied"):t("none"));
    rec.onend=()=>{state.recognition=null;$("dictation-button").classList.remove("recording");if($("dictation-status").textContent===t("listening"))$("dictation-status").textContent="";};
    try{rec.start();}catch(_){state.recognition=null;showToast(t("denied"));}
  });

  function setSelectedMode(mode) {
    state.mode = mode === "document_qa" ? "document_qa" : "general_chat";
    for (const option of modeInputs) {
      option.checked = option.value === state.mode;
    }
  }

  for (const option of modeInputs) {
    option.addEventListener("change", () => {
      if (option.checked) setSelectedMode(option.value);
    });
  }

  async function api(path, options = {}) {
    let sessionId = state.sessionId;
    if (!sessionId) {
      try { sessionId = window.sessionStorage.getItem("dalil-tab-session-v1"); } catch (_) {}
      if (sessionId) state.sessionId = sessionId;
    }
    const response = await fetch(path, {
      credentials: "same-origin",
      ...options,
      headers: {
        ...(sessionId ? { "X-Dalil-Session": sessionId } : {}),
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers || {})
      }
    });

    let data = {};
    try { data = await response.json(); } catch (_) {}

    if (!response.ok) {
      const error = new Error(data.error || data.detail || `HTTP ${response.status}`);
      error.status = response.status;
      throw error;
    }
    return data;
  }

  async function loadUploadLimits() {
    try {
      const limits = await api("/api/capabilities");
      if (Number.isInteger(limits.max_file_bytes) && limits.max_file_bytes > 0) {
        state.uploadLimits.maxFileBytes = limits.max_file_bytes;
      }
      if (Number.isInteger(limits.max_document_text_chars) && limits.max_document_text_chars > 0) {
        state.uploadLimits.maxDocumentTextChars = limits.max_document_text_chars;
      }
      if (Number.isInteger(limits.max_images) && limits.max_images > 0) {
        state.uploadLimits.maxImages = limits.max_images;
      }
    } catch (_) {
      // Keep conservative defaults if the capability route is unavailable.
    }
  }

  function showToast(message) {
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 4200);
  }

  function setConnection(connected, label) {
    $("connection-dot").classList.toggle("offline", !connected);
    $("connection-label").textContent = state.language === "en"
      ? (connected ? "Ready" : "Disconnected")
      : (connected ? "جاهز" : "غير متصل");
  }

  function showNotice(message) {
    notice.textContent = message || "";
    notice.hidden = !message;
  }

  function isConversationBusy(conversationId) {
    return Boolean(
      conversationId && state.activeRequests.has(conversationId)
    );
  }

  function syncBusyUI() {
    const busy = isConversationBusy(state.conversationId);
    state.busy = busy;
    sendButton.disabled = busy || !state.sessionReady;
    input.disabled = false;
    $("send-label").textContent = busy
      ? "\u062c\u0627\u0631\u064a \u0627\u0644\u0625\u0631\u0633\u0627\u0644"
      : "\u0625\u0631\u0633\u0627\u0644";
  }

  function setBusy(busy, conversationId = state.conversationId) {
    if (conversationId) {
      if (busy) {
        state.activeRequests.add(conversationId);
      } else {
        state.activeRequests.delete(conversationId);
      }
    }
    syncBusyUI();
  }

  function scrollToLatest() {
    const nearBottom = transcript.scrollHeight - transcript.scrollTop - transcript.clientHeight < 160;
    if (nearBottom) transcript.scrollTop = transcript.scrollHeight;
  }

  function appendInlineMarkdown(parent, text) {
    const tokenPattern = /(`[^`]+`|\*\*[\s\S]+?\*\*|__[\s\S]+?__|\*[^*\n]+\*)/g;
    let cursor = 0;
    let match;

    while ((match = tokenPattern.exec(text)) !== null) {
      if (match.index > cursor) {
        parent.appendChild(document.createTextNode(text.slice(cursor, match.index)));
      }

      const token = match[0];
      let element;
      let value;

      if (token.startsWith("`")) {
        element = document.createElement("code");
        value = token.slice(1, -1);
        element.dir = "ltr";
      } else if (token.startsWith("**") || token.startsWith("__")) {
        element = document.createElement("strong");
        value = token.slice(2, -2);
      } else {
        element = document.createElement("em");
        value = token.slice(1, -1);
      }

      element.textContent = value;
      parent.appendChild(element);
      cursor = match.index + token.length;
    }

    if (cursor < text.length) {
      parent.appendChild(document.createTextNode(text.slice(cursor)));
    }
  }

  function renderMessageContent(body, content) {
    body.replaceChildren();

    const lines = String(content ?? "").replace(/\r\n?/g, "\n").split("\n");
    let paragraphLines = [];
    let activeList = null;
    let codeLines = [];
    let inCodeBlock = false;

    function flushParagraph() {
      if (paragraphLines.length === 0) return;

      const paragraph = document.createElement("p");
      paragraphLines.forEach((line, index) => {
        if (index > 0) paragraph.appendChild(document.createElement("br"));
        appendInlineMarkdown(paragraph, line);
      });
      body.appendChild(paragraph);
      paragraphLines = [];
    }

    function closeList() {
      activeList = null;
    }

    function flushCodeBlock() {
      const pre = document.createElement("pre");
      const code = document.createElement("code");
      pre.dir = "ltr";
      code.dir = "ltr";
      code.textContent = codeLines.join("\n");
      pre.appendChild(code);
      body.appendChild(pre);
      codeLines = [];
    }

    for (const line of lines) {
      if (/^\s*```/.test(line)) {
        flushParagraph();
        closeList();

        if (inCodeBlock) {
          flushCodeBlock();
          inCodeBlock = false;
        } else {
          inCodeBlock = true;
        }
        continue;
      }

      if (inCodeBlock) {
        codeLines.push(line);
        continue;
      }

      if (!line.trim()) {
        flushParagraph();
        closeList();
        continue;
      }

      const heading = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
      if (heading) {
        flushParagraph();
        closeList();
        const element = document.createElement(`h${heading[1].length}`);
        appendInlineMarkdown(element, heading[2]);
        body.appendChild(element);
        continue;
      }

      const unordered = line.match(/^\s*[-+*]\s+(.+)$/);
      const ordered = line.match(/^\s*\d+[.)]\s+(.+)$/);
      if (unordered || ordered) {
        flushParagraph();
        const listTag = unordered ? "ul" : "ol";

        if (!activeList || activeList.tagName.toLowerCase() !== listTag) {
          closeList();
          activeList = document.createElement(listTag);
          body.appendChild(activeList);
        }

        const item = document.createElement("li");
        appendInlineMarkdown(item, (unordered || ordered)[1]);
        activeList.appendChild(item);
        continue;
      }

      const quote = line.match(/^\s*&gt;\s?(.*)$/) || line.match(/^\s*>\s?(.*)$/);
      if (quote) {
        flushParagraph();
        closeList();
        const blockquote = document.createElement("blockquote");
        appendInlineMarkdown(blockquote, quote[1]);
        body.appendChild(blockquote);
        continue;
      }

      closeList();
      paragraphLines.push(line);
    }

    flushParagraph();
    closeList();

    if (inCodeBlock) {
      flushCodeBlock();
    }
  }
  function addMessage(role, content, options = {}) {
    const article = document.createElement("article");
    article.className = `message ${role}`;
    if (state.conversationId) {
      article.dataset.conversationId = state.conversationId;
    }

    const label = document.createElement("div");
    label.className = "message-role";
    label.textContent = role === "user" ? (state.language === "en" ? "You" : "أنت") : (state.language === "en" ? "Dalil" : "دليل");
    article.appendChild(label);

    if (options.mode) article.dataset.mode = options.mode;
    if (options.status) article.dataset.status = options.status;
    if (role === "assistant" && options.mode === "document_qa") {
      const modeLabel = document.createElement("div");
      modeLabel.className = "message-mode";
      modeLabel.textContent = state.language === "en" ? "Document answer" : "إجابة من المستندات";
      article.appendChild(modeLabel);

      if (options.status === "insufficient_evidence") {
        article.classList.add("insufficient-evidence");
        const statusLabel = document.createElement("div");
        statusLabel.className = "message-status insufficient-evidence-status";
        statusLabel.setAttribute("role", "status");
        statusLabel.setAttribute("aria-live", "polite");
        statusLabel.textContent = t("insufficient");
        article.appendChild(statusLabel);
      }
    }

    const body = document.createElement("div");
    body.className = "message-content";
    body.dir = "auto";
    body.textContent = content;
    if (role === "assistant" && !options.pending) {
      renderMessageContent(body, content);
    }
    article.appendChild(body);

    if (
      role === "assistant" &&
      Array.isArray(options.citations) &&
      options.citations.length > 0
    ) {
      const citationSection = document.createElement("section");
      citationSection.className = "message-citations";
      citationSection.setAttribute("aria-label", state.language === "en" ? "Sources used" : "المصادر المستخدمة");

      const citationHeading = document.createElement("h3");
      citationHeading.textContent = state.language === "en" ? "Sources" : "المصادر";
      citationSection.appendChild(citationHeading);

      const citationList = document.createElement("ul");
      for (const citation of options.citations) {
        const item = document.createElement("li");

        const evidenceId = document.createElement("strong");
        evidenceId.className = "citation-evidence";
        evidenceId.textContent = citation.evidence_id || (state.language === "en" ? "Evidence" : "دليل");
        item.appendChild(evidenceId);

        const fileName = document.createElement("span");
        fileName.className = "citation-file";
        fileName.textContent = citation.file_name || "";
        item.appendChild(fileName);

        const sectionPath = document.createElement("span");
        sectionPath.className = "citation-section";
        sectionPath.textContent = Array.isArray(citation.section_path)
          ? citation.section_path.join(" › ")
          : "";
        item.appendChild(sectionPath);

        citationList.appendChild(item);
      }

      citationSection.appendChild(citationList);
      article.appendChild(citationSection);
    }

    if (options.pending) {
      body.classList.add("pending");
      body.textContent = state.language === "en" ? "Preparing response..." : "جارٍ تجهيز الرد...";
      article.dataset.pending = "true";
    }

    if (role === "assistant" && !options.pending) {
      const actions = document.createElement("div");
      actions.className = "message-actions";
      const copy = document.createElement("button");
      copy.type = "button";
      copy.textContent = state.language === "en" ? "Copy text" : "نسخ النص";
      copy.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(content);
          showToast(state.language === "en" ? "Text copied." : "تم نسخ النص.");
        } catch (_) {
          showToast(state.language === "en" ? "Could not copy. Select and copy manually." : "تعذر النسخ. يمكنك تحديد النص ونسخه يدويًا.");
        }
      });
      actions.appendChild(copy);

      article.appendChild(actions);
    }

    messages.appendChild(article);
    welcome.hidden = true;
    scrollToLatest();
    return article;
  }

  function showWelcome() {
    messages.replaceChildren();
    welcome.hidden = false;
  }

  function readConversationPreferences() {
    try {
      const value = JSON.parse(
        localStorage.getItem("dalil-conversation-preferences-v1") || "{}"
      );
      return value && typeof value === "object" && !Array.isArray(value)
        ? value
        : {};
    } catch (_) {
      return {};
    }
  }

  function saveConversationPreferences(preferences) {
    try {
      localStorage.setItem(
        "dalil-conversation-preferences-v1",
        JSON.stringify(preferences)
      );
      return true;
    } catch (_) {
      showToast(t("saveError"));
      return false;
    }
  }

  function getConversationTitle(id, fallback) {
    const preferences = readConversationPreferences();
    return preferences[id]?.title || fallback || "\u0645\u062d\u0627\u062f\u062b\u0629 \u062c\u062f\u064a\u062f\u0629";
  }

  function renameConversation(item) {
    const id = item.conversation_id;
    const currentTitle = getConversationTitle(id, item.title);
    const nextTitle = window.prompt(state.language === "en" ? "Enter the new conversation name:" : "اكتب الاسم الجديد للمحادثة:", currentTitle);
    if (nextTitle === null) return;

    const title = nextTitle.trim();
    if (!title) {
      showToast(state.language === "en" ? "The conversation name cannot be empty." : "اسم المحادثة لا يمكن أن يكون فارغًا.");
      return;
    }

    const preferences = readConversationPreferences();
    preferences[id] = { ...(preferences[id] || {}), title };
    if (!saveConversationPreferences(preferences)) return;

    if (state.conversationId === id) {
      $("current-title").textContent = title;
    }
    renderConversationList();
  }

  function toggleConversationPin(item) {
    const id = item.conversation_id;
    const preferences = readConversationPreferences();
    const current = preferences[id] || {};
    const pinned = current.pinned !== true;

    preferences[id] = { ...current, pinned };
    if (!saveConversationPreferences(preferences)) return;

    renderConversationList();
    showToast(state.language === "en" ? (pinned ? "Conversation pinned." : "Conversation unpinned.") : (pinned ? "تم تثبيت المحادثة." : "تم إلغاء تثبيت المحادثة."));
  }

  async function deleteConversationFromList(item) {
    const id = item.conversation_id;

    if (isConversationBusy(id)) {
      showToast("\u0627\u0646\u062a\u0638\u0631 \u062d\u062a\u0649 \u064a\u0646\u062a\u0647\u064a \u0627\u0644\u0631\u062f \u0642\u0628\u0644 \u062d\u0630\u0641 \u0627\u0644\u0645\u062d\u0627\u062f\u062b\u0629.");
      return;
    }

    if (!window.confirm("\u0647\u0644 \u062a\u0631\u064a\u062f \u062d\u0630\u0641 \u0647\u0630\u0647 \u0627\u0644\u0645\u062d\u0627\u062f\u062b\u0629\u061f")) return;

    const wasActive = state.conversationId === id;
    try {
      await api(`/api/conversations/${encodeURIComponent(id)}`, {
        method: "DELETE"
      });

      const preferences = readConversationPreferences();
      delete preferences[id];
      saveConversationPreferences(preferences);

      if (wasActive) {
        navigationVersion += 1;
        state.conversationId = null;
        messages.replaceChildren();
        setSelectedMode("general_chat");
        $("current-title").textContent = "\u0645\u062d\u0627\u062f\u062b\u0629 \u062c\u062f\u064a\u062f\u0629";
        showWelcome();
        syncBusyUI();
      }

      await refreshConversations();

      if (wasActive) {
        closeSidebar();
        transcript.scrollTop = 0;
      }

      showToast("\u062a\u0645 \u062d\u0630\u0641 \u0627\u0644\u0645\u062d\u0627\u062f\u062b\u0629.");
    } catch (error) {
      handleError(error, "\u062a\u0639\u0630\u0631 \u062d\u0630\u0641 \u0627\u0644\u0645\u062d\u0627\u062f\u062b\u0629.");
    }
  }
  function renderConversationList() {
    const list = $("conversation-list");
    const preferences = readConversationPreferences();
    list.replaceChildren();

    const conversations = [...state.conversations].sort((left, right) => {
      const leftPinned = preferences[left.conversation_id]?.pinned === true;
      const rightPinned = preferences[right.conversation_id]?.pinned === true;
      return Number(rightPinned) - Number(leftPinned);
    });

    for (const item of conversations) {
      const id = item.conversation_id;
      const preference = preferences[id] || {};
      const row = document.createElement("div");
      row.className = "conversation-row";

      const openButton = document.createElement("button");
      openButton.type = "button";
      openButton.className = "conversation-item";
      openButton.classList.toggle("active", id === state.conversationId);
      openButton.title = getConversationTitle(id, item.title);
      openButton.setAttribute("aria-current", id === state.conversationId ? "page" : "false");

      const title = document.createElement("span");
      title.className = "conversation-title";
      title.textContent = getConversationTitle(id, item.title);
      openButton.appendChild(title);

      if (preference.pinned === true) {
        const pinnedLabel = document.createElement("span");
        pinnedLabel.className = "conversation-pinned-label";
        pinnedLabel.textContent = t("pinned");
        openButton.appendChild(pinnedLabel);
      }

      openButton.addEventListener("click", () => openConversation(id));

      const actions = document.createElement("div");
      actions.className = "conversation-actions";

      const menuButton = document.createElement("button");
      menuButton.type = "button";
      menuButton.className = "conversation-menu-trigger";
      menuButton.textContent = "\u270e";
      menuButton.title = t("menu");
      menuButton.setAttribute("aria-label", t("menu"));
      menuButton.setAttribute("aria-expanded", "false");

      const menu = document.createElement("div");
      menu.className = "conversation-menu";
      menu.hidden = true;

      const addAction = (action, label, danger = false) => {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.conversationAction = action;
        button.textContent = label;
        if (danger) button.classList.add("danger");
        menu.appendChild(button);
      };

      addAction("rename", state.language === "en" ? "Rename" : "إعادة التسمية");
      addAction(
        "pin",
        preference.pinned === true ? (state.language === "en" ? "Unpin conversation" : "إلغاء التثبيت") : (state.language === "en" ? "Pin conversation" : "تثبيت المحادثة")
      );
      addAction("delete", state.language === "en" ? "Delete conversation" : "حذف المحادثة", true);

      menuButton.addEventListener("click", (event) => {
        event.stopPropagation();
        const willOpen = menu.hidden;
        list.querySelectorAll(".conversation-menu").forEach((otherMenu) => {
          otherMenu.hidden = true;
        });
        list.querySelectorAll(".conversation-menu-trigger").forEach((otherButton) => {
          otherButton.setAttribute("aria-expanded", "false");
        });
        menu.hidden = !willOpen;
        menuButton.setAttribute("aria-expanded", String(willOpen));
      });

      menu.addEventListener("click", async (event) => {
        const actionButton = event.target.closest("[data-conversation-action]");
        if (!actionButton) return;

        menu.hidden = true;
        menuButton.setAttribute("aria-expanded", "false");

        if (actionButton.dataset.conversationAction === "rename") {
          renameConversation(item);
        } else if (actionButton.dataset.conversationAction === "pin") {
          toggleConversationPin(item);
        } else if (actionButton.dataset.conversationAction === "delete") {
          await deleteConversationFromList(item);
        }
      });

      actions.append(menuButton, menu);
      row.append(openButton, actions);
      list.appendChild(row);
    }
  }
  async function refreshConversations() {
    const data = await api("/api/conversations");
    state.conversations = data.conversations || [];
    renderConversationList();
  }

  async function ensureSession() {
    try {
      state.sessionId = window.sessionStorage.getItem("dalil-tab-session-v1");
    } catch (_) {
      state.sessionId = null;
    }
    try {
      await api("/api/conversations");
      state.sessionReady = true;
      return;
    } catch (error) {
      if (![401, 404].includes(error.status)) throw error;
    }

    const data = await api("/api/session", { method: "POST" });
    state.sessionId = data.session_id || null;
    if (state.sessionId) {
      try { window.sessionStorage.setItem("dalil-tab-session-v1", state.sessionId); } catch (_) {}
    }
    state.sessionReady = true;
  }

  async function createConversation() {
    const navigation = ++navigationVersion;
    const data = await api("/api/conversations", {
      method: "POST",
      body: JSON.stringify({})
    });
    if (navigation !== navigationVersion) return;
    state.conversationId = data.conversation_id;
    syncBusyUI();
    $("current-title").textContent = getConversationTitle(data.conversation_id, data.title);
    showWelcome();
    await refreshConversations();
    closeSidebar();
    input.focus();
  }

  async function openConversation(id) {
    const navigation = ++navigationVersion;
    showNotice("");
    try {
      const data = await api(`/api/conversations/${encodeURIComponent(id)}`);
      if (navigation !== navigationVersion) return;
      state.conversationId = data.conversation_id;
      const lastModeMessage = [...(data.messages || [])]
        .reverse()
        .find((message) => message.mode);
      setSelectedMode(lastModeMessage?.mode || "general_chat");
      syncBusyUI();
      $("current-title").textContent = getConversationTitle(data.conversation_id, data.title);
      messages.replaceChildren();
      welcome.hidden = true;

      if (!data.messages || data.messages.length === 0) {
        showWelcome();
      } else {
        for (const message of data.messages) {
          addMessage(
            message.role === "user" ? "user" : "assistant",
            message.content,
            {
              continuationAvailable:
                message.role === "assistant" &&
                data.continuation_available === true &&
                message === data.messages[data.messages.length - 1],
              mode: message.mode,
              status: message.status,
              citations: message.citations
            }
          );
        }
      }
      renderConversationList();
      closeSidebar();
      transcript.scrollTop = transcript.scrollHeight;
    } catch (error) {
      if (navigation !== navigationVersion) return;
      handleError(error, "\u062a\u0639\u0630\u0631 \u0625\u0643\u0645\u0627\u0644 \u0627\u0644\u0639\u0645\u0644\u064a\u0629.");
    }
  }

  async function continueMessage(article, button) {
    const conversationId = article.dataset.conversationId || state.conversationId;
    if (
      !conversationId ||
      state.conversationId !== conversationId ||
      isConversationBusy(conversationId)
    ) return;

    const body = article.querySelector(".message-content");
    if (!body) return;

    const oldLabel = button.textContent;
    button.disabled = true;
    button.textContent = "\u062c\u0627\u0631\u064a \u0627\u0633\u062a\u0643\u0645\u0627\u0644...";
    setBusy(true, conversationId);
    showNotice("");

    try {
      const data = await api(
        `/api/conversations/${encodeURIComponent(conversationId)}/continue`,
        { method: "POST" }
      );

      if (state.conversationId === conversationId) {
        if (body.isConnected) {
          renderMessageContent(body, data.content || "");

          if (data.continuation_available === true) {
            button.textContent = state.language === "en" ? "Continue answer" : "كمّل الإجابة";
            button.disabled = false;
          } else {
            button.remove();
          }
        } else {
          // Navigation may have replaced the original DOM node while the
          // continuation was running. Reload the current history instead of
          // mutating a detached message element.
          await openConversation(conversationId);
        }
      }

      await refreshConversations();
      if (state.conversationId === conversationId) {
        scrollToLatest();
      }
    } catch (error) {
      if (body.isConnected) {
        button.disabled = false;
        button.textContent = oldLabel;
      }
      if (state.conversationId === conversationId) {
        handleError(error, "\u062a\u0639\u0630\u0651\u0631 \u0627\u0633\u062a\u0643\u0645\u0627\u0644 \u0627\u0644\u0625\u062c\u0627\u0628\u0629.");
      }
    } finally {
      setBusy(false, conversationId);
    }
  }

  async function sendMessage(text, retryOptions = {}) {
    const content = text.trim();
    if (!content) return;

    const mode = retryOptions.mode || state.mode;
    if (mode === "document_qa" && state.documents.length === 0 && state.images.length === 0) {
      showToast(state.language === "en"
        ? "Attach a document or image before asking about it."
        : "أرفق مستندًا أو صورة قبل السؤال عنها.");
      return;
    }
    if (
      retryOptions.conversationId &&
      state.conversationId !== retryOptions.conversationId
    ) return;
    if (isConversationBusy(state.conversationId)) return;

    if (!state.conversationId) {
      await createConversation();
    }

    const conversationId = retryOptions.conversationId || state.conversationId;
    if (
      !conversationId ||
      state.conversationId !== conversationId ||
      isConversationBusy(conversationId)
    ) return;

    input.value = "";
    resizeInput();
    const userArticle = retryOptions.reuseUserArticle &&
      retryOptions.reuseUserArticle.isConnected
        ? retryOptions.reuseUserArticle
        : addMessage("user", content);
    const pending = addMessage("assistant", "", { pending: true });
    setBusy(true, conversationId);
    showNotice("");

    try {
      const data = await api(
        `/api/conversations/${encodeURIComponent(conversationId)}/messages`,
        {
          method: "POST",
          body: JSON.stringify({ content, mode, language: state.language,
            document_name: mode === "document_qa" ? state.documents.map(item => item.name).join(", ") || null : null,
            document_text: mode === "document_qa" ? state.documents.map(item => item.text).join("\n\n") || null : null,
            images: state.images.map(item => item.dataUrl) })
        }
      );

      pending.remove();

      if (state.conversationId !== conversationId) {
        await refreshConversations();
        return;
      }

      if (data.done) {
        if (getConversationTitle(conversationId, data.title)) $("current-title").textContent = getConversationTitle(conversationId, data.title);
        addMessage("assistant", data.content || "", {
          continuationAvailable: data.continuation_available === true,
          mode: data.mode,
          status: data.status,
          citations: data.citations
        });
        setConnection(true, state.language === "en" ? "Ready" : "جاهز");
      } else {
        addMessage(
          "assistant",
          "\u062d\u062f\u062b \u062e\u0637\u0623. \u062d\u0627\u0648\u0644 \u0625\u0631\u0633\u0627\u0644 \u0631\u0633\u0627\u0644\u062a\u0643 \u0645\u0631\u0629 \u0623\u062e\u0631\u0649."
        );
      }

      await refreshConversations();
    } catch (error) {
      pending.remove();

      if (state.conversationId !== conversationId) {
        await refreshConversations();
        return;
      }

      const failed = addMessage(
        "assistant",
        state.language === "en"
          ? "The request did not finish. Check your connection and try again."
          : "\u0644\u0645 \u064a\u0645\u0643\u0646 \u0625\u0643\u0645\u0627\u0644 \u0627\u0644\u0637\u0644\u0628. \u062a\u062d\u0642\u0642 \u0645\u0646 \u0627\u0644\u0627\u062a\u0635\u0627\u0644 \u0648\u062d\u0627\u0648\u0644 \u0645\u0631\u0629 \u0623\u062e\u0631\u0649."
      );

      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "text-button";
      retry.textContent = state.language === "en" ? "Retry" : "إعادة المحاولة";
      retry.addEventListener("click", () => {
        failed.remove();
        sendMessage(content, {
          conversationId,
          reuseUserArticle: userArticle,
          mode
        });
      });

      const actions = document.createElement("div");
      actions.className = "message-actions";
      actions.appendChild(retry);
      failed.appendChild(actions);
      handleError(error, state.language === "en" ? t("sendError") : "\u062a\u0639\u0630\u0631 \u0625\u0631\u0633\u0627\u0644 \u0627\u0644\u0631\u0633\u0627\u0644\u0629.");
    } finally {
      setBusy(false, conversationId);
      if (state.conversationId === conversationId) {
        input.focus();
      }
    }
  }

  function handleError(error, fallback) {
    const message = error.status === 429
      ? (state.language === "en" ? "Request limit reached. Wait a moment and try again." : "تجاوزت حدود الطلبات. انتظر قليلًا ثم حاول مجددًا.")
      : error.status === 503
        ? (state.language === "en" ? "The service is unavailable. Check that the model is running." : "الخدمة غير متاحة. تأكد من أن النموذج يعمل بشكل صحيح.")
        : error.status === 401 || error.status === 404
          ? (state.language === "en" ? "Could not access this conversation. Try starting a new chat." : "تعذر الوصول للمحتوى. حاول بدء محادثة جديدة.")
          : fallback;
    showNotice(message);
    setConnection(false, "");
    showToast(message);
  }

  function resizeInput() {
    input.style.height = "auto";
    input.style.height = `${Math.min(input.scrollHeight, 180)}px`;
  }

  function closeSidebar() {
    $("sidebar").classList.remove("open");
  }

  $("composer").addEventListener("submit", (event) => {
    event.preventDefault();
    sendMessage(input.value);
  });

  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      $("composer").requestSubmit();
    }
  });
  input.addEventListener("input", resizeInput);

  document.querySelector(".brand").addEventListener("click", (event) => {
    event.preventDefault();
    navigationVersion += 1;
    state.conversationId = null;
    setSelectedMode("general_chat");
    showNotice("");
    messages.replaceChildren();
    showWelcome();
    $("current-title").textContent = t("newChat");
    syncBusyUI();
    closeSidebar();
    transcript.scrollTop = 0;
    input.focus();
  });
  $("new-chat").addEventListener("click", async () => {
    try {
      await createConversation();
    } catch (error) {
      handleError(error, "\u062a\u0639\u0630\u0631 \u062d\u0630\u0641 \u0627\u0644\u0645\u062d\u0627\u062f\u062b\u0629.");
    }
  });

  $("menu-toggle").addEventListener("click", () => {
    $("sidebar").classList.toggle("open");
  });

  document.querySelectorAll("[data-prompt]").forEach((button) => {
    button.addEventListener("click", () => {
      input.value = button.dataset.prompt || "";
      resizeInput();
      input.focus();
    });
  });

  $("end-session").addEventListener("click", async () => {
    if (state.activeRequests.size > 0 || state.closing) return;
    if (!confirm(state.language === "en" ? "End this session and delete its temporary conversations?" : "هل تريد إنهاء الجلسة وحذف المحادثات المؤقتة؟")) return;

    state.closing = true;
    try {
      await api("/api/session", { method: "DELETE" });
      state.sessionReady = false;
      state.sessionId = null;
      try { window.sessionStorage.removeItem("dalil-tab-session-v1"); } catch (_) {}
      state.conversationId = null;
      state.conversations = [];
      setSelectedMode("general_chat");
      renderConversationList();
      showWelcome();
      $("current-title").textContent = t("newChat");
      await ensureSession();
      await createConversation();
      showToast("\u062a\u0645 \u0625\u0646\u0647\u0627\u0621 \u0627\u0644\u062c\u0644\u0633\u0629 \u0648\u0628\u062f\u0621 \u062c\u0644\u0633\u0629 \u062c\u062f\u064a\u062f\u0629.");
    } catch (error) {
      handleError(error, "\u062a\u0639\u0630\u0631 \u0625\u0646\u0647\u0627\u0621 \u0627\u0644\u062c\u0644\u0633\u0629.");
    } finally {
      state.closing = false;
    }
  });

  window.addEventListener("pagehide", (event) => {
    if (!event.persisted && state.sessionReady && !state.closing) {
      fetch("/api/session/close", {
        method: "POST",
        credentials: "same-origin",
        headers: state.sessionId ? { "X-Dalil-Session": state.sessionId } : {},
        keepalive: true
      }).catch(() => {});
    }
  });

  async function init() {
    try {
      await loadUploadLimits();
      await ensureSession();
      await refreshConversations();
      setConnection(true, "\u062c\u0627\u0647\u0632");

      if (state.conversations.length) {
        await openConversation(state.conversations[0].conversation_id);
      } else {
        await createConversation();
      }
    } catch (error) {
      handleError(error, "\u062a\u0639\u0630\u0631 \u062a\u0634\u063a\u064a\u0644 \u0627\u0644\u062a\u0637\u0628\u064a\u0642. \u062a\u0623\u0643\u062f \u0645\u0646 \u0623\u0646 Dalil \u064a\u0639\u0645\u0644.");
    }
  }

  applyLanguage();
  init();
})();
